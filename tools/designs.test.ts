// Every design your change touches, one test each. What `inspect` says is not asked again here: `bun run verify` runs both.
// Never loop over the whole gallery in another test: the time would grow with every robot that somebody adds.
import { expect, setDefaultTimeout, test } from "bun:test";
import { Euler, Vector3 } from "three";
import { type Assembly, assemble, buildMech } from "../src/build.ts";
import { strikeOf } from "../src/facts.ts";
import { FORMS, bothOf } from "../src/modes.ts";
import { clipsOf, sample } from "../src/moves.ts";
import { BONES, HOLDS } from "../src/skeleton.ts";
import { SLOTS, SLOT_TYPES } from "../src/slots.ts";
import type { Loadout, SlotName } from "../src/types.ts";
import { worldMatrices } from "../src/validate.ts";
import template from "../templates/mech.ts";
import { library, load } from "./lib.ts";
import { touched } from "./touched.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library(),
  { mechs, loadouts } = touched(),
  refits = await Promise.all(loadouts.map((n) => load<Loadout>("loadouts", n)));
const robots = [...mechs.map((n) => assemble(lib.mechs[n]!, {}, lib)), ...refits.map((l) => assemble(lib.mechs[l.base]!, l, lib))].map(
  (a) => [a.name, a] as const,
);
const pose = (m: ReturnType<typeof buildMech>) => m.skeleton.bones.map((b) => [b.name, ...b.position.toArray().map((v) => +v.toFixed(4))]);

test.each(robots)("%s stands on the one shared skeleton", (_, a) => {
  const same = pose(buildMech(assemble(template, {}, lib)));
  expect(same.length).toBe(BONES.length);
  expect(pose(buildMech(a))).toEqual(same);
});
test.each(robots)("every gun on %s has a move that fires it, from a muzzle that is there", (_, a) => {
  const nodes = new Set<string>();
  buildMech(a).object.traverse((o) => o.name.startsWith("muzzle_") && nodes.add(o.name));
  const fired = Object.values(clipsOf(a)).flatMap((c) => c.shots ?? []);
  for (const { from } of fired) expect(nodes.has(from), from).toBe(true);
  for (const slot of Object.keys(a.guns) as SlotName[]) {
    const { form } = SLOT_TYPES[SLOTS[slot].type];
    if (form && !a.modes?.[form]) continue; // it never takes that form
    if (slot === "hand.L" && a.guns["hand.R"]) continue; // the right one fires
    expect(
      fired.some((s) => s.from === `muzzle_${slot.replace(".", "_")}_0`),
      `nothing fires ${slot}`,
    ).toBe(true);
  }
});
/** Both fists are on the bar of a two-handed weapon in every move that fights with it. In a great move one lets go, and is back at the end. */
function bothHandsStay(a: Assembly) {
  const S = bothOf(a.holds)?.main;
  if (!S) return;
  const { hold, second } = a.holds[`hand.${S}`]!,
    turn = new Euler(...(HOLDS[hold][S].map((v) => (v * Math.PI) / 180) as [number, number, number]));
  for (const [name, c] of Object.entries(clipsOf(a))) {
    if (["shutdown", "victory"].includes(name) || c.group in FORMS) continue; // there the hands let go
    for (let i = 0; i <= 10; i += c.group === "Skill" ? 10 : 1) {
      const m = worldMatrices(sample(c, (c.time * i) / 10)),
        bar = new Vector3(...second!.at).applyEuler(turn).applyMatrix4(m[`grip.${S}`]),
        fist = new Vector3().setFromMatrixPosition(m[`grip.${S === "R" ? "L" : "R"}`]);
      expect(fist.distanceTo(bar), `${name} at ${i}/10`).toBeLessThan(1.2);
    }
  }
}
test.each(robots)("%s keeps two hands on a two-handed weapon", (_, a) => bothHandsStay(a));
test("the moves for two hands are good for a long bar, a hilt and a gun, whichever hand leads", () => {
  for (const weapon of ["keystone", "furrow", "gatling"])
    for (const S of ["R", "L"] as const) {
      const a = assemble(lib.mechs.kestrel!, { slots: { "hand.R": "none", "arm.L": "none", [`hand.${S}`]: weapon } }, lib);
      expect(bothOf(a.holds)?.main).toBe(S);
      bothHandsStay(a);
    }
});
test.each(robots)("%s has a head of a good size under his helmet", (_, a) => {
  const at = buildMech(a, { onlyFrame: true }).pieces.frame!.mesh.geometry.getAttribute("position"),
    top = Math.max(...Array.from({ length: at.count }, (_, i) => at.getY(i) / 0.02));
  expect(top - BONES.find((b) => b.name === "head")!.world[1]).toBeGreaterThan(14);
});
test.each(robots)("%s reaches farther with a thrust than with a cut", (_, a) => {
  const { thrust, slash } = clipsOf(a);
  if (!thrust) return;
  expect(strikeOf(a, thrust)!.reach).toBeGreaterThan(strikeOf(a, slash!)!.reach);
  expect(Math.abs(strikeOf(a, thrust)!.arc[0])).toBeLessThan(35); // straight ahead
});
