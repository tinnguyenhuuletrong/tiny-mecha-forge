// The air round somebody who moves. A few balls on his bones are enough: what they push out of the way in front flows back at their sides.
//
//   the skin --ballsOf()--> a few balls --Air--> where each one is, and how fast --> sim.ts, sim.wgsl
//
// No grid and no memory: round a ball, the flow of air has a formula. Smoke has the memory, so the gap he makes stays open for a while.
import { type Batch, type Player, RECORD, TICKS, lot, mix } from "../core.ts";
import type { Vec3 } from "../format.ts";
import { BLOW } from "./core.ts";
import { type Skin, type Skinned, ballsOf } from "./skin.ts";

/** This many balls in all, 8 numbers each: place 3, radius, speed 3, and how fast it blows away from it. A radius of 0: nobody. */
export const BALLS = 32;
/** At most so many of them for one body. If there are more bodies than fit, each has its largest pieces. */
const EACH = 16;
const FASTEST = 14;
export class Air {
  private readonly who = new Map<Skin, { balls: ReturnType<typeof ballsOf>; was: (Vec3 | undefined)[] }>();
  private then: number | undefined;
  private now = new Float32Array(BALLS * 8);
  /** Once in each picture. All that play something move the air. */
  step(player: Pick<Player, "playing" | "ticks"> & { readonly batches: readonly Batch[] }): Float32Array<ArrayBuffer> {
    const dt = ((player.ticks - (this.then ?? player.ticks)) | 0) / TICKS,
      skins = new Set(player.playing.flatMap(({ pose }) => (pose as Skinned).skin ?? []));
    if (this.then !== undefined && dt <= 0) return this.now;
    this.then = player.ticks;
    this.now = new Float32Array(BALLS * 8);
    let n = 0;
    for (const b of player.batches) {
      const L = b.packed,
        bits = new Int32Array(b.records.buffer);
      if (!L[BLOW]) continue;
      for (let i = b.tail; i < b.head && n < BALLS; i++) {
        const o = (i % b.room) * RECORD,
          seed = bits[o + 11]! >>> 0,
          k = ((player.ticks - bits[o + 3]!) | 0) / TICKS / b.life(seed);
        if (k < 0 || k >= 1) continue;
        this.now.set(
          [...b.records.subarray(o, o + 3), (b.records[o + 12]! * mix(L[4]!, L[5]!, lot(seed, 2))) / 2, 0, 0, 0, L[BLOW]! * (1 - k) ** 2],
          n++ * 8,
        );
      }
    }
    for (const s of this.who.keys()) if (!skins.has(s)) this.who.delete(s);
    for (const skin of skins) if (!this.who.has(skin)) this.who.set(skin, { balls: ballsOf(skin, EACH), was: [] });
    for (let i = 0; i < EACH; i++)
      for (const [skin, { balls, was }] of this.who) {
        const ball = balls[i];
        if (!ball) continue;
        const { group, at, reach } = ball,
          m = skin.group(group),
          from = was[i],
          p = m && ([0, 1, 2].map((k) => m[k]! * at[0] + m[k + 4]! * at[1] + m[k + 8]! * at[2] + m[k + 12]!) as unknown as Vec3);
        was[i] = p;
        if (!m || !p || n >= BALLS) continue;
        const vel = from && dt > 0 ? p.map((v, k) => (v - from[k]!) / dt) : [0, 0, 0],
          slow = Math.min(1, FASTEST / Math.max(1e-6, Math.hypot(...vel))); // he was put somewhere else: that is no wind
        this.now.set([...p, reach * Math.hypot(m[0]!, m[1]!, m[2]!), ...vel.map((v) => v * slow), 0], n++ * 8);
      }
    return this.now;
  }
}
/** The wind at a place. Inside of a ball the air goes with it. Outside it is pushed ahead of it, and comes back at its sides. */
export function wind(balls: Float32Array, p: Vec3): Vec3 {
  const sum: [number, number, number] = [0, 0, 0];
  for (let o = 0; o < balls.length; o += 8) {
    const reach = balls[o + 3]!;
    if (!reach) continue;
    const d = [p[0] - balls[o]!, p[1] - balls[o + 1]!, p[2] - balls[o + 2]!],
      r = Math.max(1e-4, Math.hypot(...d)),
      far = reach / Math.max(r, reach),
      weak = far * far * far,
      along = (d[0]! * balls[o + 4]! + d[1]! * balls[o + 5]! + d[2]! * balls[o + 6]!) / r;
    for (let k = 0; k < 3; k++) {
      const u = balls[o + 4 + k]!;
      sum[k]! += (balls[o + 7]! * far * far * d[k]!) / Math.max(r, reach);
      sum[k]! += r < reach ? u : (weak * ((3 * along * d[k]!) / r - u)) / 2;
    }
  }
  return sum;
}
