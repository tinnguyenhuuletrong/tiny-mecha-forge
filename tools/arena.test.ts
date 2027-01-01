// The arena: everybody can play, and nothing that an author made stays unseen.
import { expect, test } from "bun:test";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { type Assembly, assemble } from "../src/build.ts";
import { fighterOf } from "../viewer/fighter.ts";
import { library, load, names } from "./lib.ts";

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
