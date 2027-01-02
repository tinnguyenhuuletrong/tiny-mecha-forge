// Shapes for bugs and other things that grew and were not built: horns, gems, legs. All have few and large faces.
import { Vector3 } from "three";
import { faces, hull } from "../src/forge.ts";
import type { Vec3 } from "../src/types.ts";

const around = ([x, y, z]: Vec3, r: number): Vec3[] => [[x + r, y, z], [x, y + r, z], [x - r, y, z], [x, y - r, z]]; // prettier-ignore
/** A horn that lies along z or goes up: four sides, one bend at `b`, and a point. 20 triangles with its foot. */
export const spike = (a: Vec3, b: Vec3, tip: Vec3, r: number) => {
  const side = [0, 1, 2, 3],
    next = (k: number) => (k + 1) % 4;
  return faces(
    [...around(a, r), ...around(b, r * 0.72), tip],
    [...side.map((k) => [k, 4 + k, 4 + next(k), next(k)]), ...side.map((k) => [4 + k, 8, 4 + next(k)]), [3, 2, 1, 0]],
  );
};
/** A gem that lies flat: `n` corners below, a smaller belt of `n` above. */
export const gem = (n: number, [w, h, d]: Vec3) =>
  hull(
    [-0.35, 0.45].flatMap((y, top) =>
      Array.from({ length: n }, (_, k): Vec3 => {
        const a = ((k + top / 2) / n) * Math.PI * 2,
          r = (top ? 0.72 : 1) / 2;
        return [Math.cos(a) * w * r, y * h, Math.sin(a) * d * r];
      }),
    ),
  );
/** Both sides of a list of corners: what is written is the left one. A corner at x 0 stays one. */
export const both = (...points: Vec3[]): Vec3[] => points.flatMap(([x, y, z]): Vec3[] => (x === 0 ? [[x, y, z]] : [[x, y, z], [-x, y, z]])); // prettier-ignore

/** The ways of the eight legs of bodies/bug.ts, from the front to the back, in degrees from straight to its side. */
export const WAYS = [52, 17, -17, -50] as const;
/** A bone of such a leg: it goes `out` and `up` from its joint. A wedge with its sharp edge on top. */
export const limb = (way: number, out: number, up: number, wide: [number, number], high: [number, number]) => {
  const a = (way * Math.PI) / 180,
    at = (o: number, y: number, s: number): Vec3 => [Math.cos(a) * o - Math.sin(a) * s, y, Math.sin(a) * o + Math.cos(a) * s],
    end = (t: number, w: number, h: number): Vec3[] => [
      at(out * t, up * t - h / 2, -w / 2),
      at(out * t, up * t - h / 2, w / 2),
      at(out * t - 1, up * t + h / 2, 0),
    ];
  return hull([...end(0.06, wide[0], high[0]), ...end(1, wide[1], high[1])]);
};
/** What such a leg stands on: a point on the floor, and a thick end that goes `back` up the leg. */
export const talon = (way: number, back = 6.6, up = 10.4, r = 2.9) => {
  const a = (way * Math.PI) / 180;
  return hull([...around([-Math.cos(a) * back, up, -Math.sin(a) * back], r), [0, -4, 0]]);
};
/** A blade, a hook, a claw: a skin along a bent way, `wide` in the plane of the bend and `high` across it. It ends in a point. */
export const hook = (way: readonly Vec3[], wide: readonly number[], high: readonly number[]) => {
  const at = way.map((p) => new Vector3(...p)),
    up = new Vector3().crossVectors(at[1]!.clone().sub(at[0]!), at.at(-1)!.clone().sub(at[0]!)).normalize();
  const rings = at.slice(0, -1).map((p, i) => {
    const ahead = at[i + 1]!.clone().sub(at[Math.max(0, i - 1)]!),
      side = new Vector3().crossVectors(up, ahead).normalize(),
      put = (s: number, u: number): Vec3 => p.clone().addScaledVector(side, s).addScaledVector(up, u).toArray() as Vec3;
    return [put(wide[i]!, 0), put(0, high[i]!), put(-wide[i]!, 0), put(0, -high[i]!)];
  });
  const n = rings.length,
    k4 = [0, 1, 2, 3],
    next = (k: number) => (k + 1) % 4;
  return faces(
    [...rings.flat(), way.at(-1)!],
    [
      ...rings.slice(1).flatMap((_, r) => k4.map((k) => [r * 4 + k, r * 4 + 4 + k, r * 4 + 4 + next(k), r * 4 + next(k)])),
      ...k4.map((k) => [(n - 1) * 4 + k, n * 4, (n - 1) * 4 + next(k)]),
      [3, 2, 1, 0],
    ],
  );
};
