// bun run verify        Is anything broken? Checks the designs your change touches. With a change of the forge: its tests and the core robots too.
// bun run verify:all    The same for every design. GitHub does it every night.
import { touched } from "./touched.ts";

const { mechs, loadouts, modules, forge, why } = touched(),
  bun = process.execPath,
  // A new design cannot break the forge, so its author does not wait for the tests of the forge.
  tests = forge ? [] : ["tools/designs.test.ts", "tools/designs-game.test.ts"];
console.log(
  `\nTo check: ${mechs.length} mechs, ${loadouts.length} refits, ${modules.length} modules (${why})${forge ? ", and the forge itself" : ""}.\n${[...mechs, ...loadouts, ...modules].join(", ")}\n`,
);
for (const step of [["check"], ["fmt", "--check"], ["test", "--parallel", ...tests], ["run", "inspect", "--touched"], ["run", "docs", "--check"]]) {
  const run = Bun.spawn([bun, ...step], { stdio: ["inherit", "inherit", "inherit"] });
  if (await run.exited) {
    console.error(`\nStopped at: bun ${step.join(" ")}. Mend what it says above, then run it again.`);
    process.exit(1);
  }
}
console.log("Nothing is broken. Is it good? Read the look lines of inspect, and look at the sheet.");
