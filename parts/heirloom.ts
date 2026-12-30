import { CatmullRomCurve3, Vector3 } from "three";
import { lerp, range, skin } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

// One giant eagle's claw, drawn from the side: `line` runs [z, y] from root to tip, `high` and `wide` are its
// thickness on the way. All parts of the giant's set (great-claw, wishbone, elder-beak) are cut from this shape.
export type Claw = { line: readonly Vec2[]; high: readonly number[]; wide: readonly number[] };

// Across a claw: a ridge along the back at +1, a corner on each side, a sharp belly at -1. The outside of the bend is the back.
const BACK: Vec2[] = [
  [0, 1],
  [0.62, 0.74],
  [1, 0.1],
  [0.62, -0.55],
  [0, -1],
];
const across = (v: number): number => {
  const i = Math.max(
      1,
      BACK.findIndex((p) => p[1] <= v),
    ),
    [a, b] = [BACK[i - 1]!, BACK[i]!];
  return lerp(a[0], b[0], (a[1] - v) / (a[1] - b[1]));
};
const at = (list: readonly number[], t: number): number => {
  const f = Math.min(Math.max(t, 0), 1) * (list.length - 1),
    i = Math.min(Math.floor(f), list.length - 2);
  return lerp(list[i]!, list[i + 1]!, f - i);
};

/** A stretch of the claw from t = `from` to `to`. `grow` makes it a sleeve round the claw, `low` and `high` keep only a strip from belly (-1) to back (1). */
export function talon(claw: Claw, from = 0, to = 1, { grow = 0, low = -1, high = 1, n = 16 } = {}) {
  const curve = new CatmullRomCurve3(claw.line.map(([z, y]) => new Vector3(0, y, z)));
  const strip = [
    ...BACK,
    ...BACK.slice(1, -1)
      .toReversed()
      .map(([u, v]): Vec2 => [-u, v]),
  ];
  return skin(
    range(n, (_, s): Vec3[] => {
      const t = lerp(from, to, s),
        p = curve.getPoint(t),
        d = curve.getTangent(t),
        h = at(claw.high, t) / 2 + grow,
        w = at(claw.wide, t) / 2 + grow;
      return strip.map(([u, v]): Vec3 => {
        const cut = Math.min(Math.max(v, low), high),
          k = cut * h;
        return [Math.sign(u) * across(cut) * w, p.y + d.z * k, p.z - d.y * k];
      });
    }),
  );
}
