// The experiments, as a part that an engine can have or not: new Player(24, extra). The plain engine does not know them.
//
//   from: "skin"    a birth on the body         changes the birth record only, so every shader draws it as it is
//   from: "target", a birth somewhere else      only the record, too. The game says who is meant: `targets` of the pose
//   over, run
//   back, swirl,    another way through the air  motion() here and in motion.wgsl
//   seek
//   paint           the colour of the armour     look() here and in motion.wgsl
//   bolt, bend      more ways to draw            draw.wgsl, one pipeline each
//   cloud, shield,  a volume, a ball,
//   gate            a hole in the air            volume.wgsl, one pipeline
//   mark, beam      a burn, a line of light      volume.wgsl and draw.wgsl, one pipeline each
//   sim             a memory                     sim.ts and sim.wgsl, who moves the air: air.ts, and what stands there: solids.ts
//   sweep           a line over the body         numbers for the shader of the game, like a lamp
//
// All but sim have no memory: where a particle is follows from its birth record and its age, also in a swirl and backwards.
import { type Parts, type Player, type Playing, LAYER, RECORD, aimed, along, linear, look, lot, mix, motion, turn } from "../core.ts";
import type { Effect, Layer, Vec3 } from "../format.ts";
import { type Skin, type Skinned, facing, pick, tall } from "./skin.ts";

/** Where each number is, behind the 204 of the plain layer. */
const BACK = LAYER,
  PAINT = LAYER + 1,
  SWIRL = LAYER + 2,
  WIDE = LAYER + 3,
  DRIFT = LAYER + 4;
export const PUSH = LAYER + 5;
const SEEK = LAYER + 6;
/** Of extra.sim, and of the clouds and shields. */
export const MANY = LAYER + 8,
  FIRE = LAYER + 18,
  CELLS = LAYER + 19,
  AIR = LAYER + 20,
  HEAT = LAYER + 21,
  BODY = LAYER + 22,
  BLOW = LAYER + 23;
const numbers = ({ spawn, life, extra: { back, paint, swirl, sim, draw, blow, seek } = {} }: Layer) => [
  ...[back ? 1 : 0, paint ? 1 : 0, swirl?.size ?? 0, swirl?.wide ?? 1],
  ...[swirl?.drift ?? 0, draw?.as === "bend" ? draw.push : 0, seek ? 1 : 0, 0],
  ...[
    sim?.many ?? 0,
    sim?.bounce ?? (sim?.air ? -1 : 0.4),
    sim?.grip ?? 0.1,
    spawn.rate ? Math.min(1 / spawn.rate, (typeof life === "number" ? life : life[0]) / 2) : 0,
  ], // those of one birth come one after another, until the next
  ...[sim?.curl?.push ?? 0, sim?.curl?.wide ?? 1, sim?.curl?.drift ?? 0, sim?.pull?.force ?? 0],
  ...[sim?.pull?.spin ?? 0, sim?.pull?.hole ?? 0, draw?.as === "cloud" ? (draw.fire ?? 0) : 0, draw?.as === "shield" ? (draw.cells ?? 5) : 0],
  ...[sim?.air ?? 0, draw?.as === "mark" ? (draw.heat ?? 0) : draw?.as === "beam" ? (draw.heat ?? 1) : 0, sim?.body ?? 0, blow ?? 0],
];

