// The values that a page says in the middle of a sentence or a drawing, and a check of all that a page names.
// `bun run docs` writes the values and runs the check. Nobody runs this file by itself.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { CLIPS } from "../src/clips.ts";
import { LONG } from "../src/free-form.ts";
import { STAFF_LEAN } from "../src/modes.ts";
import { FORM_CLIPS } from "../src/moves.ts";
import { FPS } from "../src/pose.ts";
import { SHAPES } from "../src/shapes.ts";
import { BONES, HOLD_NAMES, isFormBone } from "../src/skeleton.ts";
import { REGIONS, SIZES, SLOT_TYPES, roomOf } from "../src/slots.ts";
import { LIMITS } from "../src/limits.ts";
import { LOOKS } from "../src/validate.ts";
import { COMMANDS, SHEETS } from "./help.ts";
import { BODIES } from "../bodies/index.ts";
import { KINDS, ROOT, names } from "./lib.ts";
import { CORE } from "./touched.ts";

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  word = (n: number) => WORDS[n] ?? String(n),
  many = (n: number) => n.toLocaleString("en"),
  robot = BONES.filter((b) => !isFormBone(b.name)).length,
  shapes = Object.keys(SHAPES).length - 1, // without "free"
  regions = Object.keys(REGIONS).length,
  [lo, hi] = LIMITS.headShare.map((x) => Math.round(x * 100)) as [number, number],
  long = (size: "S" | "M" | "L") => roomOf("hand", size)[1][2] - roomOf("hand", size)[0][2],
  gun = roomOf("hand", "M")[1][2],
  blade = roomOf("hand", "L")[1][2],
  staff = roomOf("hand", "L", "staff")[1][2];

/** [page, its words with {} where a value stands, the values]. The words must be in the page exactly once. */
export const PINS: [file: string, text: string, ...values: (string | number)[]][] = [
  ["README.md", "Armour in {} pieces.", word(regions)],
  ["README.md", "in {} sizes.", word(SIZES.length)],
  ["CONTRIBUTING.md", "the {} core designs", CORE.length],
  ["docs/intro.md", "{} bones, all moves,", robot],
  ["docs/getting-started/concepts.md", "the **same {} bones**", robot],
  ["docs/getting-started/concepts.md", "{} bones + the moves", robot],
  ["docs/getting-started/concepts.md", "into **{} regions**", word(regions)],
  ["docs/getting-started/concepts.md", "armour in {} regions", regions],
  ["docs/getting-started/concepts.md", "| {}  |          |    {}     |          |        {}         |   u long", long("S"), long("M"), long("L")],
  ["docs/getting-started/quickstart.md", "A gun may go to z = {};", gun],
  ["docs/how-it-works/architecture.md", "{} bones. Never changes", robot],
  ["docs/how-it-works/architecture.md", "angles for {} bones", robot],
  ["docs/how-it-works/loop.md", "A skeleton of {} bones", robot],
  ["docs/how-it-works/loop.md", "| {} ready shapes", shapes],
  ["docs/how-it-works/loop.md", "form the {} cannot say", word(shapes)],
  ["docs/how-it-works/loop.md", "looks for clashes {} times a second", LOOKS],
  ["docs/how-it-works/loop.md", "may rub up to {}u", LIMITS.clip],
  ["docs/guides/make-a-mech.md", "There are {} shapes:", word(shapes)],
  ["docs/guides/make-a-mech.md", "Use the {} for most parts", word(shapes)],
  ["docs/guides/make-a-mech.md", "The head is {} to {}% of the height", lo, hi],
  ["docs/guides/make-a-weapon.md", "A **gun** goes up to z = {}.", gun],
  ["docs/guides/make-a-weapon.md", "A **blade** goes up to z = {}.", blade],
  ["docs/guides/make-a-weapon.md", "A **staff** goes up to z = {} (size L)", staff],
  ["docs/guides/make-a-creature.md", "1 to {} solids", LIMITS.mould],
  ["docs/guides/make-a-creature.md", "Each side must be {}% right", LIMITS.fit],
  ["docs/guides/make-a-creature.md", "shows less than {}% of itself", Math.round(LIMITS.packed * 100)],
  ["docs/guides/make-a-creature.md", "stands more than {}u out of the outline", LIMITS.tip],
  ["docs/guides/make-a-creature.md", "0 to {}: when it starts. Each joint takes {} of the fold", 1 - LONG, LONG],
  ["docs/guides/moves.md", "One letter is one frame, 1/{} of a second", FPS],
  ["docs/guides/use-in-a-game.md", "|-- {} bones ", BONES.length],
  ["docs/reference/genre.md", "The checker's {}-{}% head share", lo, hi],
  ["docs/reference/blueprint.md", "{} triangles or fewer", LIMITS.mesh],
  ["docs/reference/blueprint.md", "{} triangles with the frame and the gear ({} with a loadout)", many(LIMITS.triangles), many(LIMITS.refit)],
  ["docs/reference/blueprint.md", "At most {} solids.", LIMITS.solids],
  ["docs/reference/blueprint.md", "Armour stays within {}u of the middle", LIMITS.reach],
  ["docs/reference/blueprint.md", "solids that cut more than {}u into", LIMITS.clip],
  ["docs/reference/blueprint.md", "the same {} joints: {} of the robot, and {} that carry", BONES.length, robot, BONES.length - robot],
  ["docs/reference/blueprint.md", "A **gun** ends at z = {} in every size", gun],
  ["docs/reference/blueprint.md", "It leans {}° away from the face", STAFF_LEAN],
  ["docs/reference/blueprint.md", "(z = {} in size L)", staff],
];

