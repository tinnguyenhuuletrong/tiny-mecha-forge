// The files for a game engine. Slow, so they have a file of their own, like the folds.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Box3, BoxGeometry, type BufferAttribute, type Object3D, SkinnedMesh } from "three";
import { assemble, buildMech } from "../src/build.ts";
import { put } from "../src/forge.ts";
import { gameFiles, gameModel } from "../src/game.ts";
import { clipsOf } from "../src/modes.ts";
import { floats } from "../src/shapes.ts";
import type { Mech } from "../src/types.ts";
import { union } from "../src/union.ts";
import { library, names } from "./lib.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library();
const mech = (n: string): Mech => lib.mechs[n]!;

test.each(names("mechs"))("the game files of %s are closed: every edge has a face on both sides, at every level", async (n) => {
  const m = mech(n);
  for (const style of ["one", "parts"] as const) {
    const { levels, loose } = await gameModel(assemble(m, {}, lib), style);
    expect([m.name, loose]).toEqual([m.name, 0]);
    for (const [i, { object }] of levels.entries())
      object.traverse((o) => {
        if (!(o instanceof SkinnedMesh)) return;
        const { position, skinIndex } = o.geometry.attributes as Record<string, BufferAttribute>,
          index = o.geometry.index!.array,
          at = (k: number) => [position!.getX(k), position!.getY(k), position!.getZ(k), skinIndex!.getX(k)].join(),
          edges = new Map<string, number>();
        for (let k = 0; k < index.length; k++) {
          const [a, b] = [at(index[k]!), at(index[k % 3 === 2 ? k - 2 : k + 1]!)];
          edges.set(`${a}/${b}`, (edges.get(`${a}/${b}`) ?? 0) + 1);
          edges.set(`${b}/${a}`, (edges.get(`${b}/${a}`) ?? 0) - 1);
        }
        expect([m.name, style, i, o.name, [...edges.values()].filter((n) => n !== 0).length]).toEqual([m.name, style, i, o.name, 0]);
      });
  }
});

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

test("two solids in one shape that share an end face are one skin in the game file", async () => {
  const box = (y: number, w: number) => [...floats(put(new BoxGeometry(w, 10, 2), [0, y, 0]).toNonIndexed())],
    skin = await union([[{ paint: 0, tri: [...box(0, 6), ...box(10, 6)] }]]);
  const flat = skin.tri.filter((_, i) => i % 3 === 0 && [0, 1, 2].every((k) => Math.abs(skin.at[skin.tri[i + k]! * 3 + 1]! - 5) < 0.01)); // on the seam
  expect([skin.loose, Math.max(...skin.at.filter((_, i) => i % 3 === 1)), flat.length]).toEqual([0, 15, 0]);
});
