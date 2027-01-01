// The files for a game engine. Slow, so they have a file of their own, like the folds. The files of each design: tools/designs-game.test.ts.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Box3, BoxGeometry, CylinderGeometry, type Mesh, type Object3D, Vector3 } from "three";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { assemble, buildMech } from "../src/build.ts";
import { bundleOf } from "../src/effects.ts";
import { cut, free, put } from "../src/forge.ts";
import { formModel, gameFiles, gameModel, stiffModel } from "../src/game.ts";
import { clipsOf } from "../src/moves.ts";
import { floats } from "../src/shapes.ts";
import type { Mech, Module } from "../src/types.ts";
import { union } from "../src/union.ts";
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
