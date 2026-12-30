import { assemble, blowOf, library, KNOB } from "./sim.ts";
const lib = await library();
for (const [n, m, w] of [
  ["caboose", "chop", 0.3],
  ["caboose", "chop", 1],
  ["caboose", "chop", 3],
  ["lantern", "chop", 1],
  ["sastruga", "chop", 1],
  ["lantern", "slash", 1],
  ["caboose", "slash", 1],
  ["sastruga", "thrust", 1],
] as any) {
  const a = assemble(lib.mechs[n], {}, lib);
  const t = performance.now();
  const b = blowOf(a, m, w);
  let bad = 0;
  for (const s of b.frames) for (const q of Object.values(s.q) as any[]) if (!Number.isFinite(q.x)) bad++;
  console.log(
    n,
    m,
    "x" + w,
    "time",
    b.time.toFixed(2),
    "hit",
    b.hit.toFixed(2),
    "fall",
    b.fall.toFixed(2),
    "load",
    b.load.toFixed(2),
    "frames",
    b.frames.length,
    bad ? "NaN " + bad : "",
    (performance.now() - t).toFixed(0) + "ms",
  );
}
