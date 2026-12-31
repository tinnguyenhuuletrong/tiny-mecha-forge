// bun run advice [seed] [cases] [from]   Is the advice true? Breaks good robots, does what `inspect` says, and counts.
// Each case: one part of a clean mech is moved or made bigger (the seed decides which). If a line says
// "tried, and it clears", the change it names is made, and the robot is judged again. Same seed, same cases.
import type { Mech, Module, Vec3 } from "../src/types.ts";
import { validate } from "../src/validate.ts";
import { library } from "./lib.ts";

/** Small robots: a case takes a few seconds. */
const MECHS = ["kestrel", "carillon", "tamamushi", "rampart", "fathom", "sekhem", "testudo", "caboose", "dynast", "barcarole", "cadenza"];
const [seed = 1, cases = 40, from = 0] = process.argv.slice(2).map(Number),
  /** `bun run advice 1 only 7,18,22` runs these cases again, after a change to the checker. With `show`: only what the checker says. */
  only = ["only", "show"].includes(process.argv[3]!) ? process.argv[4]!.split(",").map(Number) : Array.from({ length: cases }, (_, i) => from + i);

const random = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
// biome-ignore lint: a design is plain data, and this script changes any key of it
type Any = any;
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const add = (p: Vec3 | undefined, v: number[]) => [0, 1, 2].map((i) => +((p?.[i] ?? 0) + v[i]!).toFixed(2));

/** One fault, made by a seed: a part of a mech moved 3 to 8u, or made 1.3 to 1.6 times as big. */
export function spoil(mechs: Record<string, Mech>, seed: number, n: number): { mech: Mech; what: string } {
  const r = random(seed * 1000 + n),
    mech = copy(mechs[MECHS[Math.floor(r() * MECHS.length)]!]!) as Any,
    part = mech.parts[Math.floor(r() * mech.parts.length)],
    grow = r() < 0.3 && ["box", "ball"].includes(part.shape);
  if (grow) {
    const k = +(1.3 + r() * 0.3).toFixed(2);
    part.size = part.size.map((v: number) => +(v * k).toFixed(2));
    return { mech, what: `${mech.name}: "${part.name}" on ${part.bone} is ${k} times as big` };
  }
  const v = [0, 0, 0];
  v[Math.floor(r() * 3)] = (r() < 0.5 ? -1 : 1) * Math.round(3 + r() * 5);
  part.pos = add(part.pos, v);
  return { mech, what: `${mech.name}: "${part.name}" on ${part.bone} moved by [${v.join(", ")}]` };
}

/** Does what a line says, on a copy. Null: the line asks for nothing this script can do. */
export function follow(mech: Mech, modules: Record<string, Module>, line: string): { mech: Mech; modules: Record<string, Module> } | null {
  const m = copy(mech) as Any,
    mods = Object.create(modules) as Record<string, Any>,
    list = (s: string) => s.split(",").map(Number);
  let did = false;
  const move = /Add \[([^\]]+)\] to the "pos" of ((?:"[^"]+"(?: and )?)+)(?: in modules\/([\w-]+)\.ts)?/.exec(line);
  if (move) {
    const names = [...move[2]!.matchAll(/"([^"]+)"/g)].map((x) => x[1]!),
      parts = move[3] ? (mods[move[3]] = copy(modules[move[3]]!)).parts : m.parts;
    for (const p of parts)
      if (names.includes(p.name)) {
        p.pos = add(p.pos, list(move[1]!));
        did = true;
      }
  }
  const mount = /Set mounts: \{ "?([\w.-]+)"?: \{ pos: \[([^\]]+)\](?:, rot: \[([^\]]+)\])? \} \}/.exec(line);
  if (!move && mount) {
    m.mounts = { ...m.mounts, [mount[1]!]: { ...m.mounts?.[mount[1]!], pos: list(mount[2]!), ...(mount[3] && { rot: list(mount[3]) }) } };
    did = true;
  }
  const loose = /set loose: \{ (\w+): ([\d.]+) \}/i.exec(line);
  if (!move && !mount && loose) {
    m.loose = { ...m.loose, [loose[1]!]: +loose[2]! };
    did = true;
  }
  return did ? { mech: m, modules: mods } : null;
}