/** A flow that never piles up: what comes in goes out (an ABC flow, twice, the second one finer). */
export function flow([x, y, z]: Vec3): Vec3 {
  const { sin, cos } = Math,
    abc = (a: number, b: number, c: number) => [sin(c) + cos(b), sin(a) + cos(c), sin(b) + cos(a)],
    big = abc(x, y, z),
    fine = abc(x * 2.17 + 5.2, y * 2.17 + 1.3, z * 2.17 + 8.1);
  return big.map((v, i) => v + fine[i]! * 0.5) as unknown as Vec3;
}
/** motion() of core.ts, backwards if asked, carried by the flow, and on the way to where it must land: the more, the older it is. */
export const moved: typeof motion = (L, seed, t, home, carried, round) => {
  const life = mix(L[0]!, L[1]!, lot(seed, 0)),
    size = L[SWIRL]! * (home.scale ?? 1),
    seeks = L[SEEK]!,
    at = (t: number) => {
      const own = L[BACK] ? life - t : t, // so it leaves its place slowly, and comes back to the very same one
        m = motion(L, seed, own, home, seeks ? [0, 0, 0] : carried, round),
        near = seeks * (own / life) ** 2,
        far = size * (1 - Math.exp(-4 * own)),
        k = (Math.PI * 2) / L[WIDE]!,
        f = size ? flow([m.pos[0] * k, (m.pos[1] - L[DRIFT]! * own) * k, m.pos[2] * k]) : [0, 0, 0];
      return { pos: m.pos.map((v, i) => mix(v + far * f[i]!, home.pos[i]! + carried[i]!, near)) as unknown as Vec3, vel: m.vel };
    },
    now = at(t);
  if (!size && !seeks) return L[BACK] ? { pos: now.pos, vel: now.vel.map((v) => -v) as unknown as Vec3 } : now;
  const next = at(t + 1 / 64); // its speed is measured
  return { pos: now.pos, vel: next.pos.map((v, i) => (v - now.pos[i]!) * 64) as unknown as Vec3 };
};
/** look() of core.ts, times the paint of the skin. */
export const seen: typeof look = (L, rec, at, now, pose, out, to = 0) => {
  if (!look(L, rec, at, now, pose, out, to, moved)) return false;
  if (L[PAINT]) {
    const paint = new Uint32Array(rec.buffer, rec.byteOffset)[at * RECORD + 14]!;
    for (let i = 0; i < 3; i++) out[to + 4 + i]! *= (((paint >>> (i * 8)) & 255) / 255) ** 2;
  }
  return true;
};
/** Eight bits for each colour. The root of it, so that dark ones keep their steps. */
const stamp = (paint: Vec3) => paint.reduce((sum, v, i) => sum + (Math.round(Math.sqrt(Math.min(1, Math.max(0, v))) * 255) << (i * 8)), 0) >>> 0;

/** The height of the line, 0 to 1, so many seconds after the start. */
export const lineAt = ({ extra, duration, loop }: Effect, since: number) => {
  const k = since / (duration || 1);
  return along(extra!.sweep!.path, loop ? k % 1 : Math.min(1, k));
};
const reachOf = ({ reach = Infinity }: Skinned, turn = 0) => (typeof reach === "number" ? reach : reach(turn));
/** Give it to a Player. */
export const extra: Parts = (layer, effect) => {
  const x = layer.extra;
  if (!x) return undefined;
  let body: { skin: Skin; since: number; tall: [number, number] } | undefined;
  /** How much of its time to give birth is over. */
  const { at: first = 0, long = Infinity, rate } = layer.spawn,
    share = (since: number, seed: number) => (rate ? Math.min(1, (since - first) / Math.min(long, effect.duration - first)) : lot(seed, 16)),
    /** The first one born goes to the nearest target, the next one to the next. What starts later starts with the next target, and layers that start together go together. */
    wave = [...new Set(effect.layers.map((l) => l.spawn.at ?? 0))].sort((a, b) => a - b).indexOf(first),
    /** What the game says beside the emitter: who is meant, and how high it starts. */
    placed = (at: Skinned, seed: number, since: number, n: number): { at: Skinned; carried?: Vec3 } | null => {
      const { targets = [], scale = 1 } = at,
        ahead = (far: number) => turn(at.rot, [0, 0, far * scale]),
        one = targets[(n + wave) % targets.length];
      let { pos } = at,
        carried: Vec3 | undefined;
      if (x.draw?.as === "bolt" && x.from === "target") {
        // From him to the first, and a moment later on to the next: all that are there by now shine.
        const k = Math.floor(lot(seed, 17) * Math.min(targets.length, 1 + Math.floor((since - first) / JUMP)));
        if (k) pos = targets[k - 1]!;
        carried = targets.length ? less(targets[k]!, pos) : ahead(x.draw.long);
      } else if (x.from === "target") pos = one ?? pos;
      if (x.run) {
        const [a, , c] = ahead(1),
          way = Math.atan2(a, c) + ((x.run.turn ?? 0) * Math.PI) / 180,
          far = share(since, seed) * x.run.long * scale,
          side = (lot(seed, 18) - 0.5) * (x.run.wide ?? 0) * scale;
        if (far > reachOf(at, x.run.turn)) return null; // a wall stands there
        const [s, k] = [Math.sin(way), Math.cos(way)];
        pos = [pos[0] + s * far + k * side, pos[1], pos[2] + k * far - s * side];
      }
      if (x.over !== undefined) pos = [pos[0], x.over * scale, pos[2]];
      if (x.seek) {
        const wide = (x.seek.wide ?? 0) * scale * Math.cbrt(lot(seed, 19)),
          [z, a] = [lot(seed, 20) * 2 - 1, lot(seed, 21) * Math.PI * 2],
          r = Math.sqrt(1 - z * z),
          to = one ? less(one, x.seek.whole ? at.pos : pos) : ahead(x.seek.long);
        carried = [to[0] + wide * r * Math.cos(a), to[1] + wide * z, to[2] + wide * r * Math.sin(a)];
      }
      return { at: { ...at, ...(x.run ? aimed(pos, [0, 1, 0]) : { pos }) }, carried };
    };
  return {
    numbers: numbers(layer),
    look: seen,
    motion: moved,
    plays: x.sim && 2,
    born(from: Skinned, seed, since, n) {
      const there = placed(from, seed, since, n);
      if (!there) return null;
      const { at, carried } = there,
        { skin, scale = 1 } = at;
      if (x.draw?.as === "beam") {
        const most = x.draw.long * scale,
          reach = reachOf(at);
        return { pose: at, carried: [Math.min(reach, most), reach < most ? 1 : 0, 0], stamp: WHITE };
      }
      if (!skin || !x.from || x.from === "target") return { pose: at, carried, stamp: WHITE };
      let line = 0;
      if (x.from === "sweep") {
        if (body?.skin !== skin || Math.abs(since - body.since) > 1 / 60) body = { skin, since, tall: tall(skin) }; // once in a picture is enough
        const [low, high] = body.tall,
          when = since + (x.back ? mix(...lives(layer), lot(seed, 0)) : 0); // it has to be there when the line is
        line = mix(low, high, lineAt(effect, when));
        if (line < low || line > high) return null;
      }
      const spot = pick(skin, seed, 16, 24, x.from === "sweep" ? (pos) => Math.max(0, Math.abs(pos[1] - line) - 0.015) : undefined);
      if (!spot) return null; // all of it is shot off
      const pose = facing(spot, at.scale);
      if (x.seek) {
        // From his skin: as a body, or each one alone.
        const { carried: to } = placed(x.seek.whole ? at : { ...at, ...pose }, seed, since, x.seek.whole ? 0 : n)!; // a body has one goal
        return { pose, carried: to, stamp: x.paint ? stamp(spot.paint) : WHITE };
      }
      if (x.draw?.as !== "bolt") return { pose, stamp: x.paint ? stamp(spot.paint) : WHITE };
      const long = x.draw.long * (at.scale ?? 1),
        end = pick(skin, seed, 40, 24, (pos) => Math.abs(Math.hypot(...pos.map((v, i) => v - spot.pos[i]!)) - long));
      return { pose, carried: end!.pos.map((v, i) => v - spot.pos[i]!) as unknown as Vec3 };
    },
  };
};
const WHITE = 0xffffff,
  /** Seconds until a bolt jumps on. */
  JUMP = 0.07,
  less = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const lives = ({ life }: Layer): readonly [number, number] => (typeof life === "number" ? [life, life] : life);

