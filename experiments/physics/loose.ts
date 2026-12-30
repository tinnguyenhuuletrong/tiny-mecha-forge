// Every shared move on every robot, with loose parts: does the loop close, and does the harness still call it clean?
import { assemble } from "../../src/build.ts";
import { CLIPS } from "../../src/clips.ts";
import { clipsOf } from "../../src/modes.ts";
import { library } from "../../tools/lib.ts";
import { loosen } from "./swing.ts";
const lib = await library(),
  only = process.argv.slice(2);
for (const [name, mech] of Object.entries(lib.mechs)) {
  if (only.length && !only.includes(name)) continue;
  const a = assemble(mech, {}, lib),
    start = performance.now();
  let seam = 0,
    moves = 0;
  for (const clip of Object.keys(clipsOf(a)).filter((c) => c in CLIPS)) {
    seam = Math.max(seam, loosen(a, clip).seam);
    moves++;
  }
  console.log(
    `${name.padEnd(11)} ${moves} moves, ${((performance.now() - start) / moves).toFixed(0)} ms each, loops close to ${seam.toFixed(2)} degrees`,
  );
}
