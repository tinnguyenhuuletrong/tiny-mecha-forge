// bun run inspect [name ...]   Judges mechs, modules and loadouts by name; everything if no name is given. Exit 1 on errors.
// Types are `bun check`'s job. This looks at the built thing: does it fit, touch, balance and clear itself in motion?
import { validate, validateModule } from "../src/validate.ts";
import { find, library, names } from "./lib.ts";

const want = process.argv.slice(2),
  lib = await library();
let bad = 0;
for (const n of want.length ? want : [...names("mechs"), ...names("modules"), ...names("loadouts")]) {
  const f = await find(n);
  const { errors, warnings, report } = f.kind === "module" ? validateModule(f.module) : validate(f.mech, { loadout: f.loadout, library: lib });
  console.log(`${f.kind} ${n}: ${errors.length ? "BROKEN" : warnings.length ? `builds, ${warnings.length} warning(s)` : "clean"}`);
  for (const e of errors) console.log(`  error  ${e}`);
  for (const w of warnings) console.log(`  warn   ${w}`);
  if (report && want.length) console.log(`  ${JSON.stringify(report)}`);
  bad += errors.length;
}
process.exit(bad ? 1 : 0);
