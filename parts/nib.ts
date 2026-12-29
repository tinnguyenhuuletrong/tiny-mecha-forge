import { type BufferGeometry, CatmullRomCurve3, CylinderGeometry, Vector3 } from "three";
import { aim, inlay, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/**
 * A pen nib, the shape Colophon and its gear repeat. Tail at y = 0, tip at y = length, round side to +z.
 * `curve` is how far the middle stands proud of the edges, `sweep` how far the tip turns up towards +z.
 */
export function nib(o: {
  length: number;
  width: number;
  curve: number;
  thick: number;
  tail?: number;
  belly?: number;
  sweep?: number;
  point?: number;
}) {
  const { length, width, curve, thick, tail = 0.66, belly = 0.4, sweep = 0, point = 0.05 } = o;
  const half = (t: number) => {
    const s = Math.min(1, Math.max(0, t < belly ? t / belly : (t - belly) / (1 - belly)));
    const k = t < belly ? tail + (1 - tail) * Math.sin((s * Math.PI) / 2) : point + (1 - point) * (0.5 + 0.5 * Math.cos(Math.PI * s)) ** 0.9;
    return (width / 2) * k;
  };
  /** Height of the middle of the plate at x, station t. */
  const mid = (x: number, t: number) => curve * (1 - (x / (width / 2)) ** 2) + sweep * t * t;
  const row = (w: number, t: number, z0: number, z1: number): Vec3[] => [
    ...range(7, (_, k): Vec3 => [w * (2 * k - 1), t * length, mid(w * (2 * k - 1), t) + z1]),
    ...range(7, (_, k): Vec3 => [w * (1 - 2 * k), t * length, mid(w * (1 - 2 * k), t) + z0]),
  ];
  const hull = skin(range(17, (_, t) => row(half(t), t, -thick / 2, thick / 2)));
  /** The front of the skin between two stations, as wide as `w` says. */
  const field = (w: (t: number) => number, t0: number, t1: number, lift?: number) =>
    inlay(hull, skin(range(9, (_, k) => row(Math.max(0.12, w(t0 + (t1 - t0) * k)), t0 + (t1 - t0) * k, 0, thick + 3))), lift);
  return {
    half,
    mid,
    hull,
    /** The dipped end: everything past station t. */
    tip: (t: number) => field((k) => half(k) + 1, t, 1.03, 0.4),
    /** A field that keeps `margin` from the edge. */
    panel: (margin: number, t0: number, t1: number, lift?: number) => field((t) => half(t) - margin, t0, t1, lift),
    slit: (w: number, t0: number, t1: number, lift = 0.65) => field(() => w / 2, t0, t1, lift),
    hole: (r: number, t: number, lift = 0.7) => inlay(hull, put(new CylinderGeometry(r, r, 8, 20), [0, t * length, mid(0, t) + 4], [90, 0, 0]), lift),
  };
}

/** Turns something drawn along +y with its face to +z, so that it runs along `tip` and faces `face`. */
export const lay = (geometry: BufferGeometry, tip: Vec3, face: Vec3, at: Vec3): BufferGeometry => put(geometry, at, aim(tip, face));

/** One stroke of ink through some points: thin at both ends, `r` at its thickest, like a broad pen draws it. */
export function stroke(points: Vec3[], r: number): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
    n = 12 * (points.length - 1) > 90 ? 90 : 28,
    frames = curve.computeFrenetFrames(n);
  return skin(
    range(n + 1, (i, t): Vec3[] => {
      const p = curve.getPointAt(t),
        w = r * (0.25 + 0.75 * Math.sin(Math.PI * t) ** 0.8);
      return range(6, (k): Vec3 => {
        const a = (k / 6) * Math.PI * 2,
          v = p
            .clone()
            .addScaledVector(frames.normals[i]!, Math.cos(a) * w)
            .addScaledVector(frames.binormals[i]!, Math.sin(a) * w);
        return [v.x, v.y, v.z];
      });
    }),
  );
}
