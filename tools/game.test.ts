// The files for a game engine. Slow, so they have a file of their own, like the folds. The files of each design: tools/designs-game.test.ts.
import { expect, setDefaultTimeout, test } from "bun:test";
import { AnimationMixer, Box3, BoxGeometry, CylinderGeometry, type Mesh, type Object3D, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Player } from "../fx/core.ts";
import { extra } from "../fx/extra/core.ts";
import { type Foe, type MoveFacts, Fight } from "../fx/fight.ts";
import { type Bundle, bare, check } from "../fx/format.ts";
import { Show } from "../fx/show.ts";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { assemble, buildMech } from "../src/build.ts";
import { bundleOf } from "../src/effects.ts";
import { cut, free, put } from "../src/forge.ts";
import { gameClips } from "../src/facts.ts";
import { effectFiles, formModel, gameFiles, gameModel, moveFiles, stiffModel } from "../src/game.ts";
import { writeGlb } from "../src/pack.ts";
import { clipsOf } from "../src/moves.ts";
import { floats } from "../src/shapes.ts";
import type { Mech, Module } from "../src/types.ts";
import { union } from "../src/union.ts";
import { poseOf } from "../viewer/particles.ts";
import { openEdges } from "./edges.ts";
import { library, load } from "./lib.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library();
const mech = (n: string): Mech => lib.mechs[n]!;

test("game files: fewer triangles at each level, one material, whole when loaded back", async () => {
  const design = assemble(mech("kestrel"), {}, lib);
  for (const style of ["one", "parts"] as const) {
    const { files, drawn, levels } = await gameFiles(design, style, "kestrel"),
      data = files[0]!.data,
      json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, new DataView(data).getUint32(12, true))));
    expect(levels[0]!.triangles).toBeLessThan(drawn);
    expect(levels[1]!.triangles).toBeLessThan(levels[0]!.triangles * 0.65);
    expect(levels[2]!.triangles).toBeLessThan(levels[1]!.triangles * 0.6);
    expect(levels[0]!.meshes === 1).toBe(style === "one");
    expect([json.materials.length, json.skins.length, json.animations.length]).toEqual([1, 1, Object.keys(clipsOf(design)).length]);
  }
  // Skinned, it must fill the same space as the full model. A robot that turns into a tank does not wear the tank's parts.
  for (const n of ["kestrel", "testudo"]) {
    const robot = assemble(mech(n), {}, lib),
      { object } = (await gameModel(robot, "one")).levels[0]!,
      whole = buildMech(robot).object,
      size = (o: Object3D) => new Box3().setFromObject(o, true);
    for (const o of [object, whole]) o.updateMatrixWorld(true);
    const [game, full] = [size(object.getObjectByName(`${n}_body`)!), size(whole)];
    expect(game.min.distanceTo(full.min)).toBeLessThan(0.02);
    expect(game.max.distanceTo(full.max)).toBeLessThan(0.02);
  }
});

test("one form for a game without robots: few triangles, and the turret turns about zero", async () => {
  const rookie = assemble(mech("rookie"), {}, lib),
    sum = (t: Record<string, number>) => Object.values(t).reduce((a, b) => a + b, 0),
    tank = await formModel(rookie, "tank", 1500),
    ship = await formModel(rookie, "ship", 1500),
    box = (o: Object3D) => new Box3().setFromObject(o);
  expect(Object.keys(tank.triangles).sort()).toEqual(["gun", "hull", "turret"]);
  expect(Object.keys(ship.triangles)).toEqual(["body"]);
  for (const t of [tank.triangles, ship.triangles]) expect(sum(t)).toBeLessThanOrEqual(1500);
  const [hull, turret, gun] = ["hull", "turret", "gun"].map((n) => box(tank.object.getObjectByName(n)!)) as [Box3, Box3, Box3];
  expect(hull.min.y).toBeCloseTo(0, 1);
  expect(turret.min.y).toBeLessThan(hull.max.y - 0.03); // its neck goes into the hull
  const wide: number[] = [];
  tank.object.getObjectByName("turret")!.traverse((o) => {
    const p = (o as Mesh).geometry?.getAttribute("position");
    for (let i = 0; i < (p?.count ?? 0); i++) {
      const v = new Vector3().fromBufferAttribute(p!, i);
      if (Math.hypot(v.x, v.z) > 0.25) wide.push(v.applyMatrix4(o.matrixWorld).y);
    }
  });
  expect(hull.max.y).toBeLessThan(Math.min(...wide) + 0.03); // and all the rest turns above it
  expect(Math.abs(turret.max.x + turret.min.x)).toBeLessThan(0.02);
  expect(gun.max.z).toBeGreaterThan(turret.max.z + 0.3);
  // Only the gun of the tractor turns, so the gun is the turret, and its foot is the middle.
  const plow = await formModel(assemble(mech("iron-plow"), {}, lib), "tank", 1500),
    stack = box(plow.object.getObjectByName("turret")!);
  expect(Object.keys(plow.triangles).sort()).toEqual(["hull", "turret"]);
  expect(stack.min.z * stack.max.z).toBeLessThan(0);
  await expect(formModel(assemble(mech("kestrel"), {}, lib), "tank", 1500)).rejects.toThrow("no form");
});

