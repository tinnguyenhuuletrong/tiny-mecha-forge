// bun run inspect [name ...]   Judges mechs, modules, loadouts and effects by name; everything if no name is given. Exit 1 on errors.
// "error" and "warn" are measured faults; "look" is a hint about how it will read, to be settled by looking at a picture.
// Types are `bun check`'s job. This looks at the built thing: does it fit, touch, balance and clear itself in motion?
import { validate, validateModule } from "../src/validate.ts";
import { availableParallelism } from "node:os";
import { assemble } from "../src/build.ts";
import { bundleOf, toShow, validateEffect } from "../src/effects.ts";
import type { Recipe } from "../src/types.ts";
import { find, isEffect, library, load, names } from "./lib.ts";

const want = process.argv.slice(2);
if (!want.length) {
  // All of them: shared out over the processor's cores, robots first because they take longest.
  const all = [...names("mechs"), ...names("loadouts"), ...names("modules"), ...names("effects")],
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
  console.log(faulty.length ? `\nNot clean: ${faulty.sort().join(", ")}. Look at each: bun run inspect <name>` : "\nEvery design is clean.");
  process.exit(failed ? 1 : 0);
}
const lib = await library();
let bad = 0;
for (const n of want) {
  if (isEffect(n)) {
    const { errors, hints, report } = validateEffect(await load<Recipe>("effects", n));
    console.log(`effect ${n}: ${errors.length ? "BROKEN" : "clean"}`);
    for (const e of errors) console.log(`  error  ${e}`);
    for (const h of hints) console.log(`  look   ${h}`);
    if (report) console.log(`  ${JSON.stringify(report)}\n  next   bun run shot ${n}   then open the picture. On a robot: bun run shot <mech> fx`);
    bad += errors.length;
    continue;
  }
  const f = await find(n);
  const {
    errors,
    warnings,
    hints = [],
    report,
  } = f.kind === "module" ? validateModule(f.module, lib.effects) : validate(f.mech, { loadout: f.loadout, library: lib });
  console.log(
    `${f.kind} ${n}: ${errors.length ? "BROKEN" : warnings.length ? `builds, ${warnings.length} warning(s)` : `clean${hints.length ? ", but not good yet" : ""}`}`,
  );
  for (const e of errors) console.log(`  error  ${e}`);
  for (const w of warnings) console.log(`  warn   ${w}`);
  for (const h of hints) console.log(`  look   ${h}`);
  if (report) console.log(`  ${JSON.stringify(report)}`);
  const fx = f.kind !== "module" && !errors.length && bundleOf(assemble(f.mech, f.loadout, lib));
  for (const { cue, in: moves } of fx ? toShow(fx) : [])
    console.log(
      `  plays  ${cue.play} on ${cue.on}${cue.from || cue.slot ? ` at ${cue.from ?? cue.slot}` : ""}${moves.length ? `: ${moves.join(", ")}` : ""}`,
    );
  if (!errors.length)
    console.log(
      `  next   bun run shot ${n}   then open the picture${f.kind === "module" ? "" : `; when it looks right: motion${f.mech.modes ? " mode" : ""}${fx ? " fx" : ""}`}`,
    );
  bad += errors.length;
}
process.exit(bad ? 1 : 0);
