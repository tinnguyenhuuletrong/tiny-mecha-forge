// npm run shot -- <name> [sheet ...]     Pictures without a window, into out/<name>/.
//   turn (default)  front, left, back, hero       clay   the same without paint: judge the shapes
//   silhouette      black on white                head   the head from four sides
//   motion          every clip at its key moment  strip:<clip>  eight frames of one clip
//   sockets         where add-ons plug in         break  armour coming off piece by piece
//   mode            a transforming mech: robot, half-way, and the other form from all sides
// A module name works too and gives its own turn sheet.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import esbuild from "esbuild";
import { validate, validateModule } from "../src/validate.js";
import { ROOT, find, library } from "./lib.mjs";

const [name, ...want] = process.argv.slice(2);
if (!name) { console.error("Usage: npm run shot -- <name> [turn|clay|silhouette|head|motion|sockets|break|mode|strip:<clip> ...]"); process.exit(1); }
const lib = library(), f = find(name), { errors } = f.module ? validateModule(f.module) : validate(f.mech, { motion: false, loadout: f.loadout, library: lib });
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
const id = f.module ? `modules/${f.module.name}` : f.loadout.name ?? f.mech.name;

const require = createRequire(import.meta.url);
let playwright; try { playwright = require("playwright"); } catch { try { playwright = require(execSync("npm root -g").toString().trim() + "/playwright"); } catch { console.error("Pictures need Playwright: npm i -D playwright && npx playwright install chromium"); process.exit(1); } }
const js = (await esbuild.build({ entryPoints: [ROOT + "viewer/studio.js"], bundle: true, write: false, format: "iife", minify: true })).outputFiles[0].text;
const browser = await playwright.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage(); page.on("pageerror", (e) => { console.error("page:", e.message); process.exitCode = 1; });
  await page.setContent(`<body style="margin:0;position:relative"><canvas style="display:block"></canvas><div id="names"></div></body>`); await page.addScriptTag({ content: js });
  const clips = f.mech ? await page.evaluate((m) => window.clipsFor(m), f.mech) : {}, modes = Object.keys(f.mech?.modes ?? {});
  const four = (pose, focus) => ["front", "left", "back", "hero"].map((view) => ({ view, pose, focus, label: view }));
  const key = { walk: 0.05, run: 0.05, jump: 0.6, hit: 0.08, shutdown: 1.6, victory: 1.1 };
  const sheets = f.module ? { turn: [four(), { cols: 4, cell: 420 }], clay: [four(), { cols: 4, cell: 420, look: "clay" }] } : {
    turn: [four("ready"), { cols: 4, cell: 520 }], clay: [four("ready"), { cols: 4, cell: 520, look: "clay" }], silhouette: [four("ready"), { cols: 4, cell: 360, look: "silhouette" }], head: [four("rest", "head"), { cols: 4, cell: 520 }],
    motion: [Object.keys(clips).filter((c) => !clips[c].mode).map((clip) => ({ view: "hero", pose: { clip, time: clips[clip].hit ?? key[clip] ?? 0 }, label: clip })), { cols: 4, cell: 420 }],
    sockets: [["front", "left", "back"].map((view) => ({ view, pose: "rest", label: view, sockets: true })), { cols: 3, cell: 640 }],
    break: [[[], ["head"], ["head", "pauldron.L", "sleeve.L", "arm.L"], ["head", "chest", "pauldron.L", "pauldron.R", "sleeve.L", "sleeve.R", "waist", "leg.L", "leg.R", "pack", "hand.R"]].map((broken) => ({ view: "hero", pose: "ready", broken, label: broken.length > 5 ? "all of it" : broken.length ? "without " + broken.join(", ") : "whole" })), { cols: 4, cell: 460 }],
    ...(modes.length && { mode: [modes.flatMap((m) => [["hero", "ready", "robot"], ["hero", { clip: "to-" + m, time: 0.55 }, "changing"], ["hero", { clip: "to-" + m, time: 0.95 }, "changing"], ["deck", { clip: m, time: 0 }, m], ["front", { clip: m, time: 0 }, m + " from ahead"], ["left", { clip: m, time: 0 }, m + " from its left"], ["top", { clip: m, time: 0 }, m + " from above"], ["back", { clip: m, time: 0 }, m + " from behind"]].map(([view, pose, label]) => ({ view, pose, label }))), { cols: 4, cell: 460 }] }),
  };
  mkdirSync(`${ROOT}out/${id}`, { recursive: true });
  for (const w of want.length ? want : ["turn"]) {
    const clip = w.startsWith("strip:") && w.slice(6);
    if (clip ? !clips[clip] : !sheets[w]) { console.error(`No sheet "${w}" for ${name}. Use ${Object.keys(sheets).join(", ")}${f.mech ? `, or strip:<${Object.keys(clips).join("|")}>` : ""}.`); process.exitCode = 1; continue; }
    const [shots, opt] = clip ? [[...Array(8).keys()].map((i) => { const time = (clips[clip].time * i) / (clips[clip].loop ? 8 : 7); return { view: "hero", pose: { clip, time }, label: `${time.toFixed(2)}s` }; }), { cols: 4, cell: 420 }] : sheets[w];
    const { W, H } = await page.evaluate(([b, s, o]) => window.sheet(b, s, o), [{ mech: f.mech, loadout: f.loadout, module: f.module, library: lib }, shots, opt]);
    await page.setViewportSize({ width: W, height: H });
    const file = `${ROOT}out/${id}/${w.replace(":", "-")}.png`; writeFileSync(file, await page.screenshot()); console.log(file);
  }
} finally { await browser.close(); }
