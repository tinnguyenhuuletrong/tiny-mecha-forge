// Headless Chromium with one of our scripts running in it. Shared by shot.ts and film.ts.
import { createRequire } from "node:module";
import { ROOT } from "./lib.ts";

const require = createRequire(import.meta.url),
  globalRoot = () => Bun.spawnSync(["npm", "root", "-g"]).stdout.toString().trim();
export interface Page {
  on(e: "pageerror", fn: (e: Error) => void): void;
  setContent(h: string): Promise<void>;
  addScriptTag(o: { content: string }): Promise<unknown>;
  evaluate<A, R>(fn: (a: A) => R, a: A): Promise<Awaited<R>>;
  setViewportSize(s: { width: number; height: number }): Promise<void>;
  screenshot(options?: { type?: "png" | "jpeg"; clip?: { x: number; y: number; width: number; height: number } }): Promise<Uint8Array>;
}
interface Browser {
  newPage(): Promise<Page>;
  close(): Promise<void>;
}
let playwright: { chromium: { launch(o: { args: string[] }): Promise<Browser> } };
try {
  playwright = require("playwright");
} catch {
  try {
    playwright = require(`${globalRoot()}/playwright`);
  } catch {
    console.error("Pictures need a browser without a window. Run: bun run setup");
    process.exit(1);
  }
}
/** Opens an empty page with a canvas and #names, and runs `entry` in it. */
export async function openPage(entry: string): Promise<{ page: Page; close: () => Promise<void> }> {
  const built = await Bun.build({ entrypoints: [ROOT + entry], minify: true, format: "iife", target: "browser" }),
    browser = await playwright.chromium
      .launch({ args: ["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] })
      .catch((e: Error) => {
        console.error(`${e.message}\nThe browser for the pictures does not start. Run: bun run setup`);
        process.exit(1);
      }),
    page = await browser.newPage();
  page.on("pageerror", (e) => {
    console.error("page:", e.message);
    process.exitCode = 1;
  });
  await page.setContent(`<body style="margin:0;position:relative"><canvas style="display:block"></canvas><div id="names"></div></body>`);
  await page.addScriptTag({ content: await built.outputs[0]!.text() });
  return { page, close: () => browser.close() };
}