const VALUE = "([\\w.,]*\\w)",
  plain = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The page with the values of today, and what was old in it. A page that lost the words of a pin is a fault. */
export function pinned(file: string, page: string, [, text, ...values]: (typeof PINS)[number], old: string[], faults: string[]) {
  const at = new RegExp(text.split("{}").map(plain).join(VALUE), "g"),
    found = [...page.matchAll(at)],
    now = text.split("{}").reduce((a, b, i) => a + values[i - 1] + b);
  if (found.length !== 1) {
    faults.push(
      `${file}: the words "${text}" must be there once, and are there ${found.length} times. Write them back, or change the pin in tools/facts.ts.`,
    );
    return page;
  }
  const [was] = found[0]!;
  if (was === now) return page;
  old.push(`${file} says "${was.trim()}", the code says "${now.trim()}".`);
  // In a drawing the line keeps its width: the spaces after the value give way.
  const grow = now.length - was.length,
    rest = page.slice(found[0]!.index + was.length),
    gap = grow > 0 ? new RegExp(`^([^\\n]*?) {${grow}}(?= {2})`) : /^([^\n]*?)(?= {3})/;
  const fenced = (page.slice(0, found[0]!.index).match(/^\s*```/gm)?.length ?? 0) % 2 === 1;
  return page.slice(0, found[0]!.index) + now + (fenced && grow ? rest.replace(gap, `$1${" ".repeat(Math.max(0, -grow))}`) : rest);
}

// ---- The check. It writes nothing: a name that is in a page must be in the project.
const read = (file: string) => readFileSync(ROOT + file, "utf8"),
  under = (dir: string, end: RegExp): string[] =>
    readdirSync(ROOT + dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? (/^(node_modules|\..*)$/.test(e.name) ? [] : under(`${dir}/${e.name}`, end)) : end.test(e.name) ? [`${dir}/${e.name}`] : [],
    );
const PAGES = ["README.md", "CONTRIBUTING.md", "skills/chibi-mecha/SKILL.md", "website/README.md", ...under("docs", /\.md$/)];
/** Names that the pages make up for an example. */
const EXAMPLES = [
  "teapot",
  "pea-shooter",
  "frost-lance",
  "beach-party",
  "tentacle-wing",
  "wing.glb",
  "robot.glb",
  "file.jsonl",
  "agent.jsonl",
  "bell",
  "ink",
  "effects/frost.ts",
  "kestrel-parts.fx.json",
  "kestrel-parts.fxpack",
];
/** Names of other people's code: Direct3D, Vulkan, Metal, Unity. The pages for engines say which of theirs is which of ours. */
const THEIRS = [
  "one-minus-src-alpha", "RGBA32UI", "libFx.a", "lm", "random_get", "cbuffer", "ByteAddressBuffer", "RWByteAddressBuffer", "device", "InterlockedAdd",
  "atomicAdd", "atomic_fetch_add", "ExecuteIndirect", "drawIndirect", "drawPrimitives", "indirectBuffer", "vkCmdDrawIndirect", "x9E3779B9", "f32", "i32",
  "RenderPassEvent",
]; // prettier-ignore
const heading = (h: string) => h.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/ /g, "-"), // prettier-ignore
  /** A page as lines: [number, line, the kind of block it is in ("" outside), is it written by `bun run docs`]. */
  lines = (page: string) => {
    let block = "",
      made = false;
    return page.split("\n").map((line, i): [number, string, string, boolean] => {
      const fence = /^\s*```+(\w*)/.exec(line);
      if (fence) block = block ? "" : fence[1] || "none";
      if (/<!-- \/\w+ -->/.test(line)) made = false;
      else if (/<!-- .*bun run docs.*-->/.test(line)) made = true;
      return [i + 1, line, fence ? "fence" : block, made];
    });
  };

