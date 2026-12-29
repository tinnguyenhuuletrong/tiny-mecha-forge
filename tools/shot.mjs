// npm run shot -- <mech> [sheet ...]     Pictures without a window, into out/<mech>/.
//   turn (default)  front, left, back, hero       clay   the same without paint: judge the shapes
//   silhouette      black on white                head   the head from four sides
//   motion          every clip at its key moment  strip:<clip>  eight frames of one clip
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import esbuild from "esbuild";
import { validate } from "../src/validate.js";
import { ROOT, load } from "./lib.mjs";

const [name, ...want] = process.argv.slice(2);
if (!name) { console.error("Usage: npm run shot -- <mech> [turn|clay|silhouette|head|motion|strip:<clip> ...]"); process.exit(1); }
const bp = load(name), { errors } = validate(bp, { motion: false });
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const require = createRequire(import.meta.url);
let playwright; try { playwright = require("playwright"); } catch { try { playwright = require(execSync("npm root -g").toString().trim() + "/playwright"); } catch { console.error("Pictures need Playwright: npm i -D playwright && npx playwright install chromium"); process.exit(1); } }
const js = (await esbuild.build({ entryPoints: [ROOT + "viewer/studio.js"], bundle: true, write: false, format: "iife", minify: true })).outputFiles[0].text;
const browser = await playwright.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage(); page.on("pageerror", (e) => { console.error("page:", e.message); process.exitCode = 1; });
  await page.setContent(`<body style="margin:0;position:relative"><canvas style="display:block"></canvas><div id="names"></div></body>`); await page.addScriptTag({ content: js });
  const clips = await page.evaluate(() => window.clips);
  const four = (pose, focus) => ["front", "left", "back", "hero"].map((view) => ({ view, pose, focus, label: view }));
  const key = { walk: 0.05, run: 0.05, jump: 0.6, guard: 0, hit: 0.08, shutdown: 1.6, victory: 1.1, idle: 0, boost: 0 };
  const sheets = {
    turn: [four("ready"), { cols: 4, cell: 520 }], clay: [four("ready"), { cols: 4, cell: 520, look: "clay" }], silhouette: [four("ready"), { cols: 4, cell: 360, look: "silhouette" }],
    head: [four("rest", "head"), { cols: 4, cell: 520 }],
    motion: [Object.keys(clips).map((clip) => ({ view: "hero", pose: { clip, time: clips[clip].hit ?? key[clip] ?? 0 }, label: clip })), { cols: 4, cell: 420 }],
  };
  mkdirSync(`${ROOT}out/${bp.name}`, { recursive: true });
  for (const w of want.length ? want : ["turn"]) {
    const clip = w.startsWith("strip:") && w.slice(6);
    if (clip ? !clips[clip] : !sheets[w]) { console.error(`No sheet "${w}". Use ${Object.keys(sheets).join(", ")}, or strip:<${Object.keys(clips).join("|")}>.`); process.exitCode = 1; continue; }
    const [shots, opt] = clip ? [[...Array(8).keys()].map((i) => { const time = (clips[clip].time * i) / (clips[clip].loop ? 8 : 7); return { view: "hero", pose: { clip, time }, label: `${time.toFixed(2)}s` }; }), { cols: 4, cell: 420 }] : sheets[w];
    const { W, H } = await page.evaluate(([b, s, o]) => window.sheet(b, s, o), [bp, shots, opt]);
    await page.setViewportSize({ width: W, height: H });
    const file = `${ROOT}out/${bp.name}/${w.replace(":", "-")}.png`; writeFileSync(file, await page.screenshot()); console.log(file);
    if (opt.look === "silhouette" || opt.look === "clay") { await page.reload(); await page.setContent(`<body style="margin:0;position:relative"><canvas style="display:block"></canvas><div id="names"></div></body>`); await page.addScriptTag({ content: js }); }
  }
} finally { await browser.close(); }
