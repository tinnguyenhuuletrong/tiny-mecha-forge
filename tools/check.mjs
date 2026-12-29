// npm run check [-- name ...]   Reads blueprints and says what is wrong with them. Exit 1 on errors.
import { validate } from "../src/validate.js";
import { load, names } from "./lib.mjs";
const list = process.argv.slice(2); let bad = 0;
for (const n of list.length ? list : names()) {
  const { errors, warnings, report } = validate(load(n));
  console.log(`\n${n}: ${errors.length ? "BROKEN" : warnings.length ? `builds, ${warnings.length} warning(s)` : "clean"}`);
  for (const e of errors) console.log("  error  " + e);
  for (const w of warnings) console.log("  warn   " + w);
  if (report) console.log("  " + JSON.stringify(report));
  bad += errors.length;
}
process.exit(bad ? 1 : 0);
