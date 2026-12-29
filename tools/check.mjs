// npm run check [-- name ...]   Checks mechs, modules and loadouts by name. Exit 1 on errors.
import { validate, validateModule } from "../src/validate.js";
import { find, library, names } from "./lib.mjs";
const want = process.argv.slice(2), lib = library(); let bad = 0;
for (const n of want.length ? want : [...names("mechs"), ...names("modules"), ...names("loadouts")]) {
  const f = find(n), { errors, warnings, report } = f.kind === "module" ? validateModule(f.module) : validate(f.mech, { loadout: f.loadout, library: lib });
  console.log(`${f.kind} ${n}: ${errors.length ? "BROKEN" : warnings.length ? `builds, ${warnings.length} warning(s)` : "clean"}`);
  for (const e of errors) console.log("  error  " + e);
  for (const w of warnings) console.log("  warn   " + w);
  if (report && want.length) console.log("  " + JSON.stringify(report));
  bad += errors.length;
}
process.exit(bad ? 1 : 0);