/** Every fault in what the pages name: words in `code`, commands, paths, links, and the TypeScript examples. */
export function lint(text: (file: string) => string = read): string[] {
  const faults: string[] = [],
    scripts = Object.keys(JSON.parse(read("package.json")).scripts),
    films = Object.keys(JSON.parse(read("docs/films.json"))),
    code = ["src", "tools", "bodies", ...KINDS, "effects", "fx", "parts", "viewer", "templates", ".github"].flatMap((d) => under(d, /\.(ts|html|yml|wgsl|glsl|swift|h)$/)).map(read).join("\n") + read("package.json"), // prettier-ignore
    moves = [
      ...Object.keys(CLIPS),
      ...Object.values(FORM_CLIPS).flatMap(Object.keys),
      "to-ship",
      "from-ship",
      "to-tank",
      "from-tank",
      ...Object.values(BODIES).flatMap((b) => Object.keys(b.moves)),
    ],
    designs = [...KINDS.flatMap((k) => names(k)), ...names("effects"), ...EXAMPLES],
    known = (w: string, from = "") =>
      EXAMPLES.includes(w) ||
      THEIRS.includes(w) ||
      existsSync(ROOT + w) ||
      existsSync(`${ROOT}fx/${w}`) ||
      existsSync(resolve(dirname(ROOT + from), w)) ||
      new RegExp(`(^|[^\\w-])${plain(w)}($|[^\\w-])`).test(code) ||
      /^(THREE|out|dist|-lod\d)\b/.test(w),
    /** `bun run shot kestrel turn`: the command is there, and so is what it is given. */
    command = (at: string, line: string) => {
      const [, script, rest = ""] = /^bun (?:run )?([\w-]+)(.*)$/.exec(line.trim()) ?? [];
      if (!script || ["install", "fmt", "check", "test", "run"].includes(script)) return;
      if (!scripts.includes(script)) return void faults.push(`${at}: there is no command "bun run ${script}". bun run help lists them.`);
      const all = rest
          .replace(/--(form|most) \S+/g, "")
          .split(/\s+/)
          .filter((a) => a && !/^[&|-]/.test(a)),
        args = all.filter((a) => !/^[<[]/.test(a));
      for (const a of script === "shot" ? args : [])
        if (!designs.includes(a) && !SHEETS.some(([s]) => s.split(":")[0] === a.split(":")[0]) && !/^((on|at|to|without):|wall$)/.test(a))
          faults.push(`${at}: "${a}" is no design and no sheet of bun run shot.`);
      for (const a of a_move(args)) if (!moves.includes(a)) faults.push(`${at}: there is no move "${a}".`);
      if (["inspect", "export"].includes(script)) for (const a of args) if (!designs.includes(a)) faults.push(`${at}: there is no design "${a}".`);
      if (script === "new" && all[0] === "module" && /^\w/.test(all[2] ?? "<") && !(all[2]! in SLOT_TYPES) && !HOLD_NAMES.some((h) => h === all[2]))
        faults.push(`${at}: "${all[2]}" is no slot. The slots: ${Object.keys(SLOT_TYPES).join(", ")}.`);
    },
    a_move = (args: string[]) => args.filter((a) => /^strip:\w/.test(a)).map((a) => a.slice(6)),
    examples: string[] = [];
  for (const [c] of Object.values(COMMANDS).flatMap((g) => g.list)) command("tools/help.ts", c);
  for (const file of PAGES) {
    const page = lines(text(file)),
      heads = (f: string) => lines(text(f)).filter(([, l, block]) => !block && /^#+ /.test(l)).map(([, l]) => heading(l.replace(/^#+ /, ""))); // prettier-ignore
    for (let k = 0; k < page.length; k++) {
      const [n, line, block, made] = page[k]!,
        at = `${file}:${n}`;
      if (made || block === "fence") continue;
      if (block === "bash") command(at, line);
      if (block === "ts" && page[k - 1]![2] === "fence") {
        let end = k;
        while (page[end]![2] === "ts") end++;
        examples.push(example(at, page.slice(k, end).map(([, l]) => l).join("\n"))); // prettier-ignore
      }
      if (block) continue;
      for (const [, span] of line.replace(/\[[^\]]*\]\(https?:[^)]*\)/g, "").matchAll(/`([^`]+)`/g)) {
        if (/^bun /.test(span!)) command(at, span!);
        for (const w of span!.replace(/<[^>]*>|\.L\/R/g, " ").match(/[A-Za-z][\w./-]*\w/g) ?? [])
          if (!known(w, file) && !w.split(/[./]/).every((x) => known(x)))
            faults.push(`${at}: \`${w}\` is not in the code. Was it renamed? Write the new name, or add it to EXAMPLES in tools/facts.ts.`);
      }
      for (const [film] of line.matchAll(/[\w-]+\.(?:mp4|gif)\b/g))
        if (!films.includes(film)) faults.push(`${at}: there is no film "${film}" in docs/films.json. Is it new? bun run films put`);
      for (const m of line.matchAll(/\]\(([^)\s]+)\)/g)) {
        const [path, anchor] = m[1]!.split("#"),
          to = path ? resolve(dirname(ROOT + file), path).slice(ROOT.length) : file;
        if (/^\w+:/.test(m[1]!)) continue;
        if (!existsSync(ROOT + to)) faults.push(`${at}: the link to ${m[1]} goes nowhere.`);
        else if (anchor && to.endsWith(".md") && !heads(to).includes(anchor)) faults.push(`${at}: ${to} has no heading "#${anchor}".`);
      }
    }
  }
  // The examples, as the type checker sees them. A wrong bone, slot, key or colour in a page is found like one in a design.
  const dir = `${ROOT}out/docs-examples/`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  examples.filter(Boolean).forEach((e, i) => writeFileSync(`${dir}${i}.ts`, e));
  const check = Bun.spawnSync(["bun", "check", "--no-pretty", "--noUnusedLocals", "false", dir], { cwd: ROOT }),
    said = check.stdout.toString() + check.stderr.toString();
  for (const [, i, what] of said.matchAll(/docs-examples\/(\d+)\.ts\(\d+,\d+\): error \w+: (.*)/g)) {
    const [, at] = /^\/\/ (\S+)/.exec(examples.filter(Boolean)[+i!]!)!;
    faults.push(`${at}: the example does not pass bun check: ${what}`);
  }
  return faults;
}

