// bun run inspect [name ...]   Judges mechs, modules and loadouts by name; everything if no name is given. Exit 1 on errors.
// "error" and "warn" are measured faults; "look" is a hint about how it will read, to be settled by looking at a picture.
// Types are `bun check`'s job. This looks at the built thing: does it fit, touch, balance and clear itself in motion?
import { validate, validateModule } from "../src/validate.ts";
import { find, library, names } from "./lib.ts";

const want = process.argv.slice(2),
  lib = await library();
let bad = 0;
const faulty: string[] = [];
for (const n of want.length ? want : [...names("mechs"), ...names("modules"), ...names("loadouts")]) {
  const f = await find(n);
  const {
    errors,
    warnings,
    hints = [],
    report,
  } = f.kind === "module" ? validateModule(f.module) : validate(f.mech, { loadout: f.loadout, library: lib });
  console.log(`${f.kind} ${n}: ${errors.length ? "BROKEN" : warnings.length ? `builds, ${warnings.length} warning(s)` : "clean"}`);
  for (const e of errors) console.log(`  error  ${e}`);
  for (const w of warnings) console.log(`  warn   ${w}`);
  for (const h of hints) console.log(`  look   ${h}`);
  if (report && want.length) console.log(`  ${JSON.stringify(report)}`);
  if (want.length && !errors.length)
    console.log(
      `  next   bun run shot ${n}   then open the picture${f.kind === "module" ? "" : `; when it looks right: motion${f.mech.modes ? " mode" : ""}`}`,
    );
  bad += errors.length;
  if (errors.length + warnings.length) faulty.push(n);
}
if (!want.length) console.log(faulty.length ? `\nNot clean: ${faulty.join(", ")}. Look at each: bun run inspect <name>` : "\nEvery design is clean.");
process.exit(bad ? 1 : 0);
