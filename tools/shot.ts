// bun run shot <name> [sheet ...]     Pictures without a window, into out/<name>/.
//   turn (default)  front, left, back, hero       clay   the same without paint: judge the shapes
//   silhouette      black on white                head   the head from four sides
//   motion          every clip at its key moment  strip:<clip>  eight frames of one clip
//   sockets         where add-ons plug in         break  armour coming off piece by piece
//   without:<slot>  leaves a slot empty: `motion without:arm.L` shows a two-handed weapon in both hands
//   mode            a transforming mech: robot, half-way, and the other form from all sides
// A module name works too and gives its own turn sheet; on:<mech> paints it in that mech's colours.
import { createRequire } from "node:module";
import { validate, validateModule } from "../src/validate.ts";
import { stowShare } from "../src/modes.ts";
import type { Shot, Sheet } from "../viewer/studio.ts";
import { ROOT, find, library } from "./lib.ts";

const [name, ...rest] = process.argv.slice(2),
  on = rest.find((w) => w.startsWith("on:"))?.slice(3),
  without = rest.filter((w) => w.startsWith("without:")).map((w) => w.slice(8)),
  want = rest.filter((w) => !/^(on|without):/.test(w));
if (!name) {
  console.error("Usage: bun run shot <name> [turn|clay|silhouette|head|motion|sockets|break|mode|strip:<clip> ...] [on:<mech>] [without:<slot>]");
  process.exit(1);
}
const lib = await library(),
  f = await find(name),
  { errors } = f.kind === "module" ? validateModule(f.module) : validate(f.mech, { motion: false, loadout: f.loadout, library: lib });
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
if (f.kind !== "module" && without.length)
  f.loadout = { ...f.loadout, slots: { ...f.loadout.slots, ...Object.fromEntries(without.map((k) => [k, "none"])) } };
const id = f.kind === "module" ? `modules/${f.module.name}` : (f.loadout.name ?? f.mech.name);

const wearer = on ? lib.mechs[on] : undefined;
if (on && !wearer) {
  console.error(`on:${on}: there is no such mech.`);
  process.exit(1);
}

const require = createRequire(import.meta.url),
  globalRoot = () => Bun.spawnSync(["npm", "root", "-g"]).stdout.toString().trim();
interface Page {
  on(e: "pageerror", fn: (e: Error) => void): void;
  setContent(h: string): Promise<void>;
  addScriptTag(o: { content: string }): Promise<unknown>;
  evaluate<A, R>(fn: (a: A) => R, a: A): Promise<Awaited<R>>;
  setViewportSize(s: { width: number; height: number }): Promise<void>;
  screenshot(): Promise<Uint8Array>;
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
    console.error("Pictures need Playwright: bun add -d playwright && bunx playwright install chromium");
    process.exit(1);
  }
}
const built = await Bun.build({ entrypoints: [`${ROOT}viewer/studio.ts`], minify: true, format: "iife", target: "browser" }),
  js = await built.outputs[0]!.text();
