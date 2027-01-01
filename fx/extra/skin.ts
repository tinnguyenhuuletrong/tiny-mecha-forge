// The mesh emitter: places on the surface of a body, so that particles can be born there. No graphics in here.
//
//   triangles of the model --scatter()--> 2048 places, once --+
//                                                             +--> onSkin(...) --> a pose: the place, pointing straight out
//   where each bone is now -----------------------------------+
//
// Unity calls the list a point cache, Godot "emission points". Each place is as likely as its triangle is large.
import { type Pose, aimed, lot } from "../core.ts";
import type { Vec3 } from "../format.ts";

/** Numbers for each place: where 3, the way out 3, paint 3, and the group it goes with. */
export const SPOT = 10;
export interface Skin {
  spots: Float32Array;
  /** Metres for a unit of the model. */
  scale?: number;
  /** Where a group is now: a matrix from the model at rest to the world, column by column. Undefined: it broke off. */
  group(i: number): ArrayLike<number> | undefined;
}
/** A pose of somebody with a skin. Without one, a layer is born as if it had no extra. */
export interface Skinned extends Pose {
  skin?: Skin;
  /**
   * Metres to what stops it: what a beam hits, or the wall at the end of a `run`. Your ray says it. Without it the line is as long as it can be.
   * A `run` with a `turn` meets another wall than the one ahead. Give a function, and it asks for each way, in degrees beside +z.
   */
  reach?: number | ((turn: number) => number);
  /** Those he means, the nearest first: the middle of each. Your game knows; nobody else does. */
  targets?: readonly Vec3[];
}
/** Three corners after another, each with SPOT numbers. A corner takes its group from the first of its triangle: our bodies do not bend. */
export function scatter(corners: Float32Array, many = 2048, seed = 7): Float32Array {
  const T = SPOT * 3,
    out = new Float32Array(many * SPOT),
    ends = new Float64Array(corners.length / T);
  let area = 0;
  for (let i = 0; i < ends.length; i++) {
    const at = (c: number, k: number) => corners[i * T + c * SPOT + k]!,
      [a, b] = [1, 2].map((c) => [0, 1, 2].map((k) => at(c, k) - at(0, k))) as [number[], number[]];
    area += Math.hypot(a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!) / 2;
    ends[i] = area;
  }
  let t = 0;
  for (let n = 0; n < many; n++) {
    while (t < ends.length - 1 && ends[t]! < ((n + lot(seed + n, 0)) / many) * area) t++;
    let [u, v] = [lot(seed + n, 1), lot(seed + n, 2)];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    for (let k = 0; k < SPOT; k++) {
      const [a, b, c] = [0, 1, 2].map((corner) => corners[t * T + corner * SPOT + k]!) as [number, number, number];
      out[n * SPOT + k] = k === SPOT - 1 ? a : a + (b - a) * u + (c - a) * v;
    }
  }
  return out;
}
export interface Spot {
  pos: Vec3;
  out: Vec3;
  paint: Vec3;
}
/** The three numbers at `from`, moved with their group. w = 1: a place. 0: only a way. */
const now = (s: Float32Array, from: number, m: ArrayLike<number>, w: number, out: [number, number, number] = [0, 0, 0]) => {
  const [x, y, z] = [s[from]!, s[from + 1]!, s[from + 2]!];
  for (let k = 0; k < 3; k++) out[k] = m[k]! * x + m[k + 4]! * y + m[k + 8]! * z + m[k + 12]! * w;
  return out;
};
/** One place as it is now. */
export function spotAt({ spots, group }: Skin, i: number): Spot | undefined {
  const o = i * SPOT,
    m = group(spots[o + 9]!);
  return m && { pos: now(spots, o, m, 1), out: now(spots, o + 3, m, 0), paint: [spots[o + 6]!, spots[o + 7]!, spots[o + 8]!] };
}
/** The feet and the top of the body now. */
export function tall({ spots, group }: Skin): [low: number, high: number] {
  let [low, high] = [Infinity, -Infinity];
  for (let o = 0; o < spots.length; o += 7 * SPOT) {
    const m = group(spots[o + 9]!);
    if (!m) continue;
    const y = now(spots, o, m, 1, probe)[1];
    [low, high] = [Math.min(low, y), Math.max(high, y)];
  }
  return [low, high];
}
const probe: [number, number, number] = [0, 0, 0];
/** The best of a few places by chance: `cost` says how good one is, 0 is perfect. The lots from `from` on are used up. */
export function pick(skin: Skin, seed: number, from: number, tries: number, cost: (pos: Vec3) => number = () => 0): Spot | undefined {
  const { spots, group } = skin;
  let best = -1,
    least = Infinity;
  for (let n = 0; n < tries && least > 0; n++) {
    const i = Math.floor(lot(seed, from + n) * (spots.length / SPOT)),
      m = group(spots[i * SPOT + 9]!),
      c = m ? cost(now(spots, i * SPOT, m, 1, probe)) : Infinity;
    if (c < least) [best, least] = [i, c];
  }
  return best < 0 ? undefined : spotAt(skin, best);
}
/** The body as a few balls, one for each large group: its middle and its reach, at rest. The rest of him is too small to move the air. */
export function ballsOf({ spots }: Skin, most: number): { group: number; at: Vec3; reach: number }[] {
  const groups = new Map<number, number[]>();
  for (let o = 0; o < spots.length; o += SPOT) {
    const g = spots[o + 9]!;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(o);
  }
  return [...groups]
    .sort(([, a], [, b]) => b.length - a.length)
    .slice(0, most)
    .map(([group, all]) => {
      const mean = (f: (o: number) => number) => all.reduce((n, o) => n + f(o), 0) / all.length,
        at = [0, 1, 2].map((k) => mean((o) => spots[o + k]!)) as unknown as Vec3;
      return { group, at, reach: Math.sqrt(mean((o) => (spots[o]! - at[0]) ** 2 + (spots[o + 1]! - at[1]) ** 2 + (spots[o + 2]! - at[2]) ** 2)) };
    });
}
export const facing = ({ pos, out }: Spot, scale = 1): Pose => ({ ...aimed(pos, out), scale });
