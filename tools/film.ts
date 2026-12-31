// bun run film [name ...]   Short films of the mechs for the docs, into docs/assets/<name>.mp4, .jpg and .gif. All of them if no name is given.
//                           The films are listed in viewer/film.ts. Needs Playwright and ffmpeg.
import { existsSync, readdirSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { basename } from "node:path";
import type { Creature } from "../src/body.ts";
import type { Loadout } from "../src/types.ts";
import { openPage } from "./browser.ts";
import { ROOT, library, load, names } from "./lib.ts";

const ALL = [
    "one-skeleton",
    "transform",
    "tako",
    "giao-thua",
    "ship",
    "tank",
    "moves",
    "loose",
    "break-and-refit",
    "two-hands",
    "journey",
    "tet",
    "dinh-mui",
    "suitcase",
  ],
  FPS = 30,
  [W, H] = [1280, 720],
  lib = await library(),
  all = async <T extends Creature | Loadout>(kind: "creatures" | "loadouts") =>
    Object.fromEntries(await Promise.all(names(kind).map(async (n) => [n, await load<T>(kind, n)] as const))),
  loadouts = await all<Loadout>("loadouts"),
  creatures = await all<Creature>("creatures");
/** These also play where a video does not, such as on GitHub. Not the long ones: a GIF of them would be 5 MB. */
const GIFS = ["one-skeleton", "transform", "tako", "break-and-refit", "two-hands", "dinh-mui", "suitcase"];
/** Films with words: they use the fonts of the website, and the pictures in docs/assets/<name> if there are any. */
const WORDS = ["ship", "tank", "moves", "loose", "journey", "tet", "dinh-mui", "suitcase"];
const FONTS = `${ROOT}website/node_modules/@fontsource-variable/`,
  files: Record<string, string> = {};
async function words(name: string) {
  const from = [
    ...["latin", "vietnamese"].flatMap((s) => [
      `${FONTS}archivo/files/archivo-${s}-wdth-normal.woff2`,
      `${FONTS}geist-mono/files/geist-mono-${s}-wght-normal.woff2`,
      `${FONTS}source-serif-4/files/source-serif-4-${s}-wght-normal.woff2`,
    ]),
    ...(existsSync(`${ROOT}docs/assets/${name}`) ? readdirSync(`${ROOT}docs/assets/${name}`) : []).map((f) => `${ROOT}docs/assets/${name}/${f}`),
  ];
  if (!existsSync(from[0]!)) throw new Error("The fonts come with the website. Run: cd website && bun install");
  for (const f of from) files[basename(f)] = `data:${Bun.file(f).type};base64,${Buffer.from(await Bun.file(f).bytes()).toString("base64")}`;
}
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
  if (WORDS.includes(name)) await words(name);
  const sharp = name === "tet" ? 1.5 : 1; // a chat is all small words
  const n = await page.evaluate((a) => window.openFilm(a), { name, library: lib, creatures, loadouts, W: W * sharp, H: H * sharp, files });
  for (let i = 0; i < n; i++) {
    const url = await page.evaluate((k) => window.drawFrame(k), i);
    await Bun.write(`${frames}/${String(i).padStart(4, "0")}.jpg`, Buffer.from(url.slice(url.indexOf(",") + 1), "base64"));
  }
  await close();
  const from = ["-framerate", String(FPS), "-i", `${frames}/%04d.jpg`];
  run(...from, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "28", "-preset", "slow", "-movflags", "+faststart", `${to}.mp4`);
  if (GIFS.includes(name))
    run(...from, "-vf", "fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=none", `${to}.gif`);
  run("-i", `${frames}/0000.jpg`, "-q:v", "4", `${to}.jpg`);
  console.log(`docs/assets/${name}.mp4  ${n} frames`);
}
