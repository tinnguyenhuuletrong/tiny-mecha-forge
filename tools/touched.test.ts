// What a change makes us check: tools/touched.ts, on six small files.
import { expect, test } from "bun:test";
import { names } from "./lib.ts";
import { CORE, touchedBy } from "./touched.ts";

const text = {
  "parts/claw.ts": "export const claw = 1;",
  "modules/great-axe.ts": 'import { claw } from "../parts/claw.ts";',
  "modules/spare.ts": "",
  "mechs/kestrel.ts": 'slots: { "hand.R": "great-axe" }',
  "mechs/newcomer.ts": 'slots: { "hand.R": "spare" }',
  "loadouts/old-kestrel.ts": 'base: "kestrel"',
  "bodies/beast.ts": "",
  "creatures/emberlow.ts": 'import { BEAST } from "../bodies/beast.ts";',
};
const touch = (...files: string[]) => touchedBy(files.map((f) => ({ file: f.replace("+", ""), added: f.startsWith("+") })), text); // prettier-ignore

test("a new design is checked alone, and its author does not wait for the tests of the forge", () => {
  expect(touch("+mechs/newcomer.ts", "+modules/spare.ts", "docs/reference/gallery.md", "+docs/assets/gallery/newcomer.jpg")).toMatchObject({
    mechs: ["newcomer"],
    modules: ["spare"],
    loadouts: [],
    forge: false,
  });
});
test("a changed part is followed up: to its module, the mech that wears it, and the refit of that mech", () => {
  expect(touch("parts/claw.ts")).toMatchObject({ modules: ["great-axe"], mechs: ["kestrel"], loadouts: ["old-kestrel"], forge: true });
});
test("a change of the forge asks for the core designs and what they wear, not for the rest", () => {
  expect(touch("src/build.ts")).toMatchObject({ mechs: ["kestrel"], modules: ["great-axe"], loadouts: [], forge: true });
});
test("a changed body is tried on its creatures, and a core creature is asked when the forge changes", () => {
  expect(touch("bodies/beast.ts")).toMatchObject({ creatures: ["emberlow"], mechs: [], forge: true });
  expect(touch("src/build.ts").creatures).toEqual(["emberlow"]);
});
test("a change of the checks themselves is tried on the core designs", () => {
  for (const file of ["tools/designs.test.ts", "tools/designs-game.test.ts", "tools/edges.ts", "tools/touched.ts", "templates/mech.ts"])
    expect(touch(file).mechs, file).toEqual(["kestrel"]);
});
test("a page touches nothing, a tool only the tests, a deleted part what still names it", () => {
  expect(touch("docs/next.md", "README.md")).toMatchObject({ mechs: [], modules: [], loadouts: [], forge: false });
  expect(touch("tools/shot.ts")).toMatchObject({ mechs: [], modules: [], loadouts: [], forge: true });
  const { "modules/great-axe.ts": _, ...left } = text;
  expect(touchedBy([{ file: "modules/great-axe.ts", added: false }], left)).toMatchObject({ mechs: ["kestrel"], modules: [], forge: true });
});
test("every core robot is there", () => {
  expect(CORE.filter((n) => ![...names("mechs"), ...names("creatures")].includes(n))).toEqual([]);
});
