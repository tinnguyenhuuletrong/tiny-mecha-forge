// What stands in the game: walls, houses, crates. The camera sees only the front of them, so the game tells where they are.
//
//   the game: () => Solid[] --nearest to the effect--> 24 boxes --> sim.ts, sim.wgsl
//   who plays: his skin -----air.ts: up to 16 balls----------->
//
// A particle is tested on its whole way of this picture, so a fast one does not jump through a thin wall.
import type { Vec3 } from "../format.ts";

/** A box that stands upright. `turn`: round y, in radians, like rotation.y of three.js. */
export interface Solid {
  pos: Vec3;
  half: Vec3;
  turn?: number;
}
/** This many boxes for a layer, 8 numbers each: middle 3, turn, half of its size 3, 0. A size of 0: nothing. */
export const BOXES = 24;
export function nearest(solids: readonly Solid[], to: Vec3): Float32Array {
  const out = new Float32Array(BOXES * 8),
    far = (s: Solid) => Math.max(0, Math.hypot(s.pos[0] - to[0], s.pos[1] - to[1], s.pos[2] - to[2]) - Math.hypot(...s.half)),
    all = solids.length > BOXES ? [...solids].sort((a, b) => far(a) - far(b)).slice(0, BOXES) : solids;
  all.forEach((s, i) => out.set([...s.pos, s.turn ?? 0, ...s.half, 0], i * 8));
  return out;
}
/** All of them, for `strike`: as many as you like. */
export const pack = (solids: readonly Solid[]) => new Float32Array(solids.flatMap((s) => [...s.pos, s.turn ?? 0, ...s.half, 0]));
export interface Struck {
  /** Share of the way, 0 to 1. */
  t: number;
  pos: Vec3;
  out: Vec3;
  /** How fast that thing moves. */
  vel: Vec3;
}
const STILL: Vec3 = [0, 0, 0];
/** The first box on the way from `a` to `b`. `body`: how thick the thing is that flies. Whoever is inside comes out at the nearest side. */
export function strike(boxes: Float32Array, a: Vec3, b: Vec3, body = 0): Struck | undefined {
  let best: Struck | undefined;
  for (let o = 0; o < boxes.length; o += 8) {
    const half = [boxes[o + 4]! + body, boxes[o + 5]! + body, boxes[o + 6]! + body];
    if (!boxes[o + 4]) continue;
    const [c, s] = [Math.cos(boxes[o + 3]!), Math.sin(boxes[o + 3]!)],
      into = (p: Vec3, w: number): Vec3 => {
        const [x, y, z] = [p[0] - boxes[o]! * w, p[1] - boxes[o + 1]! * w, p[2] - boxes[o + 2]! * w];
        return [c * x - s * z, y, s * x + c * z];
      },
      back = ([x, y, z]: Vec3): Vec3 => [c * x + s * z, y, c * z - s * x],
      p = into(a, 1),
      way = into(b.map((v, i) => v - a[i]!) as unknown as Vec3, 0),
      out: [number, number, number] = [0, 0, 0];
    let t = 0;
    if (p.every((v, i) => Math.abs(v) < half[i]!)) {
      // The nearest side, but never down into the ground.
      const gaps = p.map((v, i) => (i === 1 && v < 0 ? Infinity : half[i]! - Math.abs(v))),
        k = gaps.indexOf(Math.min(...gaps)),
        at = [...p] as [number, number, number];
      out[k] = p[k]! < 0 ? -1 : 1;
      at[k] = out[k]! * half[k]!;
      const pos = back(at);
      return { t: 0, pos: pos.map((v, i) => v + boxes[o + i]!) as unknown as Vec3, out: back(out), vel: STILL };
    }
    let [near, far, k] = [-Infinity, Infinity, 0];
    for (let i = 0; i < 3; i++) {
      const w = Math.abs(way[i]!) < 1e-9 ? 1e-9 : way[i]!,
        [x, y] = [(-half[i]! - p[i]!) / w, (half[i]! - p[i]!) / w];
      if (Math.min(x, y) > near) [near, k] = [Math.min(x, y), i];
      far = Math.min(far, Math.max(x, y));
    }
    if (near > far || near < 0 || near > 1 || near >= (best?.t ?? 2)) continue;
    t = near;
    out[k] = way[k]! > 0 ? -1 : 1;
    best = { t, pos: a.map((v, i) => v + (b[i]! - v) * t) as unknown as Vec3, out: back(out), vel: STILL };
  }
  return best;
}
/** The same for the balls of air.ts: the bodies of those who play. Who is inside may leave: many are born there. */
export function bump(balls: Float32Array, a: Vec3, b: Vec3, body = 0): Struck | undefined {
  let best: Struck | undefined;
  for (let o = 0; o < balls.length; o += 8) {
    const r = balls[o + 3]! + body;
    if (!balls[o + 3] || balls[o + 7]) continue; // nobody, or only wind
    const p = [a[0] - balls[o]!, a[1] - balls[o + 1]!, a[2] - balls[o + 2]!],
      way = b.map((v, i) => v - a[i]!),
      dot = (x: readonly number[], y: readonly number[]) => x[0]! * y[0]! + x[1]! * y[1]! + x[2]! * y[2]!,
      aa = Math.max(1e-12, dot(way, way)),
      bb = dot(p, way),
      cc = dot(p, p) - r * r,
      root = bb * bb - aa * cc;
    if (cc <= 0 || root < 0) continue;
    const t = (-bb - Math.sqrt(root)) / aa;
    if (t < 0 || t > 1 || t >= (best?.t ?? 2)) continue;
    const pos = a.map((v, i) => v + way[i]! * t) as unknown as Vec3;
    best = { t, pos, out: pos.map((v, i) => (v - balls[o + i]!) / r) as unknown as Vec3, vel: [balls[o + 4]!, balls[o + 5]!, balls[o + 6]!] };
  }
  return best;
}
/** A straight shot: how far it goes (the `reach` of a beam), where it lands, and which way is out of the wall there: that is +z for what plays there. */
export function ray(solids: readonly Solid[], from: Vec3, way: Vec3, most = 100): { reach: number; pos: Vec3; out: Vec3 } | undefined {
  const long = Math.hypot(...way),
    end = from.map((v, i) => v + (way[i]! / long) * most) as unknown as Vec3,
    hit = strike(pack(solids), from, end);
  return hit && { reach: hit.t * most, pos: hit.pos, out: hit.out };
}
