// Particles with a memory: each remembers its place and its speed from one picture to the next. So they can bounce, and be pushed and pulled.
//
//   birth record  --x many-->  particles  --step()--> place and speed, kept --> Instance, as always
//
// This is the reference. sim.wgsl has the same lines and does a hundred thousand of them. There, what they hit is the depth of the last
// picture. Here, somebody tells: hits() of a skin, or nobody, and then there is only the `floor`.
//
// It is not the same at 30 and at 144 pictures a second, and nobody can ask for a moment. So it is for looks, never for the rules of a game.
import { type Batch, INSTANCE, type Player, RECORD, TICKS, hash, lot, mix, motion, over, turn } from "../core.ts";
import type { Vec3 } from "../format.ts";
import { BALLS, wind } from "./air.ts";
import { AIR, BODY, MANY, flow } from "./core.ts";
import { BOXES, bump, strike } from "./solids.ts";
import { SPOT, type Skin } from "./skin.ts";

const [BOUNCE, GRIP, SPREAD, CURL, CURL_WIDE, CURL_DRIFT, PULL, SPIN, HOLE] = Array.from({ length: 9 }, (_, i) => MANY + 1 + i) as [number, number, number, number, number, number, number, number, number]; // prettier-ignore
/** Is it in something? Then the nearest place outside, and which way is out. */
export type Hit = (pos: Vec3) => { pos: Vec3; out: Vec3 } | undefined;

export interface Around {
  hit?: Hit;
  balls?: Float32Array;
  boxes?: Float32Array;
}
const NOBODY = new Float32Array(BALLS * 8),
  NOTHING = new Float32Array(BOXES * 8);
