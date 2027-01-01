// Who is hurt by a move: when, and where. Plain numbers, like core.ts, so a game in any language can copy it, and a server needs no model.
//
//   <name>.moves.json   "stomp": { time: 1.9, free: 1.333, hurts: [{ at: 0.8, takes: 0.5, how: "line", long: 4.2, ... }] }
//                                                                  |
//   each step of the game:   fight.step("stomp", 0.83, me, foes, 100) --> game.hurt(foe, 100), once, when the ice gets to him
//
// Metres and seconds. Somebody with yaw 0 looks along +z, and +x is to his left.
import { turn } from "./core.ts";
import type { Vec3 } from "./format.ts";

interface Base {
  /** Seconds in the move. Its effect is there at the same moment. */
  at: number;
  /** So long it goes on. 0: one moment. */
  takes: number;
  /** His part of what the whole move costs, 0 to 1. */
  share: number;
  /** What has the same number hurts each one only once: two cracks that cross are one blow. */
  set: number;
}
export type Hurt = Base &
  (
    | /** A blade: nearer than `reach`, and in `arc`, degrees from [right, left]. 0 is straight ahead. */ {
        how: "fan";
        reach: number;
        arc: [number, number];
      }
    | /** A bullet leaves here. The game flies it. */ { how: "shot"; from: string }
    | /** A ray burns from this node along its +z. */ { how: "ray"; from: string }
    | /** It runs over the floor, `long` metres in `takes` seconds. `turn`: degrees beside where he looks. */ {
        how: "line";
        long: number;
        wide: number;
        turn: number;
      }
    | /** It lands on those whom he means: the places that the game gave the effect as `targets`. */ { how: "target"; reach: number }
    | /** All round him. */ { how: "round"; reach: number }
  );
/** What a file says about one move. Seconds, metres, degrees. */
export interface MoveFacts {
  time: number;
  loop: boolean;
  speed?: number;
  hit?: number;
  danger?: readonly [number, number];
  reach?: number;
  arc?: readonly [number, number];
  shots?: readonly { at: number; from: string }[];
  free?: number;
  needs?: readonly string[];
  form?: string;
  fold?: readonly number[];
  hurts?: Hurt[];
}
/** What hurts between two moments of a move, and how old it is now. `before` is -1 when the move starts. */
export const due = (hurts: readonly Hurt[], before: number, now: number): { hurt: Hurt; age: number }[] =>
  hurts.filter((h) => now >= h.at && before < h.at + h.takes).map((hurt) => ({ hurt, age: Math.min(now - hurt.at, hurt.takes) }));

/** Somebody on the floor. `radius`: how thick he is. */
export interface Foe {
  pos: Vec3;
  radius: number;
}
export interface Attacker {
  pos: Vec3;
  /** Radians round y. */
  yaw: number;
  /** For a ray: where its node is now. `reach`: how far it gets, if a wall stops it. */
  muzzle?: { pos: readonly number[]; rot: readonly number[]; reach?: number };
  /** For "target": the places it lands on. */
  targets?: readonly Vec3[];
}
/** An enemy is not a point: so many degrees beside the blade he is still hit. */
const BESIDE = 20;
/** Does it touch him? Ask for each one who is not hit by this `set` yet. Never for a "shot": its bullet knows. */
export function touches(h: Hurt, age: number, me: Attacker, foe: Foe): boolean {
  const [x, z] = [foe.pos[0] - me.pos[0], foe.pos[2] - me.pos[2]],
    far = Math.hypot(x, z);
  switch (h.how) {
    case "fan": {
      const off = Math.atan2(x, z) - me.yaw,
        side = (Math.atan2(Math.sin(off), Math.cos(off)) * 180) / Math.PI;
      return far - foe.radius < h.reach && side > h.arc[0] - BESIDE && side < h.arc[1] + BESIDE;
    }
    case "round":
      return far < h.reach;
    case "target":
      return (me.targets ?? []).some((p) => Math.hypot(foe.pos[0] - p[0], foe.pos[2] - p[2]) < h.reach);
    case "line": {
      const way = me.yaw + (h.turn * Math.PI) / 180,
        ahead = x * Math.sin(way) + z * Math.cos(way),
        end = h.takes ? (h.long * age) / h.takes : h.long;
      return ahead > 0 && ahead < end + foe.radius && Math.abs(x * Math.cos(way) - z * Math.sin(way)) < h.wide / 2 + foe.radius;
    }
    case "ray": {
      if (!me.muzzle) return false; // somebody shot it off
      const { pos, rot, reach = 30 } = me.muzzle,
        way = turn(rot, [0, 0, 1]),
        to = foe.pos.map((v, i) => v - pos[i]!),
        ahead = to.reduce((n, v, i) => n + v * way[i]!, 0);
      return ahead > 0 && ahead < reach + foe.radius && Math.hypot(...to.map((v, i) => v - way[i]! * ahead)) < foe.radius;
    }
    case "shot":
      return false;
  }
}

/** What the game gives: where a named point of the model is now in the world, and what it does with damage and bullets. */
export interface Game<F extends Foe> {
  /** Undefined: it is not there, for example shot off. */
  node(name: string): { pos: readonly number[]; rot: readonly number[] } | undefined;
  hurt(who: F, damage: number, by: Hurt): void;
  bullet(from: { pos: readonly number[]; rot: readonly number[] }, damage: number): void;
  /** How far a ray gets from there before a wall stops it. Left out: 30 m. */
  reach?(from: { pos: readonly number[]; rot: readonly number[] }): number;
}
/** One who fights. He plays a move, and this says to the game who is hurt by it. Beside Show, with the same clock. */
export class Fight<F extends Foe> {
  private move = "";
  private before = -1;
  /** Who was hit already, by each `set`. */
  private met = new Map<number, Set<F>>();
  constructor(
    readonly moves: Record<string, MoveFacts>,
    readonly game: Game<F>,
  ) {}
  /** `time` is the clock of the move. When it jumps back, the move began again. `costs`: the damage of the whole move. */
  step(move: string, time: number, me: Omit<Attacker, "muzzle">, foes: readonly F[], costs: number) {
    if (move !== this.move || time < this.before) {
      [this.move, this.before] = [move, -1];
      this.met.clear();
    }
    for (const { hurt, age } of due(this.moves[move]?.hurts ?? [], this.before, time)) {
      const node = "from" in hurt ? this.game.node(hurt.from) : undefined;
      if (hurt.how === "shot") {
        if (node) this.game.bullet(node, costs * hurt.share);
        continue;
      }
      const met = this.met.get(hurt.set) ?? new Set<F>(),
        muzzle = node && { ...node, reach: this.game.reach?.(node) };
      this.met.set(hurt.set, met);
      for (const foe of foes) {
        if (met.has(foe) || !touches(hurt, age, { ...me, muzzle }, foe)) continue;
        met.add(foe);
        this.game.hurt(foe, costs * hurt.share, hurt);
      }
    }
    this.before = time;
  }
}
