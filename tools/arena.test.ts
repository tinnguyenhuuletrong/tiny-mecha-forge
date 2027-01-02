// The arena: everybody can play, and nothing that an author made stays unseen.
import { expect, setDefaultTimeout, test } from "bun:test";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { type Assembly, assemble, buildMech } from "../src/build.ts";
import { fighterOf } from "../viewer/fighter.ts";
import { bakeRoom } from "../viewer/room.ts";
import { cornersOf, finishOf, inkOf } from "../viewer/skin.ts";
import { FINISH } from "../viewer/solid.ts";
import { library, load, names } from "./lib.ts";

setDefaultTimeout(60_000); // slow machines need the time

const lib = await library();
const all: Assembly[] = Object.values(lib.mechs).map((m) => assemble(m, {}, lib));
for (const n of names("creatures")) {
  const c = await load<Creature>("creatures", n);
  all.push(assembleCreature(c, BODIES[c.body]!, lib.effects));
}
test("each design can stand, go and change its form, and each of its moves can be seen", () => {
  for (const a of all) {
    const f = fighterOf(a),
      seen = new Set<string>(["shutdown"]); // his end
    for (const form of f.forms) {
      for (const clip of [f.stand(form), f.go(form), ...f.moves(form), ...f.change(f.forms[0]!, form), ...f.change(form, "")]) {
        expect(f.clips, a.name).toHaveProperty(clip);
        seen.add(clip);
      }
    }
    expect(Object.keys(f.clips).filter((n) => !seen.has(n)), a.name).toEqual([]); // prettier-ignore
    expect(f.bundle.cues.filter((c) => c.clip && !seen.has(c.clip)).map((c) => c.play), a.name).toEqual([]); // prettier-ignore
  }
});
test("a great move hurts somebody, and its effects say when", () => {
  const blows = (n: string) => {
    const f = fighterOf(all.find((a) => a.name === n)!);
    return f.hurts(f.skill!.move);
  };
  for (const a of all) {
    const f = fighterOf(a);
    if (!f.skill) continue;
    expect([f.best(""), f.way(f.skill.move)], a.name).toEqual([f.skill.move, "skill"]);
    for (const { at } of f.hurts(f.skill.move)) expect(at, a.name).toBeLessThan(2.5); // later, nobody knows any more whose it was
  }
  expect(blows("sastruga")).toEqual([{ at: 0.8, until: 1.3, do: "hurt", share: 1, set: 0, how: "line", long: 4.2, wide: 0.8, turn: 0 }]);
  expect(blows("aerogram").map((b) => b.how)).toEqual(["target", "target", "target"]);
});
test("the hand sees the shape of each move that hurts, before he does it", () => {
  for (const a of all) {
    const f = fighterOf(a);
    for (const form of f.forms) for (const n of f.moves(form)) expect(f.marks(n).length > 0, `${a.name} ${n}`).toBe(f.way(n) !== undefined);
    expect(f.basic(""), a.name).toBeDefined();
  }
  const marks = (n: string) => {
    const f = fighterOf(all.find((a) => a.name === n)!);
    return f.marks(f.skill!.move);
  };
  expect(marks("sastruga")).toEqual([{ as: "strip", long: 4.2, wide: 0.8, turn: 0 }]);
  expect(marks("aerogram")).toEqual([{ as: "ring", long: 0.9, there: true }]);
  expect(marks("rubric").length).toBe(5);
});
test("the move he shows first", () => {
  const best = (n: string, form = "") => {
    const f = fighterOf(all.find((a) => a.name === n)!),
      move = f.best(form)!;
    return [move, f.way(move)];
  };
  expect(best("sekhem")).toEqual(["chop", "beam"]);
  expect(best("fenwarden")[1]).toBe("shots");
  expect(best("rookie", "tank")).toEqual(["tank-fire", "shots"]);
  expect(best("dinh-mui")[1]).toBe("blow");
});
test("the painter of WebGPU has a finish for each corner, and ink for each robot", () => {
  const mech = buildMech(all.find((a) => a.name === "sastruga")!),
    [corners, finish, ink] = [cornersOf(mech), finishOf(mech), inkOf(mech)],
    groups = Object.keys(mech.pieces).length * mech.skeleton.bones.length;
  expect(finish.length / FINISH).toBe(corners.length / 10);
  expect(new Set(finish.filter((_, i) => i % FINISH === 2)).size).toBeGreaterThan(1); // some of him has clear coat, some has not
  expect(ink.length % 8).toBe(0); // two ends for each line
  for (let i = 3; i < ink.length; i += 4) expect(ink[i]! < groups).toBe(true);
});
test("without WebGL the paint mirrors a grey room, and the arena still opens", () => {
  const { width, height, layers, texels } = bakeRoom(); // there is no WebGL here
  expect(texels.length).toBe(width * height * layers * 4);
  expect(texels.every(Boolean)).toBe(true);
});
