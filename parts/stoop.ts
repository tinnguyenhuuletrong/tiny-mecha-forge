import { hull, lerp, range, skin } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

// The family look of the Stoop set. A module draws in the y-z plane (x is the middle line), so points are [y, z].

/** One slice of a hawk's head: where it is, how wide and high, and where it heads (0 = +z, -90 = down). */
export type Slice = { y: number; z: number; w: number; h: number; a?: number };

// Half a slice, from the ridge on top to the keel below. Few points on purpose: Kestrel is faceted too.
const HALF: Vec2[] = [
  [0, 0.5],
  [0.3, 0.4],
  [0.5, 0.08],
  [0.42, -0.32],
  [0.18, -0.5],
];

/** The hood, the cere and the hooked beak: one skin over slices. */
export const hawk = (slices: readonly Slice[]) =>
  skin(
    slices.map(({ y, z, w, h, a = 0 }): Vec3[] => {
      const [s, c] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
      return [
        ...HALF,
        ...HALF.slice(1)
          .toReversed()
          .map(([u, v]): Vec2 => [-u, v]),
      ].map(([u, v]): Vec3 => [u * w, y + v * h * c, z - v * h * s]);
    }),
  );

const bezier = (p: readonly Vec2[], t: number): Vec2 => {
  const at = (k: 0 | 1) => (1 - t) ** 3 * p[0]![k] + 3 * (1 - t) ** 2 * t * p[1]![k] + 3 * (1 - t) * t * t * p[2]![k] + t ** 3 * p[3]![k];
  return [at(0), at(1)];
};

/** A talon: a blade between two curves (four control points each). `from`-`to` picks a strip of its width: 0 is the back, 1 the edge.
 * The two curves must not end in the same point: a skin that closes to a line is not turned the right way out. */
export const talon = (back: readonly Vec2[], edge: readonly Vec2[], thick: number, from = 0, to = 1, extra = 0) =>
  skin(
    range(15, (_, t): Vec3[] => {
      const [b, e] = [bezier(back, t), bezier(edge, t)];
      const half = (f: number) => (thick / 2) * (1 - 0.8 * t) * (f < 0.3 ? lerp(0.5, 1, f / 0.3) : lerp(1, 0.08, (f - 0.3) / 0.7)) + extra;
      const f = from < 0.3 && to > 0.3 ? [from, 0.3, to] : [from, (from + to) / 2, to];
      const side = (s: number) => f.map((k): Vec3 => [s * half(k), lerp(b[0], e[0], k), lerp(b[1], e[1], k)]);
      return [...side(1), ...side(-1).toReversed()];
    }),
  );

/** A steel feather with a ridge: root at 0, tip up +y, leaning to +x. */
export const feather = (long: number, wide: number, thick: number) =>
  hull([
    [-wide * 0.4, 0, 0],
    [wide * 0.4, 0, 0],
    [wide * 0.6, long * 0.6, 0],
    [wide * 0.45, long, 0],
    [-wide * 0.4, long * 0.55, 0],
    [0, long * 0.1, thick / 2],
    [0, long * 0.1, -thick / 2],
    [wide * 0.12, long * 0.6, thick / 2],
    [wide * 0.12, long * 0.6, -thick / 2],
  ]);
