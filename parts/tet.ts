// Shapes for the New Year: blossoms, tufts of lion-dance fur, soft round shells.
import { group, hull, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

type Solid = ReturnType<typeof hull>;

const unit = ([x, y, z]: Vec3): Vec3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** One section of a soft box, lying flat at height y. `p` 2 is an ellipse, 4 almost a square. */
export const oval = (y: number, w: number, d: number, z = 0, p = 2.6, n = 18): Vec3[] =>
  range(n, (i): Vec3 => {
    const a = (i / n) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    return [(w / 2) * Math.sign(c) * Math.abs(c) ** (2 / p), y, z + (d / 2) * Math.sign(s) * Math.abs(s) ** (2 / p)];
  });

/** One tuft of fur: a fat leaf from `at` along `dir`, its flat side facing `face`. */
export const tuft = (at: Vec3, dir: Vec3, face: Vec3, long: number, wide: number, thick = wide * 0.55): Solid => {
  const d = unit(dir),
    s = unit(cross(d, face)),
    f = unit(cross(s, d));
  const p = (along: number, side: number, out: number): Vec3 => [
    at[0] + d[0] * along + s[0] * side + f[0] * out,
    at[1] + d[1] * along + s[1] * side + f[1] * out,
    at[2] + d[2] * along + s[2] * side + f[2] * out,
  ];
  return hull([
    p(0, -wide * 0.36, 0),
    p(0, wide * 0.36, 0),
    p(0, 0, -thick * 0.5),
    p(0, 0, thick * 0.5),
    p(long * 0.42, -wide * 0.5, 0),
    p(long * 0.42, wide * 0.5, 0),
    p(long * 0.42, 0, -thick * 0.5),
    p(long * 0.42, 0, thick * 0.7),
    p(long, 0, 0),
  ]);
};

/** A hem of fur round a limb: tufts on an ellipse, pointing down and out. */
export const hem = (y: number, w: number, d: number, long: number, n = 12, flare = 0.45, z = 0): Solid =>
  group(
    ...range(n, (i) => {
      const a = ((i + 0.5) / n) * Math.PI * 2,
        out: Vec3 = [Math.cos(a), 0, Math.sin(a)];
      return tuft([(w / 2) * out[0], y, z + (d / 2) * out[2]], [out[0] * flare, -1, out[2] * flare], out, long, (Math.PI * (w + d)) / 2 / n + 1.5);
    }),
  );

/** Five round petals, open towards +Z, `r` from the heart to the tip. */
export const petals = (r: number, cup = 0.34): Solid =>
  group(
    ...range(5, (i) => {
      const row = (y: number, x: number, z: number): Vec3[] => [
        [-x * r, y * r, z * r],
        [x * r, y * r, z * r],
        [-x * r, y * r, (z - 0.16) * r],
        [x * r, y * r, (z - 0.16) * r],
      ];
      return put(
        hull([...row(0.06, 0.1, 0.06), ...row(0.45, 0.31, cup * 0.35), ...row(0.78, 0.33, cup * 0.75), ...row(1, 0.15, cup)]),
        [0, 0, 0],
        [0, 0, i * 72],
      );
    }),
  );

/** The heart of a blossom, with its stamens. */
export const heart = (r: number): Solid =>
  group(
    hull(
      range(12, (i): Vec3 => [
        Math.cos((i * Math.PI) / 3) * r * (i < 6 ? 0.26 : 0.16),
        Math.sin((i * Math.PI) / 3) * r * (i < 6 ? 0.26 : 0.16),
        i < 6 ? -0.05 * r : 0.3 * r,
      ]),
    ),
    ...range(5, (i) => {
      const a = ((i + 0.5) / 5) * Math.PI * 2;
      return tuft([0, 0, 0.1 * r], [Math.cos(a), Math.sin(a), 0.7], [0, 0, 1], 0.55 * r, 0.13 * r, 0.13 * r);
    }),
  );

/** A flowering branch. `flowers` say where, which way they look and how big; buds are the small ones. */
export const bloom = (flowers: readonly (readonly [at: Vec3, turn: Vec3, r: number])[], make: (r: number) => Solid): Solid =>
  group(...flowers.map(([at, turn, r]) => put(make(r), at, turn)));

/** A soft shell pulled over ovals. */
export const shell = (rows: readonly (readonly [y: number, w: number, d: number, z?: number])[], p = 2.6, n = 18): Solid =>
  skin(rows.map(([y, w, d, z]) => oval(y, w, d, z, p, n)));
