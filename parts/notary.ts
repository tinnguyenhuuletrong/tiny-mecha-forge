import { CatmullRomCurve3, Vector3 } from "three";
import { group, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/**
 * A fountain pen nib. It lies along a spine in the y-z plane, from the tail to the tip, and its face looks to +Z when the tip points down.
 * Everything on it is addressed with t (0 tail, 1 tip) and u (-1 right edge, 0 slit, 1 left edge), so trim follows the curve by itself.
 */
export type NibSpec = {
  /** [y, z] points, tail first */
  spine: [number, number][];
  /** half the width at the shoulders */
  half: number;
  /** how far the middle stands above the edges */
  arch: number;
  thick?: number;
  /** width of the tail and of the tip, as a share of the shoulders */
  tail?: number;
  tip?: number;
  /** where the shoulders are, 0 to 1 */
  shoulder?: number;
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function nib({ spine, half, arch, thick = 2, tail = 0.66, tip = 0.05, shoulder = 0.36 }: NibSpec) {
  const curve = new CatmullRomCurve3(spine.map(([y, z]) => new Vector3(0, y, z)));
  const share = (t: number) => {
    if (t < shoulder) {
      const k = t / shoulder;
      return mix(tail, 1, k * k * (3 - 2 * k));
    }
    const k = (t - shoulder) / (1 - shoulder); // full at first, then hollow: the shape everybody knows from handwriting
    return mix(tip, 1, Math.cos(k * Math.PI * 0.5) ** 1.5);
  };
  const long = curve.getLength();
  /** a point on the face; `off` lifts it. Just below 0, t runs on past the tail */
  const at = (t: number, u: number, off = 0): Vec3 => {
    const k = Math.min(1, Math.max(0, t)),
      p = curve.getPoint(k),
      d = curve.getTangent(k),
      over = (t - k) * long,
      w = share(k),
      h = arch * Math.sqrt(w) * (1 - Math.min(1, u * u)) + off;
    return [u * half * w, p.y + d.y * over + d.z * h, p.z + d.z * over - d.y * h];
  };
  const wide = (t: number) => half * share(Math.max(0, t));
  /** how deep the plate is: thinner towards the tip, so that the point is sharp from the side too */
  const deep = (t: number) => thick * (0.35 + 0.65 * Math.sqrt(share(Math.max(0, t))));
  type Edge = (t: number) => number;
  type Strip = { from: number; to: number; right: Edge; left: Edge; up: number; back: Edge; rows: number; across?: number; behind?: number };
  const strip = ({ from, to, right, left, up, back, rows, across = 4, behind = across }: Strip) =>
    skin(
      range(rows, (_, k): Vec3[] => {
        const t = mix(from, to, k);
        return [
          ...range(across, (_i, q): Vec3 => at(t, mix(right(t), left(t), q), up)),
          ...range(behind, (_i, q): Vec3 => at(t, mix(left(t), right(t), q), -back(t))),
        ];
      }),
    );
  const half60: Edge = (t) => deep(t) * 0.6;
  return {
    at,
    body: strip({ from: 0, to: 1, right: () => -1, left: () => 1, up: 0, back: deep, rows: 14, across: 9, behind: 5 }),
    /** the gold point: a raised skin over everything past t */
    point: (from: number, lift = 0.6) =>
      strip({ from, to: 0.99, right: () => -0.94, left: () => 0.94, up: lift, back: half60, rows: 6, across: 9, behind: 3 }),
    /** a lip of `w` units all round, on both faces */
    rim: (w: number, lift = 0.7) => {
      const inner: Edge = (t) => Math.max(0, 1 - w / wide(t)),
        outer: Edge = (t) => 1 + 0.5 / wide(t),
        back: Edge = (t) => deep(t) + lift;
      return group(
        strip({ from: 0, to: 1, right: inner, left: outer, up: lift, back, rows: 14, across: 2 }),
        strip({ from: 0, to: 1, right: (t) => -outer(t), left: (t) => -inner(t), up: lift, back, rows: 14, across: 2 }),
        strip({ from: -0.6 / long, to: (w * 0.9) / long, right: (t) => -outer(t), left: outer, up: lift, back, rows: 2, across: 9 }),
      );
    },
    /** the slit, `w` units wide, from t towards the tip */
    slit: (from: number, w: number, to = 0.97, lift = 0.6) => {
      const edge: Edge = (t) => Math.min(0.8, w / 2 / wide(t));
      return strip({ from, to, right: (t) => -edge(t), left: edge, up: lift, back: half60, rows: 9, across: 2 });
    },
    /** points on the face, for a `tube` */
    line: (points: [number, number][], lift = 0.3): Vec3[] => points.map(([t, u]) => at(t, u, lift)),
  };
}

/** A pen curl, for the left half of a nib: [t, u] points for `line`. */
export const CURL: [number, number][] = [
  [0.74, 0.3],
  [0.62, 0.42],
  [0.5, 0.66],
  [0.38, 0.72],
  [0.28, 0.58],
  [0.29, 0.38],
  [0.37, 0.34],
  [0.4, 0.48],
];
