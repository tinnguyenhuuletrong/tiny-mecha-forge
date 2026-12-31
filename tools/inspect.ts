// bun run inspect [name ...]   Judges mechs, modules and loadouts by name; everything if no name is given. Exit 1 on errors.
// bun run inspect --touched    Those that your change can break: what `bun run verify` asks.
// "error" and "warn" are measured faults; "look" is a hint about how it will read, to be settled by looking at a picture.
// Types are `bun check`'s job. This looks at the built thing: does it fit, touch, balance and clear itself in motion?
import { validate, validateModule } from "../src/validate.ts";
import { availableParallelism } from "node:os";
import { find, library, names } from "./lib.ts";
import { touched } from "./touched.ts";

const want = process.argv.slice(2);
if (!want.length || want[0] === "--touched") {
  // Many: shared out over the processor's cores, robots first because they take longest.
  const { mechs, loadouts, modules } = want.length ? touched() : { mechs: names("mechs"), loadouts: names("loadouts"), modules: names("modules") },
    all = [...mechs, ...loadouts, ...modules],
    count = all.length,
    said = new Map<string, string>();
  let failed = false;
  await Promise.all(
    Array.from({ length: Math.min(8, availableParallelism()) }, async () => {
      for (let n = all.shift(); n; n = all.shift()) {
        const run = Bun.spawn([process.execPath, import.meta.path, n], { stdout: "pipe", stderr: "inherit" }),
          text = await new Response(run.stdout).text();
        if (await run.exited) failed = true;
        said.set(n, text.replace(/^ {2}(\{|next ).*\n/gm, ""));
      }
    }),
  );
  for (const [, text] of [...said].sort(([a], [b]) => (a < b ? -1 : 1))) process.stdout.write(text);
  const faulty = [...said].filter(([, text]) => !/^\w+ \S+: clean/.test(text)).map(([n]) => n);
  console.log(
    faulty.length ? `\nNot clean: ${faulty.sort().join(", ")}. Look at each: bun run inspect <name>` : `\nEvery design is clean. Checked: ${count}.`,
  );
  process.exit(failed ? 1 : 0);
}
const lib = await library();
let bad = 0;
for (const n of want) {
  const f = await find(n);
  const {
    errors,
    warnings,
    hints = [],
    report,
  } = f.kind === "module" ? validateModule(f.module) : validate(f.mech, { loadout: f.loadout, library: lib });
  console.log(
    `${f.kind} ${n}: ${errors.length ? "BROKEN" : warnings.length ? `builds, ${warnings.length} warning(s)` : `clean${hints.length ? ", but not good yet" : ""}`}`,
  );
  for (const e of errors) console.log(`  error  ${e}`);
  for (const w of warnings) console.log(`  warn   ${w}`);
  for (const h of hints) console.log(`  look   ${h}`);
  if (report) console.log(`  ${JSON.stringify(report)}`);
  if (!errors.length)
    console.log(
      `  next   bun run shot ${n}   then open the picture${f.kind === "module" ? "" : `; when it looks right: motion${f.mech.modes ? " mode" : ""}`}`,
    );
  bad += errors.length;
}
process.exit(bad ? 1 : 0);
