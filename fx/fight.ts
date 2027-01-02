// Who is hurt by a move. Plain numbers, like core.ts, so a game in any language can copy it, and a server needs no model.
//
//   events says: hurt, how "line", long 4.2, from 0.8 to 1.3 s
//   each step of the game:   fight.step(0.83, me, foes, 100)   -->   game.hurt(foe, 100), once, when the ice gets to him
//
// Metres and seconds. Somebody with yaw 0 looks along +z, and +x is to his left.
import { turn } from "./core.ts";
import type { HurtEvent, Listener, MoveEvent, ShotEvent } from "./events.ts";
import type { Vec3 } from "./format.ts";

/** Somebody on the floor. `pos`: his middle. `radius`: how thick he is. */
export interface Foe {
  pos: Vec3;
  radius: number;
  /** How far he goes up and down from his middle, if he is no ball: a ray at his head hits him too. */
  tall?: number;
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
export const BESIDE = 20;
/** Who stops the ray himself is hit by it: there its `reach` is just where he begins. */
const HAIR = 0.05;
/** How far a ray goes until it meets him. Infinity: it passes him. He is a pill: as thick as his `radius`, as high as he is `tall`. */
export function meets(pos: readonly number[], way: Vec3, foe: Foe): number {
  const [x, y, z] = foe.pos.map((v, i) => v - pos[i]!) as unknown as Vec3,
    [dx, dy, dz] = way,
    fat = foe.radius ** 2,
    half = Math.max(0, (foe.tall ?? 0) - foe.radius); // his straight part. Left out: he is a ball
  if (Math.hypot(x, Math.max(0, Math.abs(y) - half), z) < foe.radius) return 0; // the gun is in him already
  const ball = (up: number) => {
      const ahead = x * dx + (y + up) * dy + z * dz,
        in2 = fat - (x * x + (y + up) ** 2 + z * z - ahead * ahead);
      return ahead > 0 && in2 > 0 ? ahead - Math.sqrt(in2) : Infinity;
    },
    level = dx * dx + dz * dz,
    near = (x * dx + z * dz) / level,
    in2 = fat - (x * x + z * z - near * near * level),
    side = near > 0 && in2 > 0 ? near - Math.sqrt(in2 / level) : Infinity;
  return Math.min(ball(half), ball(-half), Math.abs(side * dy - y) <= half ? side : Infinity);
}
/** Does it touch him? Ask for each one who is not hit by this `set` yet. `age`: seconds since its `at`. */
export function touches(h: HurtEvent, age: number, me: Attacker, foe: Foe): boolean {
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
        takes = (h.until ?? h.at) - h.at,
        end = takes ? (h.long * age) / takes : h.long;
      return ahead > 0 && ahead < end + foe.radius && Math.abs(x * Math.cos(way) - z * Math.sin(way)) < h.wide / 2 + foe.radius;
    }
    case "ray": {
      if (!me.muzzle) return false; // somebody shot it off
      const { pos, rot, reach = 30 } = me.muzzle;
      return meets(pos, turn(rot, [0, 0, 1]), foe) < reach + HAIR;
    }
  }
}

/** What the game gives: where a named point of the model is now in the world, and what it does with damage and bullets. */
export interface Game<F extends Foe> {
  /** Undefined: it is not there, for example shot off. */
  node(name: string): { pos: readonly number[]; rot: readonly number[] } | undefined;
  hurt(who: F, damage: number, by: HurtEvent): void;
  bullet(from: { pos: readonly number[]; rot: readonly number[] }, damage: number): void;
  /** How far a ray gets from there before a wall stops it. Left out: 30 m. */
  reach?(from: { pos: readonly number[]; rot: readonly number[] }): number;
}
/** One who fights. It listens to events.ts, and says to the game who is hurt. */
export class Fight<F extends Foe> implements Listener {
  /** What hurts now. `over`: look one last time. `met`: who was hit already in this round of the move, by each `set`. */
  private live: { e: HurtEvent | ShotEvent; over: boolean; met: Map<number, Set<F>> }[] = [];
  private met = new Map<number, Set<F>>();
  constructor(readonly game: Game<F>) {}
  begin() {
    this.met = new Map();
  }
  start(e: MoveEvent) {
    if (e.do === "hurt" || e.do === "shot") this.live.push({ e, over: e.until === undefined, met: this.met });
  }
  stop(e: MoveEvent, cut: boolean) {
    if (cut) this.live = this.live.filter((l) => l.e !== e);
    for (const l of this.live) if (l.e === e) l.over = true;
  }
  /** After the events, in each step. `time`: the same clock. `costs`: the damage of the whole move. */
  step(time: number, me: Omit<Attacker, "muzzle">, foes: readonly F[], costs: number) {
    const now = this.live;
    this.live = now.filter((l) => !l.over);
    for (const { e, over, met } of now) {
      const node = "from" in e ? this.game.node(e.from) : undefined;
      if (e.do === "shot") {
        if (node) this.game.bullet(node, costs * e.share);
        continue;
      }
      const hit = met.get(e.set) ?? new Set<F>(),
        long = (e.until ?? e.at) - e.at,
        age = over ? long : Math.min(long, Math.max(0, time - e.at)),
        muzzle = node && { ...node, reach: this.game.reach?.(node) };
      met.set(e.set, hit);
      for (const foe of foes) {
        if (hit.has(foe) || !touches(e, age, { ...me, muzzle }, foe)) continue;
        hit.add(foe);
        this.game.hurt(foe, costs * e.share, e);
      }
    }
  }
}
