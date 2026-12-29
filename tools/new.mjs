// npm run new -- <name>   Starts a blueprint: every bone has one plain block to reshape.
import { existsSync, writeFileSync } from "node:fs";
import { ROOT, format, load } from "./lib.mjs";
const name = process.argv[2];
if (!/^[a-z][a-z0-9-]*$/.test(name ?? "")) { console.error("Usage: npm run new -- my-mech   (lower-case, digits, dashes)"); process.exit(1); }
const file = `${ROOT}mechs/${name}.json`;
if (existsSync(file)) { console.error(`mechs/${name}.json is already there.`); process.exit(1); }
const bp = { ...load(ROOT + "docs/starter.json"), name, title: name, concept: "One sentence: what is it, what is its job, what shape does it repeat?" };
writeFileSync(file, format(bp));
console.log(`Wrote mechs/${name}.json. Next: npm run check -- ${name}`);
