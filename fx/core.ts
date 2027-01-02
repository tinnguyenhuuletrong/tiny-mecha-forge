// What is born when, and where it is at any moment. No graphics in here: this is the reference that every port must match.
//
//   recipe --pack()--> 204 numbers for each layer --+
//                                                   +--> look(layer, record, now) --> one Instance, 16 numbers
//   Player --> 16 numbers for each birth -----------+
//
// A particle has no memory. Where it is follows from its birth record and its age, so nothing is stored or stepped:
// it is the same at 30 and at 144 pictures a second, and any moment can be asked for.
import { type Curve, type Effect, FACES, LOOKS, type Layer, MESHES, SHAPES, type Value, type Vec3, mostAlive } from "./format.ts";

/** Time is a whole number of these in a second, and may wrap: a clock in floats gets coarse after an hour. */
export const TICKS = 65536;
const STEPS = 32,
  /** Where the curves start in a packed layer: colour and alpha first, then size. */
  OVER = 44,
  SIZES = OVER + STEPS * 4,
  DEG = Math.PI / 180;
/** Numbers in a packed layer, in a birth record and in an Instance. The same in motion.wgsl. */
export const LAYER = OVER + STEPS * 5,
  RECORD = 16,
  INSTANCE = 16;
export interface Pose {
  pos: Vec3;
  /** x, y, z, w. It turns +z to where the emitter points. */
  rot: readonly [number, number, number, number];
  /** 2: all of it twice as big and twice as far. */
  scale?: number;
}

