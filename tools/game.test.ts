// The files for a game engine. Slow, so they have a file of their own, like the folds. The files of each design: tools/designs-game.test.ts.
import { expect, setDefaultTimeout, test } from "bun:test";
import { AnimationMixer, Box3, BoxGeometry, CylinderGeometry, type Mesh, type Object3D, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Player, type Pose, turn } from "../fx/core.ts";
import { extra } from "../fx/extra/core.ts";
import { Events, type Move, movesOf } from "../fx/events.ts";
import { type Foe, Fight } from "../fx/fight.ts";
import { type Bundle, bare, check } from "../fx/format.ts";
import { Show } from "../fx/show.ts";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { assemble, buildMech } from "../src/build.ts";
import { bundleOf } from "../src/effects.ts";
import { cut, free, put } from "../src/forge.ts";
import { gameClips } from "../src/facts.ts";
import { effectFiles, formModel, gameFiles, gameModel, stiffModel } from "../src/game.ts";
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

test("a creature for a game that moves stiff parts: all its moves, and a smaller one on the same body fits them", async () => {
  const stiff = async (name: string, most: number) => {
    const c = await load<Creature>("creatures", name),
      made = await stiffModel(assembleCreature(c, BODIES[c.body]!, lib.effects), most),
      bones: string[] = [];
    made.object.updateMatrixWorld(true);
    made.object.traverse((o) => void ("isMesh" in o && bones.push(o.parent!.name)));
    return { ...made, size: c.size ?? 1, bones };
  };
  const [big, small] = [await stiff("broodheart", 1500), await stiff("fusemite", 420)];
  expect([big.triangles <= 1500, small.triangles <= 420]).toEqual([true, true]);
  expect(big.clips.map((c) => c.name).sort()).toEqual(["bite", "collapse", "flinch", "hatch", "idle", "open", "unfold", "walk"]);
  expect(big.bones).toContain("case_L"); // the back opens
  for (const bone of small.bones) {
    expect(big.bones).toContain(bone);
    const [a, b] = [big, small].map(({ object, size }) => object.getObjectByName(bone)!.getWorldPosition(new Vector3()).divideScalar(size));
    expect(a!.distanceTo(b!)).toBeLessThan(0.001);
  }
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
    { files, effects } = stiff
      ? { files: [{ data: await writeGlb(stiff.object, stiff.clips) }], effects: effectFiles(bundleOf(a), name) }
      : await gameFiles(a, "one", name),
    looks = JSON.parse(new TextDecoder().decode(effects[0]!.data)) as Bundle;
  // ---- from here on nothing but the files
  const { scene, animations } = await new GLTFLoader().parseAsync(files[0]!.data, ""),
    moves = movesOf(animations),
    mixer = new AnimationMixer(scene),
    node = (n: string) => poseOf(scene.getObjectByName(n)),
    player = new Player(24, extra),
    show = new Show(looks.effects, player, node),
    hurt = foes.map(() => [] as { at: number; share: number }[]),
    rays: number[] = [],
    FRAME = 1 / 60;
  let now = 0;
  const fight = new Fight<Foe>({ node, bullet() {}, hurt: (who, share) => void hurt[foes.indexOf(who)]!.push({ at: now, share }) });
  const events = new Events(moves, show, fight);
  mixer.clipAction(animations.find((c) => c.name === move)!).play();
  for (; now < moves[move]!.time; now += FRAME) {
    mixer.setTime(now);
    scene.updateMatrixWorld(true);
    events.step(move, now);
    show.step(now ? FRAME : 0);
    if (player.batches.some((b) => b.layer.extra?.draw?.as === "beam" && player.instances(b).count)) rays.push(now);
    fight.step(now, { pos: [0, 0, 0], yaw: 0, targets: [foes[0]!.pos] }, foes, 1);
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
test("a game bakes a table out of the GLB, and its server needs no model", async () => {
  const stiff = await stiffModel(assemble(mech("rookie"), {}, lib), 2000, true),
    { scene, animations } = await new GLTFLoader().parseAsync(await writeGlb(stiff.object, stiff.clips), ""),
    TICKS = 30;
  // ---- the recipe of docs/guides/use-in-a-game.md
  const moves = movesOf(animations),
    mixer = new AnimationMixer(scene),
    places: Record<string, Record<string, Pose[]>> = {};
  for (const clip of animations) {
    const names = new Set(moves[clip.name]!.events?.flatMap((e) => (e.do !== "fx" && "from" in e ? [e.from] : [])));
    if (!names.size) continue;
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    const own: Record<string, Pose[]> = (places[clip.name] = Object.fromEntries([...names].map((n) => [n, []])));
    for (let tick = 0; tick <= clip.duration * TICKS; tick++) {
      mixer.setTime(tick / TICKS);
      for (const n of names) own[n]!.push(poseOf(scene.getObjectByName(n))!);
    }
  }
  const table = JSON.parse(JSON.stringify({ moves, places })) as { moves: typeof moves; places: typeof places };
  // ---- the server: a table and a clock
  const bullets: { at: number; from: { pos: readonly number[]; rot: readonly number[] } }[] = [],
    fire = (move: string) => {
      let tick = 0;
      const fight = new Fight<Foe>({
          node: (name) => table.places[move]![name]![tick],
          bullet: (from) => void bullets.push({ at: tick, from }),
          hurt() {},
        }),
        events = new Events(table.moves, fight);
      for (; tick <= table.moves[move]!.time * TICKS; tick++) {
        events.step(move, tick / TICKS);
        fight.step(tick / TICKS, { pos: [0, 0, 0], yaw: 0 }, [], 100);
      }
      return bullets.splice(0);
    };
  const [shell, ...more] = fire("tank-fire");
  expect(more).toEqual([]);
  expect(shell!.at).toBe(3); // 0.1 s
  expect(shell!.from.pos[1]!).toBeCloseTo(0.8, 1); // at the mouth of his gun
  expect(shell!.from.pos[2]!).toBeGreaterThan(0.9);
  expect(turn(shell!.from.rot, [0, 0, 1])[2]).toBeGreaterThan(0.99); // straight ahead
  expect(fire("burst").map((b) => b.at)).toEqual([9, 12, 16]); // 0.267, 0.4 and 0.533 s: the first tick that is not before it
});
test("each move that attacks says who is hurt, and each point it names is in every model", async () => {
  for (const m of Object.values(lib.mechs)) {
    const a = assemble(m, {}, lib);
    for (const c of gameClips(a)) {
      const { events = [], time } = c.userData as unknown as Move,
        { hit, shots } = clipsOf(a)[c.name]!,
        who = `${m.name} ${c.name}`;
      expect(events, who).toEqual([...events].sort((x, y) => x.at - y.at));
      for (const e of events) expect(e.at, `${who}: ${e.do} comes when the move is over`).toBeLessThanOrEqual(time);
      // A flame that burns for the whole round may not go out a moment before the next one.
      for (const e of events) if (e.do === "fx" && e.until) expect(e.until < c.duration - 1e-6 && e.until > c.duration - 0.01, `${who}: ${e.play}`).toBe(false); // prettier-ignore
      const free = events.findIndex((e) => e.do === "free");
      if (free >= 0) expect(events.slice(free).filter((e) => e.do === "hurt" || e.do === "shot"), `${who} is free before his last blow`).toEqual([]); // prettier-ignore
      if (!hit && !shots) continue;
      const costs = new Map(
        events.flatMap((e, i) => (e.do === "shot" ? [[`shot ${i}`, e.share]] : e.do === "hurt" ? [[`set ${e.set}`, e.share]] : [])),
      );
      expect(
        [...costs.values()].reduce((n, s) => n + s, 0),
        who,
      ).toBeCloseTo(1, 1);
    }
  }
  const ray = bundleOf(assemble(mech("ironhex"), {}, lib))!,
    simple = bare(ray);
  expect(JSON.stringify(simple)).not.toContain('"extra"');
  expect(simple.cues).toEqual(ray.cues);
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
