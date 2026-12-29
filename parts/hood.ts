import { CatmullRomCurve3, Vector3 } from "three";
import { range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/** A value along the talon, given as evenly spaced stops. */
const along = (stops: number[], t: number): number => {
  const s = Math.min(0.99999, Math.max(0, t)) * (stops.length - 1),
    i = Math.floor(s);
  return stops[i]! + (stops[i + 1]! - stops[i]!) * (s - i);
};

/** Cross-sections, right half, from the back of the hook (up = 1) to its edge (up = -1): [across, up]. */
export const BEAK: [number, number][] = [
  [0.1, 1],
  [0.72, 0.62],
  [1, -0.1],
  [0.72, -1],
];
export const BLADE: [number, number][] = [
  [0.45, 1],
  [1, 0.5],
  [0.62, -0.1],
  [0.06, -1],
];

/**
 * The one shape of the Windhover set: a falcon's hooked claw. It runs through `path`, points [z, y] in the plane x = 0, from root to tip.
 * `wide` is the half thickness across x and `tall` the half height from back to edge, both as stops along the way.
 */
export function talon(o: { path: [number, number][]; wide: number[]; tall: number[]; half?: [number, number][]; n?: number }) {
  const { path, wide, tall, half = BEAK, n = 12 } = o;
  const curve = new CatmullRomCurve3(path.map(([z, y]) => new Vector3(0, y, z)));
  const across = (up: number) => {
    const i = Math.max(
      0,
      half.findIndex((_, k) => k < half.length - 1 && up >= half[k + 1]![1]),
    );
    const [a0, u0] = half[i]!,
      [a1, u1] = half[i + 1]!;
    return a0 + ((a1 - a0) * (up - u0)) / (u1 - u0);
  };
  /**
   * A slice: from station t0 to t1, between two heights of the section (1 = back, -1 = edge), standing `lift` proud of the body.
   * `flare` is added to the lift towards t1: the lip of a roof tile, for the next plate to come out from under.
   */
  const slice = (t0 = 0, t1 = 1, top = 1, low = -1, lift = 0, flare = 0) => {
    const ups = [top, ...half.map(([, u]) => u).filter((u) => u < top - 0.01 && u > low + 0.01), low];
    return skin(
      range(Math.max(3, Math.round(n * (t1 - t0)) + 1), (_, k): Vec3[] => {
        const t = t0 + (t1 - t0) * k,
          proud = lift + flare * k,
          p = curve.getPoint(t),
          d = curve.getTangent(t),
          w = along(wide, t),
          h = along(tall, t);
        // up is to the left of the way it runs, seen from +x
        const at = (side: number, u: number): Vec3 => {
          const out = u * h + (u === 1 ? proud : u === -1 ? -proud : 0);
          return [side * (across(u) * w + proud), p.y + d.z * out, p.z - d.y * out];
        };
        return [...ups.map((u) => at(1, u)), ...ups.toReversed().map((u) => at(-1, u))];
      }),
    );
  };
  return { body: slice(), slice };
}