export class Sim {
  /** Place 3, speed 3, whose it is, 1 if it fell into the hole. */
  private readonly state: Float64Array;
  private readonly many: number;
  private then: number | undefined;
  readonly room: number;
  /** Fewer, but larger: so there is as much light. */
  private readonly more: number;
  constructor(
    readonly batch: Batch,
    /** A processor is slow: no more than so many for one play. Each birth then has fewer. */
    most = Infinity,
  ) {
    this.many = Math.max(1, Math.min(batch.packed[MANY]!, Math.floor((most * batch.plays) / batch.room)));
    this.more = Math.min(2, Math.sqrt(batch.packed[MANY]! / this.many));
    this.room = batch.room * this.many;
    this.state = new Float64Array(this.room * 8);
  }
  /**
   * Once in each picture, after player.step(). `hit`: what the camera sees, or the plates of a skin. `balls`: who moves the air and stands
   * there, from Air. `boxes`: what the game told, from nearest().
   */
  step(
    player: Player,
    { hit = () => undefined, balls = NOBODY, boxes = NOTHING }: Around = {},
    out = new Float32Array(this.room * INSTANCE),
  ): { data: Float32Array; count: number } {
    const { batch: b, many, state: S } = this,
      { packed: L, records } = b,
      bits = new Int32Array(records.buffer),
      ids = new Uint32Array(out.buffer),
      now = player.ticks,
      dt = Math.min(0.05, ((now - (this.then ?? now)) | 0) / TICKS); // after a long pause it does not jump
    let count = 0;
    this.then = now;
    for (let i = b.tail; i < b.head; i++) {
      const at = i % b.room,
        o = at * RECORD,
        whole = b.life(bits[o + 11]! >>> 0) - L[SPREAD]!;
      for (let j = 0; j < many; j++) {
        const seed = hash((bits[o + 11]! + Math.imul(j, 7877)) >>> 0),
          life = whole * (many > 1 ? 0.6 + 0.4 * lot(seed, 0) : 1),
          age = ((now - bits[o + 3]!) | 0) / TICKS - L[SPREAD]! * lot(seed, 9),
          s = (at * many + j) * 8;
        if (age < 0 || age >= life) continue;
        const home = { pos: [records[o]!, records[o + 1]!, records[o + 2]!] as const, rot: [records[o + 4]!, records[o + 5]!, records[o + 6]!, records[o + 7]!] as const, scale: records[o + 12]! }; // prettier-ignore
        let step = dt;
        if (S[s + 6] !== seed) {
          const { pos, vel } = motion(
            L,
            seed,
            0,
            { ...home, pos: [home.pos[0], Math.max(home.pos[1], L[26]! + 1e-3), home.pos[2]] }, // in the floor it would have no way up
            [records[o + 8]!, records[o + 9]!, records[o + 10]!],
            lot(seed, 6),
          );
          S.set([...pos, ...vel, seed, 0], s);
          step = Math.min(0.05, age);
        }
        if (S[s + 7]) continue;
        let p: Vec3 = [S[s]!, S[s + 1]!, S[s + 2]!],
          v: Vec3 = [S[s + 3]!, S[s + 4]!, S[s + 5]!];
        // What pushes it.
        const big = home.scale,
          push: [number, number, number] = [L[12]! * big, (L[13]! - L[11]!) * big, L[14]! * big];
        if (L[CURL]) {
          const k = (Math.PI * 2) / L[CURL_WIDE]!,
            f = flow([p[0] * k, (p[1] - L[CURL_DRIFT]! * age) * k, p[2] * k]);
          for (let n = 0; n < 3; n++) push[n]! += f[n]! * L[CURL]!;
        }
        if (L[PULL] || L[SPIN]) {
          const to = home.pos.map((c, n) => c - p[n]!) as unknown as Vec3,
            far = Math.max(1e-4, Math.hypot(...to)),
            [x, y, z] = turn(home.rot, [0, 0, 1]),
            round: Vec3 = [z * to[1] - y * to[2], x * to[2] - z * to[0], y * to[0] - x * to[1]];
          if (far < L[HOLE]! * big) S[s + 7] = 1;
          for (let n = 0; n < 3; n++) push[n]! += (to[n]! * L[PULL]! + round[n]! * L[SPIN]!) / (far * (far + 0.05));
        }
        const slow = Math.exp(-L[10]! * step);
        v = v.map((c, n) => (c + push[n]! * step) * slow) as unknown as Vec3;
        if (L[AIR]) {
          const u = wind(balls, p),
            k = 1 - Math.exp(-L[AIR]! * step);
          v = v.map((c, n) => c + (u[n]! - c) * k) as unknown as Vec3;
        }
        const was = p,
          seen = L[BOUNCE]! >= 0 && !L[BODY], // smoke and thick things do not ask the camera
          along = Math.max(1, Math.ceil((Math.hypot(...v) * step) / 0.05)); // a fast one looks more than once on its way
        p = p.map((c, n) => c + v[n]! * step) as unknown as Vec3;
        const box = strike(boxes, was, p, L[BODY]),
          ball = L[AIR] ? undefined : bump(balls, was, p, L[BODY]),
          struck = box && ball ? (ball.t < box.t ? ball : box) : (box ?? ball);
        if (struck) p = struck.pos.map((c, n) => c + struck.out[n]! * 1e-3) as unknown as Vec3; // on the wall itself, rounding could let it in
        let held: ReturnType<Hit>;
        for (let n = 1; n <= along && !held && seen && !struck; n++) held = hit(was.map((c, i) => c + ((p[i]! - c) * n) / along) as unknown as Vec3);
        if (held) p = held.pos;
        // What it hits. The floor is one more thing to hit.
        for (const h of [struck ?? held, p[1] < L[26]! ? { pos: [p[0], L[26]!, p[2]] as Vec3, out: [0, 1, 0] as Vec3 } : undefined]) {
          if (!h) continue;
          const own: Vec3 = "vel" in h ? (h as { vel: Vec3 }).vel : [0, 0, 0], // a body that comes nearer pushes it
            u = v.map((c, n) => c - own[n]!),
            into = u[0]! * h.out[0] + u[1]! * h.out[1] + u[2]! * h.out[2];
          if (h !== struck) p = h.pos;
          if (into < 0) v = u.map((c, n) => own[n]! + (c - h.out[n]! * into) * (1 - L[GRIP]!) - h.out[n]! * into * Math.max(0, L[BOUNCE]!)) as unknown as Vec3; // prettier-ignore
        }
        S.set([...p, ...v], s);
        const k = age / life,
          { size, paint } = over(L, k),
          tint = lot(seed, 5),
          to = count++ * INSTANCE;
        out.set(p, to);
        out[to + 3] = this.more * big * mix(L[4]!, L[5]!, lot(seed, 2)) * size;
        for (let n = 0; n < 3; n++) out[to + 4 + n] = mix(L[28 + n]!, L[32 + n]!, tint) * paint[n]! * L[35]!;
        out[to + 7] = L[31]! * paint[3]!;
        out.set(v, to + 8);
        out[to + 11] = mix(L[6]!, L[7]!, lot(seed, 3)) + mix(L[8]!, L[9]!, lot(seed, 4)) * age;
        out[to + 12] = k;
        out[to + 13] = lot(seed, 14);
        ids[to + 14] = at;
        out[to + 15] = life;
      }
    }
    return { data: out, count };
  }
}
/** A tail without a history: where it was follows from its speed now and from what pulls it. sim.wgsl has the same line. */
export const tail = (L: Float32Array, r: ArrayLike<number>, back: number, ago: number): Vec3 => {
  const t = Math.min(back * L[41]!, ago);
  return [r[0]! - r[8]! * t, r[1]! - r[9]! * t - (L[11]! * t * t) / 2, r[2]! - r[10]! * t];
};
const CELL = 0.1;
/** The skin as a thing to hit, as it stands now: each place is a small plate. Make a new one for each picture. */
export function hits({ spots, group }: Skin): Hit {
  const cells = new Map<number, number[]>(),
    key = (x: number, y: number, z: number) =>
      (Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512,
    plates: number[] = [];
  for (let o = 0; o < spots.length; o += SPOT) {
    const m = group(spots[o + 9]!);
    if (!m) continue;
    const row = (k: number, from: number, w: number) =>
        m[k]! * spots[from]! + m[k + 4]! * spots[from + 1]! + m[k + 8]! * spots[from + 2]! + m[k + 12]! * w,
      n = plates.length;
    plates.push(row(0, o, 1), row(1, o, 1), row(2, o, 1), row(0, o + 3, 0), row(1, o + 3, 0), row(2, o + 3, 0));
    const all = new Set<number>();
    for (let c = 0; c < 8; c++)
      all.add(key(plates[n]! + (c & 1 ? 0.05 : -0.05), plates[n + 1]! + (c & 2 ? 0.05 : -0.05), plates[n + 2]! + (c & 4 ? 0.05 : -0.05)));
    for (const c of all) cells.get(c)?.push(n) ?? cells.set(c, [n]);
  }
  return (p) => {
    let best = -1,
      least = 0.0036; // 6 cm
    for (const n of cells.get(key(...(p as [number, number, number]))) ?? []) {
      const far = (p[0] - plates[n]!) ** 2 + (p[1] - plates[n + 1]!) ** 2 + (p[2] - plates[n + 2]!) ** 2;
      if (far < least) [best, least] = [n, far];
    }
    if (best < 0) return undefined;
    const out = plates.slice(best + 3, best + 6) as unknown as Vec3,
      deep = (p[0] - plates[best]!) * out[0] + (p[1] - plates[best + 1]!) * out[1] + (p[2] - plates[best + 2]!) * out[2];
    return deep < 0 ? { pos: p.map((v, i) => v - out[i]! * deep) as unknown as Vec3, out } : undefined;
  };
}