export const JOINTS = 12;
/** A joint of a bolt, 0 to JOINTS - 1. It jumps to another way 20 times a second. draw.wgsl has the same lines. */
export function bolt(rec: Float32Array, at: number, joint: number, now: number): Vec3 {
  const o = at * RECORD,
    s = joint / (JOINTS - 1),
    way = [rec[o + 8]!, rec[o + 9]!, rec[o + 10]!] as const,
    long = Math.hypot(...way),
    loose = 4 * s * (1 - s) * long, // both ends stay where they are
    beat = Math.floor((now >>> 0) / 3277),
    seed = (new Uint32Array(rec.buffer, rec.byteOffset)[o + 11]! + Math.imul(beat, 977)) >>> 0,
    out = turn([rec[o + 4]!, rec[o + 5]!, rec[o + 6]!, rec[o + 7]!], [0, 0, 1]);
  return [0, 1, 2].map((i) => rec[o + i]! + way[i]! * s + loose * (out[i]! * 0.3 + (lot(seed, joint * 3 + i) - 0.5) * 0.45)) as unknown as Vec3;
}

/** What the shader of a body needs: throw away what is above y, and let what is just under it burn. */
export interface Line {
  play: Playing;
  y: number;
  wide: number;
  color: Vec3;
}
export const lines = (player: Player): Line[] =>
  player.playing.flatMap((play) => {
    const sweep = play.effect.extra?.sweep,
      { skin, scale = 1 } = play.pose as Skinned;
    if (!sweep || !skin) return [];
    const [low, high] = tall(skin),
      light = linear(sweep.color).map((v) => v * (sweep.glow ?? 1)) as unknown as Vec3;
    return { play, y: mix(low, high, lineAt(play.effect, player.now - play.start)), wide: sweep.wide * scale, color: light };
  });