/** What a line is about, without the numbers that change from run to run. */
export const about = (w: string) => {
  const pair = /"([^"]+)" cuts [\d.]+u into (?:the frame's )?"([^"]+)"/.exec(w);
  return pair
    ? `cut ${pair[1]!.replace(/[#'].*/, "")}|${pair[2]!.replace(/[#'].*/, "")}`
    : w
        .replace(/\. .*/, "")
        .replace(/-?\d+(\.\d+)?/g, "n")
        .slice(0, 80);
};
if (import.meta.main) {
  const lib = await library();
  const judge = (mech: Mech, modules = lib.modules) => {
    const { errors, warnings } = validate(mech, { library: { mechs: lib.mechs, modules } });
    return [...errors.map((e) => `ERROR ${e}`), ...warnings];
  };

  const tally: Record<string, number> = {};
  const count = (k: string) => (tally[k] = (tally[k] ?? 0) + 1);
  for (const n of only) {
    const { mech, what } = spoil(lib.mechs, seed, n),
      before = judge(mech),
      tried = before.filter((w) => /tried, and it/.test(w));
    if (process.argv[3] === "show") {
      console.log(`${n} ${what}\n${before.map((l) => `  ${l}`).join("\n")}`);
      continue;
    }
    if (!before.length) {
      count("the fault got no line");
      console.log(`${n} QUIET  ${what}`);
      continue;
    }
    if (!tried.length) {
      count("lines, but none with tried advice");
      console.log(`${n} OTHER  ${what}\n       ${before[0]!.slice(0, 150)}`);
      continue;
    }
    const had = new Set(before.map(about));
    // First what is promised: the first line, alone. Then what an agent in a hurry does: every line at once.
    for (const [mode, lines] of [
      ["first", tried.slice(0, 1)],
      ["all", tried],
    ] as const) {
      if (mode === "all" && tried.length < 2) continue;
      let now: ReturnType<typeof follow> = { mech, modules: lib.modules },
        done = 0;
      for (const l of lines) {
        const next = follow(now!.mech, now!.modules, l);
        if (next) {
          now = next;
          done++;
        }
      }
      if (!done) {
        count(`${mode}: advice this script cannot follow`);
        continue;
      }
      const after = judge(now!.mech, now!.modules),
        left = lines.filter((l) => after.some((w) => about(w) === about(l))),
        // "N more may need another change after it": those were not printed, and they are no surprise.
        waiting = Math.max(0, ...lines.map((l) => +(/Do it first: (\d+) more/.exec(l)?.[1] ?? 0))),
        fresh = after
          .filter((w) => !had.has(about(w)))
          .filter((w, _, all) => !about(w).startsWith("cut ") || all.filter((x) => about(x).startsWith("cut ")).length > waiting);
      const verdict = left.length ? "still there" : fresh.length ? "gone, but a new fault" : "gone, nothing new";
      count(`${mode}: ${verdict}`);
      console.log(
        `${n} ${mode.padEnd(5)} ${verdict.toUpperCase()}  ${what}  (${lines.length} of ${before.length} lines followed, ${after.length} left)`,
      );
      if (verdict !== "gone, nothing new") {
        for (const l of lines.slice(0, 3)) console.log(`       said: ${l.slice(0, 230)}`);
        for (const l of [...left, ...fresh].slice(0, 3)) console.log(`       then: ${l.slice(0, 230)}`);
      }
    }
  }
  console.log(`\nseed ${seed}, cases ${only[0]} to ${only.at(-1)}`);
  for (const [k, v] of Object.entries(tally).sort()) console.log(`${String(v).padStart(4)}  ${k}`);
}