const HEAD = `import { type Creature, defineCreature } from "../../src/body.ts";
import { BEAST } from "../../bodies/beast.ts";
import { BoxGeometry, SphereGeometry } from "three";
import { aim, cut, defineEffect, defineLoadout, defineMech, defineModule, each, free, glb, inlay, put, range, skin, symmetric } from "../../src/forge.ts";
import type { Mech, Module } from "../../src/types.ts";
export const all = [BoxGeometry, SphereGeometry, aim, cut, defineEffect, defineLoadout, defineMech, defineModule, each, free, glb, inlay, put, range, skin, symmetric];
const palette = { main: "#111111", second: "#222222", accent: "#333333", teal: "#1c7c86", cream: "#efe7d6", gold: "#d4af37", trim: "#444444", body: "#555555", dark: "#000000" };`;
/** What the game has already, in the examples of the page for engines. */
const ENGINE = `import { WasmPlayer, readNames } from "../../fx/wasm.ts";
import { Events, movesOf } from "../../fx/events.ts";
import { Show } from "../../fx/show.ts";
import { type Camera, PIPELINES, Queue, cook } from "../../fx/frame.ts";
import { QUALITY } from "../../fx/plan.ts";
import { CODE, FxRenderer } from "../../fx/webgpu.ts";
import { GlRenderer } from "../../fx/webgl.ts";
import { onProcessor } from "../../fx/processor.ts";
import { poseOf } from "../../viewer/particles.ts";
import { Player } from "../../fx/core.ts";
import { extra } from "../../fx/extra/core.ts";
import { EXTRA_CODE, EXTRA_PIPELINES, withExtra } from "../../fx/extra/gpu.ts";
import type { AnimationAction, AnimationClip, Object3D } from "three";
declare const device: GPUDevice, encoder: GPUCommandEncoder, camera: Camera, player: Player, robot: Object3D, animations: AnimationClip[], action: AnimationAction, dt: number;
declare const opaquePass: GPURenderPassEncoder, laterPass: GPURenderPassEncoder, depthView: GPUTextureView, canvas: HTMLCanvasElement;
declare const myToonShader: string, yourLights: { add(light: object): void };`;
/** What a game has before the lines of docs/guides/use-in-a-game.md. */
const GAME = `import type { Player, Pose } from "../../fx/core.ts";
import type { AnimationClip } from "three";
import { Events, movesOf } from "../../fx/events.ts";
import { Fight, type Foe, type Game } from "../../fx/fight.ts";
import type { Effect, Vec3 } from "../../fx/format.ts";
import { Show } from "../../fx/show.ts";
declare const effects: Effect[], player: Player, animations: AnimationClip[], enemies: Foe[], me: { pos: Vec3; yaw: number }, dt: number, time: number;
declare function node(name: string): Pose | undefined;
declare const hurt: Game<Foe>["hurt"], bullet: Game<Foe>["bullet"];`;
/** A piece of a design becomes a whole file: parts go into a mech or a module, keys into an object of that type. */
function example(at: string, text: string): string {
  if (/THREE\.|\.scene\b/.test(text)) return ""; // the game's side, not ours
  if (/new Queue\(/.test(text)) return `// ${at}\n${ENGINE}\nexport async function example() {\n${text}\n}\n`;
  if (/new Fight\(/.test(text)) return `// ${at}\n${GAME}\nexport function example() {\n${text}\n}\n`;
  const body = text.replace(/^import .*$/gm, ""),
    first = (body.match(/^const .*$/gm) ?? []).join("\n"),
    rest = body.replace(/^const .*$/gm, "");
  const whole = /export default define/.test(body)
    ? body.replace("export default", "export const example =")
    : /^\s*\{/.test(rest) && /shape:/.test(rest)
      ? `${first}\nexport const example = ${/bone:/.test(rest) ? "defineMech({" : 'defineModule({ fits: ["hand"], size: "M",'} name: "x", title: "x", concept: "x", palette, parts: [\n${rest}\n] });`
      : /^\s*\{/.test(rest)
        ? `export const example = (${rest.trim().replace(/[,;]$/, "")});`
        : `export const example: Partial<${/^\s*(\/\/ creatures\/.*\s*|forms:)/.test(rest) ? "Creature" : /bone:/.test(rest) ? "Mech" : "Mech & Module"}> = {\n${rest}\n};`;
  return `// ${at}\n${HEAD}\n${whole}\n`;
}
