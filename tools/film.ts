// bun run film [name ...]   Short films of the mechs for the docs, into docs/assets/<name>.mp4, .jpg and .gif. All of them if no name is given.
//                           The films are listed in viewer/film.ts. Needs Playwright and ffmpeg.
import { mkdir, rm } from "node:fs/promises";
import type { Loadout } from "../src/types.ts";
import { openPage } from "./browser.ts";
import { ROOT, library, load, names } from "./lib.ts";

const ALL = ["one-skeleton", "transform", "break-and-refit", "two-hands"],
  FPS = 30,
  [W, H] = [1280, 720],
  lib = await library(),
  loadouts = Object.fromEntries(await Promise.all(names("loadouts").map(async (n) => [n, await load<Loadout>("loadouts", n)] as const)));
const run = (...args: string[]) => {
  const r = Bun.spawnSync(["ffmpeg", "-y", "-loglevel", "error", ...args]);
  if (r.exitCode) throw new Error(r.stderr.toString());
};
for (const name of process.argv.length > 2 ? process.argv.slice(2) : ALL) {
  if (!ALL.includes(name)) {
    console.error(`No film "${name}". Use ${ALL.join(", ")}.`);
    process.exit(1);
  }
  const frames = `${ROOT}out/film/${name}`,
    to = `${ROOT}docs/assets/${name}`,
    { page, close } = await openPage("viewer/film.ts");
  await rm(frames, { recursive: true, force: true });
  await mkdir(frames, { recursive: true });
  const n = await page.evaluate((a) => window.openFilm(a), { name, library: lib, loadouts, W, H });
  for (let i = 0; i < n; i++) {
    const url = await page.evaluate((k) => window.drawFrame(k), i);
    await Bun.write(`${frames}/${String(i).padStart(4, "0")}.jpg`, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
  }
  await close();
  const from = ["-framerate", String(FPS), "-i", `${frames}/%04d.jpg`];
  run(...from, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "28", "-preset", "slow", "-movflags", "+faststart", `${to}.mp4`);
  run(...from, "-vf", "fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none", `${to}.gif`);
  run("-i", `${frames}/0000.jpg`, "-q:v", "4", `${to}.jpg`);
  console.log(`docs/assets/${name}.mp4  ${n} frames`);
}
