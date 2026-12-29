import { type BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import { range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/** Half the width of the cross-section, from the cutting edge (-1) to the back of the claw (1). */
const SECTION: [number, number][] = [
  [-1, 0.06],
  [-0.35, 0.72],
  [0.4, 1],
  [0.8, 0.8],
  [1, 0.36],
];
const across = (u: number) => {
  const i = Math.max(
    1,
    SECTION.findIndex(([v]) => v >= u - 1e-6),
  );
  const [a, b] = [SECTION[i - 1]!, SECTION[i]!];
  return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
};

/**
 * A falcon's talon, the shape the stoop gear repeats. Drawn from the side: `path` is a list of [z, y] from the root to the tip,
 * the cutting edge lies on the inside of the curve and the width goes along x.
 * `wide` is the width, `high` the distance from back to edge, both at t = 0 (root) to 1 (tip).
 */
export function talon(path: [number, number][], wide: (t: number) => number, high: (t: number) => number) {
  const curve = new CatmullRomCurve3(path.map(([z, y]) => new Vector3(0, y, z)));
  const [a, b, c] = [path[0]!, path[Math.floor(path.length / 2)]!, path.at(-1)!];
  const side = Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) || 1;
  /** The piece from station t0 to t1, and from u0 (-1 is the edge) to u1 (1 is the back). `grow` makes it lie proud of its neighbour. */
  return (t0 = 0, t1 = 1, u0 = -1, u1 = 1, grow = 0): BufferGeometry => {
    const us = [u0, ...SECTION.map(([u]) => u).filter((u) => u > u0 + 0.01 && u < u1 - 0.01), u1];
    const n = Math.max(3, Math.round(26 * (t1 - t0)));
    return skin(
      range(n, (_, k): Vec3[] => {
        const t = t0 + (t1 - t0) * k,
          p = curve.getPointAt(t),
          d = curve.getTangentAt(t),
          w = wide(t) / 2,
          h = high(t) / 2;
        // Out of the curve: the tangent turned a quarter.
        const point = (u: number, s: number): Vec3 => {
          const x = s * (across(u) * w + grow),
            r = u * h + (u === u0 ? -grow : u === u1 ? grow : 0);
          return [x, p.y - side * d.z * r, p.z + side * d.y * r];
        };
        return [...us.map((u) => point(u, 1)), ...[...us].reverse().map((u) => point(u, -1))];
      }),
    );
  };
}