/** The change step by step, labelled on the clock that `when` and the checker use. */
function changeSteps({ time, stowed }: { time: number; stowed?: number }): [number, string][] {
  const start = stowed ?? time * stowShare(false);
  return [
    ...(stowed ? [0.4, 0.95] : [0.95]).map((k): [number, string] => [start * k, stowed ? "stow" : "crouch"]),
    ...(stowed ? [0.15, 0.3, 0.45, 0.6, 0.8] : [0.1, 0.2, 0.35, 0.5, 0.65, 0.8]).map((f): [number, string] => [
      start + (time - start) * f,
      `fold ${f.toFixed(2)}`,
    ]),
  ];
}
const browser = await playwright.chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader-webgl", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => {
    console.error("page:", e.message);
    process.exitCode = 1;
  });
  await page.setContent(`<body style="margin:0;position:relative"><canvas style="display:block"></canvas><div id="names"></div></body>`);
  await page.addScriptTag({ content: js });
  const clips = f.mech
      ? await page.evaluate(([b]) => window.clipsFor(b), [{ mech: f.mech, loadout: f.loadout, library: lib }] as Parameters<typeof window.clipsFor>)
      : ({} as ReturnType<typeof window.clipsFor>),
    modes = Object.keys(f.mech?.modes ?? {});
  const four = (pose: Shot["pose"], focus?: Shot["focus"]): Shot[] =>
    (["front", "left", "back", "hero"] as const).map((view) => ({ view, pose, focus, label: view }));
  const key: Record<string, number> = { walk: 0.05, run: 0.05, jump: 0.6, hit: 0.08, shutdown: 1.6, victory: 1.1 };
  const sheets: Record<string, [Shot[], Sheet]> =
    f.kind === "module"
      ? { turn: [four("rest"), { cols: 4, cell: 420 }], clay: [four("rest"), { cols: 4, cell: 420, look: "clay" }] }
      : {
          turn: [four("ready"), { cols: 4, cell: 520 }],
          clay: [four("ready"), { cols: 4, cell: 520, look: "clay" }],
          silhouette: [four("ready"), { cols: 4, cell: 360, look: "silhouette" }],
          head: [four("rest", "head"), { cols: 4, cell: 520 }],
          motion: [
            Object.keys(clips)
              .filter((c) => !clips[c]!.mode)
              .map((clip): Shot => ({ view: "hero", pose: { clip, time: clips[clip]!.hit ?? key[clip] ?? 0 }, label: clip })),
            { cols: 4, cell: 420 },
          ],
          sockets: [
            (["front", "left", "back"] as const).map((view): Shot => ({ view, pose: "rest", label: view, sockets: true })),
            { cols: 3, cell: 640 },
          ],
          break: [
            [
              [],
              ["head"],
              ["head", "pauldron.L", "sleeve.L", "arm.L"],
              [
                "head",
                "chest",
                "pauldron.L",
                "pauldron.R",
                "sleeve.L",
                "sleeve.R",
                "waist",
                "leg.L",
                "leg.R",
                "pack",
                "hand.R",
                "hand.L",
                "arm.L",
                "arm.R",
              ],
            ].map((broken): Shot => ({
              view: "hero",
              pose: "ready",
              broken,
              label: broken.length > 5 ? "all of it" : broken.length ? `without ${broken.join(", ")}` : "whole",
            })),
            { cols: 4, cell: 460 },
          ],
          ...(modes.length && {
            mode: [
              modes.flatMap((m) =>
                (
                  [
                    ["hero", "ready", "robot"],
                    ...changeSteps(clips[`to-${m}`]!).map(([time, label]) => ["hero", { clip: `to-${m}`, time }, label]),
                    ["front", { clip: m, time: 0 }, `${m} from ahead`],
                    ["left", { clip: m, time: 0 }, `${m} from its left`],
                    ["top", { clip: m, time: 0 }, `${m} from above`],
                    ["back", { clip: m, time: 0 }, `${m} from behind`],
                  ] as [Shot["view"], Shot["pose"], string][]
                ).map(([view, pose, label]) => ({ view, pose, label })),
              ),
              { cols: 4, cell: 460 },
            ],
          }),
        };
  for (const w of want.length ? want : ["turn"]) {
    const clip = w.startsWith("strip:") ? w.slice(6) : "",
      c = clips[clip];
    const sheet = c ? null : sheets[w];
    if (!c && !sheet) {
      console.error(
        `No sheet "${w}" for ${name}. Use ${Object.keys(sheets).join(", ")}${f.mech ? `, or strip:<${Object.keys(clips).join("|")}>` : ""}.`,
      );
      process.exitCode = 1;
      continue;
    }
    const [shots, opt]: [Shot[], Sheet] = sheet ?? [
      [...Array(8).keys()].map((i) => {
        const time = (c!.time * i) / (c!.loop ? 8 : 7);
        return { view: "hero", pose: { clip, time }, label: `${time.toFixed(2)}s` };
      }),
      { cols: 4, cell: 420 },
    ];
    const { W, H } = await page.evaluate(([b, s, o]) => window.sheet(b, s, o), [
      f.kind === "module" ? { module: f.module, mech: wearer, library: lib } : { mech: f.mech, loadout: f.loadout, library: lib },
      shots,
      opt,
    ] as Parameters<typeof window.sheet>);
    await page.setViewportSize({ width: W, height: H });
    const variant = [on && `on-${on}`, ...without.map((k) => `without-${k}`)].filter(Boolean).map((v) => `.${v}`), // so it does not replace the plain sheet
      file = `${ROOT}out/${id}/${w.replace(":", "-")}${variant.join("")}.png`;
    await Bun.write(file, await page.screenshot());
    console.log(file);
  }
} finally {
  await browser.close();
}
