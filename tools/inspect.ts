// bun run inspect [name ...]   Judges mechs, creatures, modules, loadouts and effects by name; everything if no name is given. Exit 1 on errors.
// bun run inspect --touched    Those that your change can break: what `bun run verify` asks.
// "error" and "warn" are measured faults; "look" is a hint about how it will read, to be settled by looking at a picture.
// Types are `bun check`'s job. This looks at the built thing: does it fit, touch, balance and clear itself in motion?
import { availableParallelism } from "node:os";
import { clipsOf } from "../src/moves.ts";
import { movesFor } from "../src/free-form.ts";
import { SCRAP, bundleOf, gaps, plainGuns, toShow, validateEffect } from "../src/effects.ts";
import type { Recipe } from "../src/types.ts";
import { KINDS, assembled, find, isEffect, judge, library, load, names } from "./lib.ts";
import { touched } from "./touched.ts";

const want = process.argv.slice(2);
if (!want.length || want[0] === "--touched") {
  // Many: shared out over the processor's cores, robots first because they take longest.
  const all = [...KINDS.flatMap(want.length ? (k) => touched()[k] : names), ...names("effects")], // an effect costs nothing to check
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
  const { errors, warnings, hints = [], report } = judge(f, lib);
  console.log(
    `${f.kind} ${n}: ${errors.length ? "BROKEN" : warnings.length ? `builds, ${warnings.length} warning(s)` : `clean${hints.length ? ", but not good yet" : ""}`}`,
  );
  for (const e of errors) console.log(`  error  ${e}`);
  for (const w of warnings) console.log(`  warn   ${w}`);
  for (const h of hints) console.log(`  look   ${h}`);
  if (report) console.log(`  ${JSON.stringify(report)}`);
  const a = f.kind !== "module" && !errors.length && assembled(f, lib),
    all = a && bundleOf(a),
    fx = all && all.cues.some((c) => c.play !== SCRAP) ? all : null, // what everybody has is no news
    plain = a ? plainGuns(a) : [],
    things = f.kind === "creature" ? Object.keys(f.creature.forms ?? {}).flatMap(movesFor) : null,
    played = new Set(fx?.cues.map((c) => c.clip)),
    changes = a && fx ? (things?.filter((c) => played.has(c)) ?? Object.keys(clipsOf(a)).filter((c) => /^(to|from)-/.test(c))) : [];
  if (plain.length)
    console.log(`  look   A gun with the plain flash that everybody has: ${plain.join(", ")}. Its own is an effect in its module with on: "shot".`);
  for (const g of a && fx ? gaps(a, fx) : []) console.log(`  look   ${g}: in between nothing happens. Let it go on until then.`);
  for (const { cue, in: moves, from } of fx ? toShow(fx) : [])
    console.log(`  plays  ${cue.play} on ${cue.on}${from.length ? ` at ${from.join(", ")}` : ""}${moves.length ? `: ${moves.join(", ")}` : ""}`);
  if (!errors.length)
    console.log(
      `  next   bun run shot ${n}   then open the picture${f.kind === "module" ? "" : `; when it looks right: motion${("mech" in f && f.mech.modes) || ("creature" in f && f.creature.forms) ? " mode" : ""}${fx ? ["", "fx", ...changes.map((c) => `fx:${c}`), "fx:break"].join(" ") : ""}`}`,
    );
  bad += errors.length;
}
process.exit(bad ? 1 : 0);
