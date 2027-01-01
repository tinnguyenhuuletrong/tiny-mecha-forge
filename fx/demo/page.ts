// A browser without a window that has WebGPU, with demo/exam.ts in it. For the test and the pictures.
import { createRequire } from "node:module";
import type { Effect } from "../format.ts";

const require = createRequire(import.meta.url),
  playwright = () => {
    try {
      return require("playwright");
    } catch {
      return require(`${Bun.spawnSync(["npm", "root", "-g"]).stdout.toString().trim()}/playwright`);
    }
  };
/** The last three: without them a canvas takes the whole graphics process down on a computer with no graphics chip. */
export const FLAGS =
  "--enable-unsafe-webgpu --enable-unsafe-swiftshader --use-webgpu-adapter=swiftshader --enable-features=Vulkan --use-vulkan=swiftshader --use-angle=swiftshader".split(
    " ",
  );
export interface Page {
  evaluate<A, R>(fn: (a: A) => R, a?: A): Promise<Awaited<R>>;
  screenshot(o?: { path: string }): Promise<Uint8Array>;
}
const launch = async () => await playwright().chromium.launch({ args: FLAGS });
/** Null: there is no browser on this computer. Anything else that goes wrong is an error. */
export async function openPage(
  effects: Effect[],
  width = 256,
  height = 256,
): Promise<{ page: Page; errors: string[]; close: () => Promise<void> } | null> {
  const built = await Bun.build({
      entrypoints: [`${import.meta.dir}/exam.ts`],
      format: "iife",
      target: "browser",
      loader: { ".wgsl": "text", ".glsl": "text" },
    }),
    browser = await launch().catch(() => null);
  if (!browser) return null;
  const page = await browser.newPage({ viewport: { width, height } }),
    errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  page.on("console", (m: { type(): string; text(): string }) => m.type() === "error" && errors.push(m.text()));
  // WebGPU wants a secure page, and localhost is one. Nothing listens there: the answer comes from here.
  await page.route("http://localhost/**", (r: { fulfill(o: object): void }) =>
    r.fulfill({ contentType: "text/html", body: `<body style="margin:0"><canvas width=${width} height=${height}></canvas>` }),
  );
  await page.goto("http://localhost/");
  await page.addScriptTag({ content: `window.EFFECTS = ${JSON.stringify(effects)}` });
  await page.addScriptTag({ content: await built.outputs[0]!.text() });
  return { page, errors, close: () => browser.close() };
}