test("all forms for a game that moves stiff parts: a mesh on each bone, and the moves from form to form", async () => {
  const { object, clips, triangles } = await stiffModel(assemble(mech("rookie"), {}, lib), 2000);
  expect(triangles).toBeLessThanOrEqual(2000);
  expect(clips.map((c) => c.name).sort()).toEqual(["from-ship", "from-tank", "idle", "ship", "tank", "to-ship", "to-tank"]);
  const bones: string[] = [];
  object.traverse((o) => {
    expect("isSkinnedMesh" in o).toBe(false);
    if ("isMesh" in o) bones.push(o.parent!.name);
  });
  expect(new Set(bones).size).toBe(bones.length);
  for (const b of ["head", "chest", "tank-wheel_L", "ship-wing_R"]) expect(bones).toContain(b);
  object.updateMatrixWorld(true);
  const size = (bone: string) => new Box3().setFromObject(object.getObjectByName(bone)!);
  expect(size("foot_L").min.y).toBeCloseTo(0, 2); // he stands on the ground
  expect(size("ship-wing_R").getSize(new Vector3()).length()).toBeLessThan(0.01); // and his other forms are put away
});

test("every level has the nodes where the effects of the body play, for a robot and a creature", async () => {
  const c = await load<Creature>("creatures", "seamswift");
  for (const design of [assemble(mech("perigee"), {}, lib), assembleCreature(c, BODIES[c.body]!, lib.effects)]) {
    const from = [...new Set(bundleOf(design)!.cues.flatMap((q) => q.from?.match(/^fx_body_.*/)?.[0] ?? []))],
      { levels } = await gameModel(design, "one");
    expect(from.length).toBeGreaterThan(1);
    for (const { object } of levels) expect(from.filter((n) => !object.getObjectByName(n))).toEqual([]);
  }
});

test("two solids in one shape that share an end face are one skin in the game file", async () => {
  const box = (y: number, w: number) => [...floats(put(new BoxGeometry(w, 10, 2), [0, y, 0]).toNonIndexed())],
    skin = await union([[{ paint: 0, tri: [...box(0, 6), ...box(10, 6)] }]]);
  const flat = skin.tri.filter((_, i) => i % 3 === 0 && [0, 1, 2].every((k) => Math.abs(skin.at[skin.tri[i + k]! * 3 + 1]! - 5) < 0.01)); // on the seam
  expect([skin.loose, Math.max(...skin.at.filter((_, i) => i % 3 === 1)), flat.length]).toEqual([0, 15, 0]);
});