// ---- Pack ----
/** "#rrggbb" as light. */
export const linear = (hex: string) =>
  [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
const pair = (v: Value = 0): readonly [number, number] => (typeof v === "number" ? [v, v] : v);
/** A curve at a moment. */
export const along = (c: Curve, k: number) => {
  const i = c.findIndex(([at]) => at >= k);
  if (i <= 0) return i ? c.at(-1)![1] : c[0]![1];
  const [a, x] = c[i - 1]!,
    [b, y] = c[i]!;
  return b === a ? y : x + ((y - x) * (k - a)) / (b - a);
};
/** A layer as plain numbers: 11 rows of 4, then colour over life (32 rows), then size over life (8 rows). */
export function pack(l: Layer): Float32Array {
  const out = new Float32Array(LAYER),
    { from, move = {}, draw } = l,
    angles = pair(l.angle),
    spins = pair(l.spin),
    [first, second] = typeof l.color === "string" ? [l.color, l.color] : (l.color ?? ["#ffffff", "#ffffff"]),
    a = linear(first),
    b = linear(second);
  out.set([
    ...pair(l.life),
    ...pair(l.speed),
    ...[...pair(l.size), angles[0] * DEG, angles[1] * DEG],
    ...[spins[0] * DEG, spins[1] * DEG, move.drag ?? 0, move.gravity ?? 0],
    ...[...(move.wind ?? [0, 0, 0]), move.inherit ?? 0],
    ...[SHAPES.indexOf(from?.shape ?? "point"), from?.radius ?? 0, Math.cos((from?.angle ?? 0) * DEG), from?.fill === "surface" ? 1 : 0],
    ...[...(from?.size ?? [0, 0, 0]), (move.orbit ?? 0) * DEG],
    ...[move.wave?.size ?? 0, (move.wave?.speed ?? 0) * Math.PI * 2, move.floor ?? -1e9, l.space === "local" ? 1 : 0],
    ...[...a, l.alpha ?? 1],
    ...[...b, l.glow ?? 1],
    ...("blend" in draw && draw.blend === "add" ? [1] : [0]),
    ...("soft" in draw ? [draw.soft ?? 0] : [0]),
    ...("stretch" in draw ? [draw.stretch ?? 0] : [0]),
    FACES.indexOf(("face" in draw && draw.face) || "camera"),
    ...["look" in draw ? LOOKS.indexOf(draw.look) : 0, "long" in draw ? draw.long : 0, from?.even ? 1 : 0, 0],
  ]);
  for (let i = 0; i < STEPS; i++) {
    const k = i / (STEPS - 1),
      g = l.colorOverLife?.map(([at, c]) => [at, linear(c)] as const);
    for (let j = 0; j < 3; j++) out[OVER + i * 4 + j] = g ? along(g.map(([at, c]) => [at, c[j]!]), k) : 1; // prettier-ignore
    out[OVER + i * 4 + 3] = along(l.alphaOverLife ?? [[0, 1]], k);
    out[SIZES + i] = along(l.sizeOverLife ?? [[0, 1]], k);
  }
  return out;
}

// ---- Chance: whole numbers only, so it is the same on every chip ----
export const hash = (n: number) => {
  const v = (Math.imul(n, 747796405) + 2891336453) >>> 0,
    w = Math.imul((v >>> ((v >>> 28) + 4)) ^ v, 277803737) >>> 0;
  return ((w >>> 22) ^ w) >>> 0;
};
/** The nth lot of a particle, 0 to 1. */
export const lot = (seed: number, n: number) => (hash((seed + Math.imul(n, 0x9e3779b9)) >>> 0) >>> 8) / 2 ** 24;

export const turn = ([x, y, z, w]: ArrayLike<number> & Iterable<number>, v: Vec3): Vec3 => {
  const [a, b, c] = v,
    tx = 2 * (y! * c - z! * b),
    ty = 2 * (z! * a - x! * c),
    tz = 2 * (x! * b - y! * a);
  return [a + w! * tx + y! * tz - z! * ty, b + w! * ty + z! * tx - x! * tz, c + w! * tz + x! * ty - y! * tx];
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cross = ([a, b, c]: Vec3, [x, y, z]: Vec3): Vec3 => [b * z - c * y, c * x - a * z, a * y - b * x];
/** One turn after another: first b, then a. */
const times = ([a, b, c, d]: Pose["rot"], [x, y, z, w]: Pose["rot"]): Pose["rot"] => [
  d * x + a * w + b * z - c * y,
  d * y - a * z + b * w + c * x,
  d * z + a * y - b * x + c * w,
  d * w - a * x - b * y - c * z,
];

/** The curves of a layer at a share of life: times what it was born with. */
export function over(L: Float32Array, k: number): { size: number; paint: readonly number[] } {
  const f = k * (STEPS - 1),
    i = Math.min(STEPS - 2, Math.floor(f)),
    at = (from: number, step: number) => mix(L[from + i * step]!, L[from + (i + 1) * step]!, f - i);
  return { size: at(SIZES, 1), paint: [0, 1, 2, 3].map((j) => at(OVER + j, 4)) };
}
/**
 * Where a particle is at an age, how fast, and its look. The one function to port: motion.wgsl has the same lines.
 * Writes an Instance: pos 3, size; colour 4; velocity 3, angle; share of life, lot, number of its record, life.
 * `pose` is where the emitter is now: a local layer moves with it. False: not born yet, or gone.
 */
export function look(
  L: Float32Array,
  rec: Float32Array,
  at: number,
  now: number,
  pose: (slot: number) => Pose,
  out: Float32Array,
  to = 0,
  move: typeof motion = motion,
): boolean {
  const o = at * RECORD,
    bits = new Int32Array(rec.buffer, rec.byteOffset + o * 4, RECORD),
    seed = bits[11]! >>> 0,
    age = ((now - bits[3]!) | 0) / TICKS,
    life = mix(L[0]!, L[1]!, lot(seed, 0));
  if (age < 0 || age >= life) return false;
  const home: Pose = L[27]
      ? pose(bits[13]!)
      : { pos: [rec[o]!, rec[o + 1]!, rec[o + 2]!], rot: rec.subarray(o + 4, o + 8) as unknown as Pose["rot"], scale: rec[o + 12]! },
    { pos, vel } = move(L, seed, age, home, [rec[o + 8]!, rec[o + 9]!, rec[o + 10]!], rec[o + 15]!),
    k = age / life,
    { size, paint } = over(L, k),
    tint = lot(seed, 5);
  out.set(pos, to);
  out[to + 3] = (home.scale ?? 1) * mix(L[4]!, L[5]!, lot(seed, 2)) * size;
  for (let j = 0; j < 3; j++) out[to + 4 + j] = mix(L[28 + j]!, L[32 + j]!, tint) * paint[j]! * L[35]!;
  out[to + 7] = L[31]! * paint[3]!;
  out.set(vel, to + 8);
  out[to + 11] = mix(L[6]!, L[7]!, lot(seed, 3)) + mix(L[8]!, L[9]!, lot(seed, 4)) * age;
  out[to + 12] = k;
  out[to + 13] = lot(seed, 14);
  new Uint32Array(out.buffer, out.byteOffset)[to + 14] = at;
  out[to + 15] = life;
  return true;
}
/** Thrown, pulled, slowed, swayed: added up in one step for any age. `round`: where on the circle it is born, 0 to 1. */
export function motion(L: Float32Array, seed: number, t: number, home: Pose, carried: Vec3, round: number): { pos: Vec3; vel: Vec3 } {
  // Born: a place and a way, before the emitter is turned.
  const shape = L[16]!,
    radius = L[17]!,
    a = round * Math.PI * 2,
    u = lot(seed, 7),
    v = lot(seed, 8),
    speed = mix(L[2]!, L[3]!, lot(seed, 1));
  let born: Vec3 = [0, 0, 0],
    way: Vec3;
  if (shape < 2) {
    const z = 1 - 2 * u,
      r = Math.sqrt(Math.max(0, 1 - z * z)),
      far = shape === 1 ? radius * (L[19] ? 1 : Math.cbrt(v)) : 0;
    way = [r * Math.cos(a), r * Math.sin(a), z];
    born = [way[0] * far, way[1] * far, way[2] * far];
  } else if (shape === 2) {
    const z = mix(1, L[18]!, u),
      r = Math.sqrt(Math.max(0, 1 - z * z)),
      far = radius * (L[19] ? 1 : Math.sqrt(v));
    way = [r * Math.cos(a), r * Math.sin(a), z];
    born = [Math.cos(a) * far, Math.sin(a) * far, 0];
  } else if (shape === 3) {
    way = [Math.cos(a), Math.sin(a), 0];
    born = [way[0] * radius, way[1] * radius, 0];
  } else {
    way = [0, 0, 1];
    born = [(round - 0.5) * L[20]!, (u - 0.5) * L[21]!, (v - 0.5) * L[22]!];
  }
  // Drag: `glide` is how far a speed of 1 has come, `fall` how far a pull of 1 has.
  const drag = L[10]!,
    kt = drag * t,
    slow = Math.exp(-kt),
    glide = kt < 0.02 ? t * (1 - kt / 2) : (1 - slow) / drag,
    fall = kt < 0.02 ? (t * t * (1 - kt / 3)) / 2 : (t - glide) / drag,
    w = L[23]!,
    c = Math.cos(w * t),
    s = Math.sin(w * t),
    spun = ([x, y, z]: Vec3): Vec3 => [x * c - y * s, x * s + y * c, z],
    place = spun([born[0] + way[0] * speed * glide, born[1] + way[1] * speed * glide, born[2] + way[2] * speed * glide]),
    fast = spun([way[0] * speed * slow, way[1] * speed * slow, way[2] * speed * slow]),
    p = turn(home.rot, place),
    q = turn(home.rot, [fast[0] - w * place[1], fast[1] + w * place[0], fast[2]]),
    pull = [L[12]!, L[13]! - L[11]!, L[14]!],
    big = home.scale ?? 1,
    pos = [0, 0, 0],
    vel = [0, 0, 0];
  for (let j = 0; j < 3; j++) {
    const phase = lot(seed, 11 + j) * Math.PI * 2,
      speedy = L[25]! * (1 + 0.3 * j);
    pos[j] =
      home.pos[j]! + carried[j]! * L[15]! * glide + big * (p[j]! + pull[j]! * fall + L[24]! * (Math.sin(phase + speedy * t) - Math.sin(phase)));
    vel[j] = carried[j]! * L[15]! * slow + big * (q[j]! + pull[j]! * glide + L[24]! * speedy * Math.cos(phase + speedy * t));
  }
  if (pos[1]! < L[26]!) {
    pos[1] = L[26]!;
    vel[1] = 0;
  }
  return { pos: pos as unknown as Vec3, vel: vel as unknown as Vec3 };
}

/**
 * One edge of a ribbon: where the blade was when that record was born, and what is left of it. The sheet goes from the edge of
 * each living record to that of the one before it. `ribbon` in draw.wgsl has the same lines.
 */
export function edge(L: Float32Array, rec: Float32Array, at: number, now: number): { tip: Vec3; end: Vec3; k: number; paint: readonly number[] } {
  const o = at * RECORD,
    bits = new Int32Array(rec.buffer, rec.byteOffset + o * 4, RECORD),
    rot = rec.subarray(o + 4, o + 8) as unknown as Pose["rot"],
    scale = rec[o + 12]!,
    age = Math.min(((now - bits[3]!) | 0) / TICKS, L[0]!), // the last edge is as old as it can be
    k = age / L[0]!,
    { size, paint } = over(L, k),
    { pos } = motion(L, bits[11]! >>> 0, age, { pos: [rec[o]!, rec[o + 1]!, rec[o + 2]!], rot, scale }, [rec[o + 8]!, rec[o + 9]!, rec[o + 10]!], 0),
    z = turn(rot, [0, 0, scale * L[4]!]),
    far = (d: number) => pos.map((v, j) => v + z[j]! * d) as unknown as Vec3;
  return { tip: far(1), end: far(1 - 2 * size), k, paint }; // it shrinks towards its tip
}
/** Which record a sheet goes back to: the one before it, or itself, and then there is nothing to draw. */
export const before = (rec: Float32Array, at: number): number => {
  const bits = new Int32Array(rec.buffer, rec.byteOffset),
    b = bits[at * RECORD + 14]!,
    older = ((bits[at * RECORD + 3]! - bits[b * RECORD + 3]!) | 0) >= 0;
  return older && bits[at * RECORD + 13] === bits[b * RECORD + 13] ? b : at; // if not, its place in the ring has a new owner
};

// ---- Play ----
/** What a batch is, so that a game knows what it may draw in another way. `layer`: its place in the effect. */
export interface Of {
  effect: string;
  layer: number;
  look: (typeof LOOKS)[number] | (typeof MESHES)[number] | "trail" | "ribbon" | "light";
}
export const lookOf = (d: Layer["draw"]): Of["look"] => (d.as === "sprite" ? d.look : d.as === "mesh" ? d.mesh : d.as);

/**
 * What an optional part does with one layer: fx/extra is one. The engine asks here and knows nothing about it, and without a part it
 * is the plain engine, number for number.
 */
export interface Part {
  /** They go behind the numbers of the layer. */
  numbers: readonly number[];
  look: typeof look;
  motion: typeof motion;
  /** Its numbers are so large that there is room for so many plays at once and no more. Then the oldest particles go. */
  plays?: number;
  /** The last word on a birth: another place, its own numbers in the record, or null: it is not born. `since`: seconds from the start of its play. `n`: the how many-th of its layer. */
  born?(at: Pose, seed: number, since: number, n: number): { pose: Pose; carried?: Vec3; stamp?: number } | null;
}
export type Parts = (layer: Layer, effect: Effect) => Part | undefined;

/** All particles of one layer, of every play of its effect: a ring of birth records. One batch is one draw call. */
export class Batch {
  readonly of: Of;
  readonly packed: Float32Array;
  readonly records: Float32Array;
  readonly room: number;
  /** When it gives birth, in 32-bit numbers: the .fxpack file has the same, so no port is one particle ahead. */
  readonly spawn: { at: number; count: number; rate: number; long: number; every: number };
  readonly part?: Part;
  readonly plays: number;
  /** Births so far, and how many of those are gone for good. The live ones are between, modulo `room`. */
  head = 0;
  tail = 0;
  private readonly ends: Float64Array;
  constructor(
    readonly effect: Effect,
    readonly layer: Layer,
    readonly index: number,
    plays: number,
    parts?: Parts,
  ) {
    this.part = parts?.(layer, effect);
    this.of = { effect: effect.name, layer: index, look: lookOf(layer.draw) };
    this.packed = this.part ? new Float32Array([...pack(layer), ...this.part.numbers]) : pack(layer);
    const { at = 0, count = 0, rate = 0, long = Infinity } = layer.spawn,
      f32 = Math.fround,
      off = layer.extra?.only && !this.part; // it says itself that it is nothing without its extra
    this.spawn = {
      at: f32(at),
      count: off ? 0 : count,
      rate: off ? 0 : f32(rate),
      long: f32(effect.loop ? 1e9 : Math.min(long, Math.max(0, effect.duration - at))),
      every: f32(effect.duration),
    };
    this.plays = Math.min(plays, this.part?.plays ?? plays);
    this.room = Math.max(1, mostAlive(effect, layer) * this.plays);
    this.records = new Float32Array(this.room * RECORD);
    this.ends = new Float64Array(this.room);
  }
  life = (seed: number) => mix(this.packed[0]!, this.packed[1]!, lot(seed, 0));
  /** `before`: the one born before it in the same play. The answer is its own place, for the next one. */
  add(birth: number, seed: number, { pos, rot, scale = 1 }: Pose, carried: Vec3, slot: number, round: number, before?: number): number {
    const i = this.head++ % this.room,
      o = i * RECORD,
      bits = new Int32Array(this.records.buffer);
    this.records.set([...pos, 0, ...rot, ...carried, 0, scale, 0, 0, round], o);
    bits[o + 3] = Math.round(birth * TICKS) | 0;
    bits[o + 11] = seed | 0;
    bits[o + 13] = slot;
    bits[o + 14] = before ?? i;
    this.ends[i] = birth + this.life(seed);
    if (this.head - this.tail > this.room) this.tail = this.head - this.room; // full: the oldest goes
    return i;
  }
  tidy(now: number) {
    while (this.tail < this.head && this.ends[this.tail % this.room]! <= now) this.tail++;
  }
}

/** One effect that plays now. Move it by changing `pose`. */
export interface Play {
  pose: Pose;
  /** No more births. What lives goes on to its end. */
  stop: () => void;
}
export interface Playing extends Play {
  effect: Effect;
  start: number;
  end: number;
  seed: number;
  slot: number;
  was: Pose;
  /** The way of the last step, and how long that was. */
  gone?: Way;
  took: number;
  /** Of each layer: how many are born, and where the last one is in the ring. */
  born: number[];
  last: (number | undefined)[];
}
export interface Lamp {
  pos: Vec3;
  color: Vec3;
  /** How far it shines, in metres. */
  reach: number;
}

/** A layer with fewer in one play is a flash or a ring: without it the effect is gone. */
const MANY = 8;
/** Starts effects and writes down the births. Give it to a renderer, or read `instances` yourself. */
export class Player {
  now = 0;
  readonly batches: Batch[] = [];
  /** Where each play is now, by slot. For local layers. */
  readonly poses: Pose[];
  private readonly live: Playing[] = [];
  /** What plays now: from when, until when, and where. */
  get playing(): readonly Readonly<Playing>[] {
    return this.live;
  }
  /** From when on each slot is free again: its play is over, and so is the last particle that moves with it. */
  private readonly free: number[];
  /** 0 to 1: this share of the particles, in layers with many of them. Those that are there are the same as with 1. */
  share = 1;
  private count = 0;
  constructor(
    private readonly plays = 16,
    private readonly parts?: Parts,
  ) {
    this.poses = Array.from({ length: plays * 4 }, () => ({ pos: [0, 0, 0], rot: [0, 0, 0, 1] }));
    this.free = this.poses.map(() => 0);
  }
  get ticks() {
    return Math.round(this.now * TICKS) | 0;
  }
  private of(effect: Effect): Batch[] {
    const own = this.batches.filter((b) => b.effect === effect);
    if (own.length) return own;
    const made = effect.layers.map((l, i) => new Batch(effect, l, i, this.plays, this.parts));
    this.batches.push(...made);
    return made;
  }
  play(effect: Effect, pose: Pose, seed = this.count): Play {
    this.of(effect);
    // The first that is free. If none is, the one that will be soonest.
    const slot = this.free.reduce((best, at, i) => (at < this.free[best]! && this.free[best]! > this.now ? i : best), 0);
    this.free[slot] = Infinity;
    const p: Playing = {
      effect,
      pose,
      was: pose,
      took: 0,
      seed: hash(seed),
      start: this.now,
      end: effect.loop ? Infinity : this.now + Math.fround(effect.duration),
      slot,
      born: effect.layers.map(() => 0),
      last: [],
      stop: () => (p.end = Math.min(p.end, this.now)),
    };
    this.count++;
    this.live.push(p);
    this.births(p, this.now, this.now); // what comes at 0 is there in the first picture
    return p;
  }
  step(dt: number) {
    if (!(dt > 0 && dt < Infinity)) return; // a clock that stands still, runs back, or is no number
    const before = this.now;
    this.now += dt;
    for (const p of [...this.live]) {
      this.births(p, before, this.now);
      p.was = p.pose;
      if (p.end >= this.now) continue;
      this.live.splice(this.live.indexOf(p), 1);
      this.free[p.slot] = p.end + Math.max(...this.of(p.effect).map((b) => b.packed[1]!));
    }
    for (const b of this.batches) b.tidy(this.now);
  }
  /** Each birth has its exact moment and place, also between two pictures. */
  private births(p: Playing, before: number, now: number) {
    const { effect, start } = p;
    this.poses[p.slot] = p.pose;
    const step = now - before,
      arc = between(p.was, p.pose),
      way = p.gone && step ? rounded(p.gone, step / p.took, arc) : arc,
      batches = this.of(effect);
    if (step) [p.gone, p.took] = [arc, step];
    effect.layers.forEach((l, i) => {
      if (l.spawn.onDeathOf) return;
      const { at, count, rate, long, every } = batches[i]!.spawn;
      const due = (t: number) => {
        // how many are born up to and with this moment
        const run = t - start - at;
        if (run < 0) return 0;
        if (rate) return Math.floor(Math.min(run, long) * rate) + 1;
        return (effect.loop ? Math.floor(run / every) + 1 : 1) * count;
      };
      const all = due(Math.min(now, p.end));
      for (; p.born[i]! < all; p.born[i]!++) {
        const n = p.born[i]!,
          birth = start + at + (rate ? n / rate : Math.floor(n / count) * every),
          share = step ? Math.min(1, Math.max(0, (birth - before) / step)) : 1,
          { pose, moved } = way(share),
          carried = (step ? moved.map((v) => v / step) : [0, 0, 0]) as unknown as Vec3;
        p.last[i] = this.bear(batches, i, birth, start, hash((p.seed + Math.imul(i + 1, 7919) + n) >>> 0), pose, carried, p.slot, n, p.last[i]);
      }
    });
  }
  private bear(
    batches: Batch[],
    i: number,
    birth: number,
    start: number,
    seed: number,
    pose: Pose,
    carried: Vec3,
    slot: number,
    n: number,
    before?: number,
  ): number | undefined {
    const b = batches[i]!,
      { count } = b.spawn;
    if (this.share < 1 && b.room > MANY * b.plays && b.of.look !== "ribbon" && lot(seed, 15) >= this.share) return before;
    const round = b.packed[42] ? (n % count) / Math.max(1, count) : lot(seed, 6),
      mine = b.part?.born?.(pose, seed, birth - start, n);
    if (mine === null) return before;
    if (mine) ({ pose, carried = carried } = mine);
    const own = b.add(birth, seed, pose, carried, slot, round, mine?.stamp ?? before);
    // Where it dies is known today, so its children are written down today, for later.
    batches.forEach((child, j) => {
      if (child.layer.spawn.onDeathOf !== b.layer.name) return;
      const life = b.life(seed),
        { pos, vel } = (b.part?.motion ?? motion)(b.packed, seed, life, pose, carried, round);
      for (let n = 0; n < child.spawn.count; n++) this.bear(batches, j, birth + life, start, hash((seed + Math.imul(n + 1, 104729)) >>> 0), { ...pose, pos }, vel, slot, n); // prettier-ignore
    });
    return own;
  }
  /** Every living particle of a layer, worked out here: for engines without compute shaders, for tests, and for lamps. */
  instances(b: Batch, out: Float32Array<ArrayBufferLike> = new Float32Array((b.head - b.tail) * INSTANCE)): { data: Float32Array; count: number } {
    let count = 0;
    for (let i = b.tail; i < b.head; i++)
      if ((b.part?.look ?? look)(b.packed, b.records, i % b.room, this.ticks, (s) => this.poses[s]!, out, count * INSTANCE)) count++;
    return { data: out, count };
  }
  lamps(): Lamp[] {
    return this.batches
      .filter((b) => b.layer.draw.as === "light")
      .flatMap((b) => {
        const { data, count } = this.instances(b);
        return Array.from({ length: count }, (_, i) => lampOf(data.subarray(i * INSTANCE)));
      });
  }
}
/** What a lamp of the game needs, out of an Instance. */
export const lampOf = (d: Float32Array): Lamp => ({
  pos: [d[0]!, d[1]!, d[2]!],
  color: [d[4]! * d[7]!, d[5]! * d[7]!, d[6]! * d[7]!],
  reach: d[3]!,
});
type Way = (share: number) => { pose: Pose; moved: Vec3 };
/**
 * No corner between two steps: it leaves the way it came, and bends into the new arc. If it is suddenly slow, fast, or somewhere
 * else, the corner stays. `longer`: this step over the last one.
 */
function rounded(last: Way, longer: number, arc: Way): Way {
  const a = last(1).moved.map((v) => v * longer),
    b = arc(0).moved,
    dot = (x: readonly number[], y: readonly number[]) => x.reduce((sum, v, i) => sum + v * y[i]!, 0),
    alike = Math.min(1, Math.max(0, dot(a, b) / Math.max(dot(a, a), dot(b, b), 1e-12)));
  return (t) => {
    const { pose, moved } = arc(t),
      old = last(1 + t * longer),
      w = alike * (1 - t) * (1 - t) * (1 + 2 * t),
      side = pose.rot.reduce((sum, v, i) => sum + v * old.pose.rot[i]!, 0) < 0 ? -1 : 1,
      rot = pose.rot.map((v, i) => mix(v, old.pose.rot[i]! * side, w)),
      long = Math.hypot(...rot);
    return {
      pose: {
        ...pose,
        pos: pose.pos.map((v, i) => mix(v, old.pose.pos[i]!, w)) as unknown as Vec3,
        rot: rot.map((v) => v / long) as unknown as Pose["rot"],
      },
      moved: moved.map((v, i) => mix(v, old.moved[i]! * longer, w)) as unknown as Vec3,
    };
  };
}
/**
 * The way from a to b, at any share of it. A blade goes round, not straight on: what turns while it moves turns round a
 * hinge, and where that is follows from the two poses. `moved` is its speed: the way it would go in this whole step.
 */
function between(a: Pose, b: Pose): Way {
  const q = times(b.rot, [-a.rot[0], -a.rot[1], -a.rot[2], a.rot[3]]),
    side = q[3] < 0 ? -1 : 1, // the short way round
    sin = Math.hypot(q[0], q[1], q[2]),
    angle = 2 * Math.atan2(sin, q[3] * side),
    d = b.pos.map((v, i) => v - a.pos[i]!) as unknown as Vec3;
  if (angle < 0.01) return (t) => ({ pose: { ...b, pos: a.pos.map((v, i) => v + d[i]! * t) as unknown as Vec3 }, moved: d });
  const n = [q[0], q[1], q[2]].map((v) => (v * side) / sin) as unknown as Vec3,
    slide = d.reduce((sum, v, i) => sum + v * n[i]!, 0),
    flat = d.map((v, i) => v - slide * n[i]!) as unknown as Vec3,
    cot = 1 / Math.tan(angle / 2),
    up = cross(n, flat),
    arm = flat.map((v, i) => -(v + cot * up[i]!) / 2) as unknown as Vec3, // from the hinge to a
    out = cross(n, arm);
  return (t) => {
    const [c, s, h] = [Math.cos(t * angle), Math.sin(t * angle), Math.sin((t * angle) / 2)];
    return {
      pose: {
        ...b,
        pos: a.pos.map((v, i) => v + arm[i]! * (c - 1) + out[i]! * s + slide * t * n[i]!) as unknown as Vec3,
        rot: times([n[0] * h, n[1] * h, n[2] * h, Math.cos((t * angle) / 2)], a.rot),
      },
      moved: n.map((v, i) => angle * (out[i]! * c - arm[i]! * s) + slide * v) as unknown as Vec3,
    };
  };
}
/** An emitter at a place that points along a way. */
export function aimed(pos: Vec3, way: Vec3): Pose {
  const long = Math.hypot(...way);
  if (!long) return { pos, rot: [0, 0, 0, 1] };
  const [x, y, z] = way.map((v) => v / long) as unknown as Vec3;
  if (z < -0.9999) return { pos, rot: [0, 1, 0, 0] };
  const w = Math.sqrt((1 + z) / 2);
  return { pos, rot: [-y / (2 * w), x / (2 * w), 0, w] };
}
