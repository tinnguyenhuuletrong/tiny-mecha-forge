// Every design on disk, one test each. In a file of its own, so that it runs beside the tests of the forge and not after them.
import { expect, setDefaultTimeout, test } from "bun:test";
import { assemble, buildMech } from "../src/build.ts";
import { BONES } from "../src/skeleton.ts";
import type { Loadout } from "../src/types.ts";
import { validate, validateModule } from "../src/validate.ts";
import template from "../templates/mech.ts";
import { library, load, names } from "./lib.ts";

setDefaultTimeout(60_000); // the checks build every design; slow machines need the time
const lib = await library(),
  loadouts = await Promise.all(names("loadouts").map((n) => load<Loadout>("loadouts", n)));
const pose = (m: ReturnType<typeof buildMech>) => m.skeleton.bones.map((b) => [b.name, ...b.position.toArray().map((v) => +v.toFixed(4))]);

const designs = [...Object.values(lib.mechs).map((m) => [m.name, m, {}] as const), ...loadouts.map((l) => [l.name, lib.mechs[l.base]!, l] as const)];
test.each(designs)("%s builds without errors, on the same skeleton", (_, bp, loadout) => {
  const same = pose(buildMech(assemble(template, {}, lib)));
  expect(same.length).toBe(BONES.length);
  expect(validate(bp, { motion: false, loadout, library: lib }).errors).toEqual([]);
  expect(pose(buildMech(assemble(bp, loadout, lib)))).toEqual(same);
});
test("every module fits its size", () => {
  for (const m of Object.values(lib.modules)) expect(validateModule(m).errors).toEqual([]);
});