test("a rim that cuts through a field stays closed when it gets fewer triangles", async () => {
  const oval = (a: number, b: number, depth: number, z: number) =>
      put(new CylinderGeometry(1, 1, depth, 48).rotateX(Math.PI / 2).scale(a, b, 1), [0, 0, z]),
    shield: Module = {
      ...lib.modules.drawbridge!,
      name: "ward",
      palette: { body: "@main", trim: "@accent" },
      parts: [
        { name: "field", shape: "free", color: "body", mesh: free(oval(15.5, 23.5, 6, 4)) },
        { name: "rim", shape: "free", color: "trim", mesh: free(cut(oval(17, 25, 5, 7), oval(12.5, 20.5, 8, 7))) },
      ],
    };
  const rampart = mech("rampart"),
    { levels } = await gameModel(
      assemble({ ...rampart, slots: { "arm.L": "ward" } }, {}, { ...lib, modules: { ...lib.modules, ward: shield } }),
      "one",
    );
  expect(levels.map(({ object }) => openEdges(object))).toEqual([0, 0, 0]);
});
/** A game that knows nothing of the forge: it has the files, three.js, and fx/. */
async function played(name: string, move: string, foes: readonly Foe[], form?: "all") {
  const a = assemble(mech(name), {}, lib),
    stiff = form && (await stiffModel(a, 2000, true)),
    { files, effects, moves } = stiff
      ? { files: [{ data: await writeGlb(stiff.object, stiff.clips) }], effects: effectFiles(bundleOf(a), name), moves: moveFiles(stiff.clips, name) }
      : await gameFiles(a, "one", name),
    json = (f: { data: ArrayBuffer } | undefined) => JSON.parse(new TextDecoder().decode(f!.data));
  // ---- from here on nothing but the files
  const { scene, animations } = await new GLTFLoader().parseAsync(files[0]!.data, ""),
    facts = (json(moves[0]) as Record<string, MoveFacts>)[move]!,
    mixer = new AnimationMixer(scene),
    node = (n: string) => poseOf(scene.getObjectByName(n)),
    player = new Player(24, extra),
    show = new Show(json(effects[0]) as Bundle, player, node),
    hurt = foes.map(() => [] as { at: number; share: number }[]),
    rays: number[] = [],
    FRAME = 1 / 60;
  let now = 0;
  const fight = new Fight<Foe>(json(moves[0]), { node, bullet() {}, hurt: (who, share) => void hurt[foes.indexOf(who)]!.push({ at: now, share }) });
  mixer.clipAction(animations.find((c) => c.name === move)!).play();
  for (; now < facts.time; now += FRAME) {
    mixer.setTime(now);
    scene.updateMatrixWorld(true);
    show.step(now ? FRAME : 0, move, now);
    if (player.batches.some((b) => b.layer.extra?.draw?.as === "beam" && player.instances(b).count)) rays.push(now);
    fight.step(move, now, { pos: [0, 0, 0], yaw: 0, targets: [foes[0]!.pos] }, foes, 1);
  }
  return { hurt, rays };
}
test("a game that has only the files sees the ray and the damage at the same moment", async () => {
  const sum = (l: { share: number }[]) => l.reduce((n, h) => n + h.share, 0),
    ahead: Foe = { pos: [0, 1.1, 5], radius: 0.6 },
    behind: Foe = { pos: [0, 1.1, -5], radius: 0.6 };
  for (const [move, form, at] of [
    ["palm-both", undefined, 0.7],
    ["ship-fire", undefined, 0.24],
    ["ship-fire", "all", 0.24],
  ] as const) {
    const { hurt, rays } = await played("ironhex", move, [ahead, behind], form);
    expect(sum(hurt[0]!), move).toBeCloseTo(1, 2);
    expect(hurt[1], move).toEqual([]);
    for (const t of [rays[0]!, hurt[0]![0]!.at]) expect(Math.abs(t - at), `${move} ${t}`).toBeLessThan(0.034);
  }
  // Ice runs over the floor: who stands near is hit first, who stands beside it is not.
  const { hurt } = await played("sastruga", "stomp", [{ pos: [0, 1, 1.5], radius: 0.4 }, { pos: [0, 1, 4], radius: 0.4 }, { pos: [2, 1, 2], radius: 0.4 }]); // prettier-ignore
  expect(hurt.map(sum)).toEqual([1, 1, 0]);
  expect(hurt[0]![0]!.at).toBeLessThan(hurt[1]![0]!.at - 0.1);
  const blow = await played("sastruga", "slash", [
    { pos: [0, 1, 1.6], radius: 0.4 },
    { pos: [0, 1, 4], radius: 0.4 },
  ]);
  expect(blow.hurt.map((l) => l.length)).toEqual([1, 0]);
});
test("each move that attacks says who is hurt, and each point it names is in every model", async () => {
  for (const m of Object.values(lib.mechs)) {
    const a = assemble(m, {}, lib);
    for (const c of gameClips(a)) {
      const { hurts, hit, shots } = c.userData as unknown as MoveFacts;
      if (!hit && !shots) continue;
      expect(hurts?.length, `${m.name} ${c.name}`).toBeGreaterThan(0);
      expect(
        [...new Set(hurts!.map((h) => h.set))].reduce((n, s) => n + hurts!.find((h) => h.set === s)!.share, 0),
        `${m.name} ${c.name}`,
      ).toBeCloseTo(1, 1);
    }
  }
  const ray = bundleOf(assemble(mech("ironhex"), {}, lib))!,
    simple = bare(ray);
  expect(JSON.stringify(simple)).not.toContain('"extra"');
  expect(simple.cues).toEqual(ray.cues); // the shot is still on time
  expect(simple.effects.flatMap(check)).toEqual([]);
  const rookie = assemble(mech("rookie"), {}, lib),
    names = (o: Object3D) => new Set(o.getObjectsByProperty("type", "Object3D").map((n) => n.name)),
    tank = (await formModel(rookie, "tank", 1500)).object,
    gun = new Box3().setFromObject(tank.getObjectByName("gun")!),
    muzzle = tank.getObjectByName("muzzle_tank-gun_0")!;
  expect(muzzle.parent!.name).toBe("gun");
  expect(Math.abs(muzzle.position.z - gun.max.z)).toBeLessThan(0.05); // at the end of the barrel
  expect(names((await stiffModel(rookie, 2000)).object)).toContain("muzzle_ship-gun_0");
});
