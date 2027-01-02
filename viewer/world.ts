// All that is in the arena now, and the questions everybody asks it: what does a straight line meet, who stands nearest.
//
//   robot.ts   one of them: where he is, and his pose
//   world.ts   all of them and the yard, and what a move begins with
//   harm.ts    what breaks: walls, and pieces of robots
//   blows.ts   his moves, as a game wires them: Events --> Show, Fight, and the walls
//   tools.ts   what the yard lends you: a laser, a blast, a hole
//   puppet.ts  who has no hand on him: he walks, sees and shoots
//   battle.ts  one step of the game
//   hand.ts    mouse, keys and fingers
//   arena.ts   the page
//
// Only the last two need a page. A test plays the rest (tools/battle.test.ts).
import * as THREE from "three";
import { type Play, Player, type Pose, aimed } from "../fx/core.ts";
import { extra } from "../fx/extra/core.ts";
import type { Skinned } from "../fx/extra/skin.ts";
import { ray } from "../fx/extra/solids.ts";
import type { Effect, Vec3 } from "../fx/format.ts";
import { meets } from "../fx/fight.ts";
import type { Creature } from "../src/body.ts";
import type { Library } from "../src/types.ts";
import { type Form, SLIDE } from "./fighter.ts";
import { poseOf } from "./particles.ts";
import { type Hit, type Robot, along, face, isTank, mid, pose, way } from "./robot.ts";
import { Yard } from "./yard.ts";

export const UP: Vec3 = [0, 1, 0],
  any = (a: number, b: number) => a + Math.random() * (b - a),
  one = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
/** What the page chose. It may change at any time. */
export interface Rules {
  /** The puppet stands still. Else it fights. */
  still: boolean;
  /** Nothing hurts you. */
  shield: boolean;
  /** The experiments of fx/extra. */
  extras: boolean;
  /** The film of the website: nobody waits long. */
  film: boolean;
  /** How many blows one takes. Each one breaks a piece off. */
  tough: number;
}
/** What the world tells the page. */
export interface Page {
  number(at: THREE.Vector3, text: string, mine: boolean): void;
  /** A piece flies now, or is home again. */
  loose(mesh: THREE.Mesh, there: boolean): void;
  /** He has another form. */
  changed(r: Robot): void;
  wrecked(r: Robot): void;
}
export class World {
  readonly yard = new Yard();
  player = new Player(24, extra);
  /** The first is you. */
  robots: Robot[] = [];
  /** Over him a line goes now: he comes, or he burns. One at a time. */
  lined: Robot | undefined;
  later: { left: number; run: () => void }[] = [];
  holes: { left: number; pos: THREE.Vector3 }[] = [];
  /** The effects that belong to nobody, in your colours. */
  shared: Record<string, Effect> = {};
  constructor(
    readonly lib: Library & { creatures: Record<string, Creature> },
    readonly rules: Rules,
    readonly page: Page,
  ) {}
  after(left: number, run: () => void) {
    this.later.push({ left, run });
  }
  play(name: string, pose: Skinned): Play {
    return this.player.play(this.shared[name]!, pose);
  }
  /** Everybody else who is there. */
  foes = (r: Robot) => this.robots.filter((o) => o !== r && !o.end);
  /** The one who stands nearest to him. */
  nearest = (r: Robot): Robot | undefined => this.foes(r).sort((x, y) => x.pos.distanceTo(r.pos) - y.pos.distanceTo(r.pos))[0];
  /** The first thing on a straight way: a wall, the floor or a robot. */
  hits(from: Robot, pos: readonly number[], to: Vec3): Hit {
    const start = pos as unknown as Vec3;
    let best: Hit = { reach: 30, pos: start.map((v, i) => v + to[i]! * 30) as unknown as Vec3, out: UP };
    const wall = ray(this.yard.solids, start, to, 30);
    if (wall) best = wall;
    if (to[1] < 0 && -start[1] / to[1] < best.reach) {
      const reach = -start[1] / to[1];
      best = { reach, pos: [start[0] + to[0] * reach, 0.01, start[2] + to[2] * reach], out: UP };
    }
    for (const who of this.foes(from)) {
      const reach = meets(start, to, who.body); // the same question as in the fight, so who stops a ray is hurt by it
      if (reach >= best.reach) continue;
      const pos = start.map((v, i) => v + to[i]! * reach) as unknown as Vec3;
      const out = new THREE.Vector3(pos[0] - who.pos.x, 0, pos[2] - who.pos.z);
      best = { reach, pos, out: out.lengthSq() ? out.normalize().toArray() : UP, who };
    }
    return best;
  }
  /** What runs over the floor goes through robots, and breaks what stands there. Only the edge stops it. */
  runs(from: readonly number[], yaw: number): number {
    return ray(this.yard.edge, [from[0]!, 0.3, from[2]!], way(yaw), 30)?.reach ?? 30;
  }
}
const runs = (e: Effect) => e.layers.some((l) => l.extra?.run),
  draws = (e: Effect, as: string) => e.layers.some((l) => l.extra?.draw?.as === as);
