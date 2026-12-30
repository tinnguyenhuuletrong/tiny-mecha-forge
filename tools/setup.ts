// bun run setup     Makes the pictures work: `shot` needs a browser without a window. Does nothing if it is there.
import { ROOT } from "./lib.ts";

const run = (cmd: string[], quiet = false) =>
    Bun.spawnSync(cmd, { cwd: ROOT, stdout: quiet ? "ignore" : "inherit", stderr: quiet ? "ignore" : "inherit" }).success,
  works = (quiet: boolean) => run(["bun", "tools/shot.ts", "thermal", "hero"], quiet); // a real picture is the best test

// Without the libraries every picture fails.
if (!run(["bun", "install"])) {
  console.error("The libraries did not install. The lines above say why.");
  process.exit(1);
}
if (works(true)) console.log("Pictures work. You are ready.");
else {
  console.log("Getting a browser for the pictures...");
  // --no-save: package.json stays as it is.
  if (run(["bun", "add", "--no-save", "playwright"]) && run(["bun", "x", "playwright", "install", "chromium"]) && works(false))
    console.log("Pictures work. You are ready.");
  else {
    console.error("Still no pictures. The lines above say why. On Linux it is often: bunx playwright install-deps chromium");
    process.exit(1);
  }
}