/** An effect of his own great moment goes where he shoots: his ray, and the burn at its end. */
export function led(w: World, r: Robot, e: Effect, pose: Pose): Pose {
  if (runs(e)) {
    const [a, , c] = along(pose),
      far = new Map<number, number>(),
      to = (turn: number) => w.runs(pose.pos, Math.atan2(a, c) + THREE.MathUtils.degToRad(turn));
    return { ...pose, reach: (turn: number) => far.get(turn) ?? (far.set(turn, to(turn)), far.get(turn)!) } as Skinned;
  }
  if (draws(e, "mark")) return { ...pose, ...aimed(r.ray!.pos, r.ray!.out) };
  if (!draws(e, "beam")) return pose;
  if (!r.ray) return { ...pose, reach: w.hits(r, pose.pos, along(pose)).reach } as Skinned; // it turns with him: no aim, only an end
  const to = r.ray.pos.map((v, i) => v - pose.pos[i]!) as unknown as Vec3;
  return { ...pose, ...aimed(pose.pos as Vec3, to), reach: Math.hypot(...to) } as Skinned;
}
/** The Show gives what he plays a new pose in each picture. So it is led when it starts, and each time. */
export function begin(w: World, r: Robot, e: Effect, pose: Pose): Play {
  if (!r.act || (!r.ray && !runs(e) && !draws(e, "beam"))) return w.player.play(e, pose);
  const play = w.player.play(e, led(w, r, e, pose));
  r.rays.push([play, e]);
  return play;
}
/** From here to what he shoots at. On the floor nobody stands, so the shot goes level, and a little down. A ship looks down at it. */
export function line(r: Robot, from: Vec3, to: THREE.Vector3): Vec3 {
  if (!to.y && r.form !== "ship") return way(r.aim, -0.06);
  return to.clone().sub(new THREE.Vector3(...from)).normalize().toArray(); // prettier-ignore
}
/** Where a shot of his starts: the mouth of his gun, or before his chest. */
export function barrel(r: Robot, to: THREE.Vector3): Pose {
  const tip = isTank(r) ? poseOf(r.mech.object.getObjectByName("muzzle_tank-gun_0")) : undefined,
    w = way(r.aim),
    far = r.boxes[r.form]!.half[2] + 0.3,
    from = (tip?.pos as Vec3 | undefined) ?? [r.pos.x + w[0] * far, mid(r)[1] * 1.1, r.pos.z + w[2] * far];
  return aimed(from, line(r, from, to));
}
/** One of his own moves. With `to` it is meant for somebody: blows.ts hurts who is in its way. His effects come with it by themselves. */
export function act(w: World, r: Robot, clip: string, to?: THREE.Vector3) {
  const { f } = r,
    c = f.clips[clip]!,
    kind = to && f.way(clip);
  r.act = { clip, time: 0, until: c.loop ? Math.max(1.8, c.time) : c.time, to };
  [r.rays, r.ray, r.push] = [[], undefined, undefined];
  if (!to) return;
  if (kind) face(r, to);
  if (kind === "blow") r.yaw = r.aim; // a tank rams with his hull
  if (kind === "skill") return means(w, r, to);
  pose(r, 0);
  if (kind === "beam") {
    const mouth = barrel(r, to);
    r.ray = w.hits(r, mouth.pos, along(mouth));
  } else if (kind === "blow" && to.y) {
    const dash = THREE.MathUtils.clamp(Math.hypot(to.x - r.pos.x, to.z - r.pos.z) - f.strike(clip)!.reach * 0.8, 0, SLIDE);
    if (dash) r.push = { v: new THREE.Vector3(...way(r.aim)).multiplyScalar(dash / c.hit!), left: c.hit! };
  }
}
/** Whom he means with his great move: who stands where the hand points, and from him on to the others. Nobody there? Then the place. */
function means(w: World, r: Robot, to: THREE.Vector3) {
  const place = to.clone().setY(0),
    far = (o: Robot) => o.pos.distanceTo(place),
    foes = w
      .foes(r)
      .filter((o) => r === w.robots[0] || o === w.robots[0])
      .sort((x, y) => far(x) - far(y)),
    aims = foes[0] && far(foes[0]) < 1.3 ? foes.slice(0, 3) : [];
  [r.aims, r.spot] = [aims, aims.length ? undefined : [place.x, 0.6, place.z]];
}
/** He changes his form, if he has it. From tank to ship he stands up in between. */
export function become(w: World, r: Robot, to: Form) {
  const [next] = r.f.change(r.form, to);
  if (!next || r.end || r.act?.done) return;
  act(w, r, next);
  r.act!.done = () => {
    r.form = next.startsWith("to-") ? to : "";
    r.aim = r.yaw;
    become(w, r, to);
    w.page.changed(r);
  };
}
