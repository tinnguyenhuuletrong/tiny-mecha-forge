// The moves of a robot, wired as in a game. Nothing here knows a move by its name: his file says what happens in it, and when.
//
//   Events --> Show    what plays        fx/show.ts
//          --> Fight   who is hurt       fx/fight.ts
//          --> Walls   what breaks       here: a listener as any game can add one
import * as THREE from "three";
import { type Pose, aimed } from "../fx/core.ts";
import type { HurtEvent, Listener, MoveEvent } from "../fx/events.ts";
import type { Effect, Vec3 } from "../fx/format.ts";
import { Fight } from "../fx/fight.ts";
import { ray } from "../fx/extra/solids.ts";
import { showOf } from "./bits.ts";
import { crash, hurt, reached } from "./harm.ts";
import { type Hit, type Robot, along, from, mid, round, way } from "./robot.ts";
import { type World, begin, line } from "./world.ts";

/** What a whole move costs, in blows: see `tough`. */
const COSTS = { great: 3, other: 2 };
/** So often something that goes on looks for a wall. Seconds. */
const LOOKS = 0.05;

/** Where the great move lands. They may run, so it is asked each time. */
const targets = (r: Robot): Vec3[] => (r.spot ? [r.spot] : r.aims.map(mid));
/** Where a ray of his starts and looks. One that he aims goes where he aimed. */
function muzzle(r: Robot, name: string): Pose | undefined {
  const pose = r.node(name);
  return pose && r.ray ? { ...pose, ...aimed(pose.pos as Vec3, r.ray.pos.map((v, i) => v - pose.pos[i]!) as unknown as Vec3) } : pose;
}
const great = (r: Robot) => r.f.way(r.act!.clip) === "skill";

/** The same blows, for the walls. They have no life in `Fight`. */
class Walls implements Listener {
  private live: { e: HurtEvent; n: number; of: number }[] = [];
  constructor(
    private readonly w: World,
    private readonly r: Robot,
    private readonly lands: (hit: Hit) => void,
    /** Somebody was hit by it, so it does not get to the wall behind him. */
    private readonly stopped: (e: HurtEvent) => boolean,
  ) {}
  begin() {
    this.live = [];
  }
  start(e: MoveEvent) {
    if (e.do !== "hurt") return;
    // A quick ray is one hit on a wall. A great one eats its way through.
    const long = e.how === "line" || (e.how === "ray" && great(this.r)) ? (e.until ?? e.at) - e.at : 0;
    this.live.push({ e, n: 0, of: Math.max(1, Math.round(long / LOOKS)) });
  }
  stop(e: MoveEvent, cut: boolean) {
    if (cut) this.live = this.live.filter((l) => l.e !== e);
  }
  step(time: number) {
    for (const l of this.live)
      for (const long = (l.e.until ?? l.e.at) - l.e.at; l.n < l.of && (l.of === 1 || time >= l.e.at + (long * (l.n + 1)) / l.of - 1e-6);)
        this.hit(l.e, ++l.n / l.of);
    this.live = this.live.filter((l) => l.n < l.of);
  }
  /** `part`: how much of its time is over. */
  private hit(e: HurtEvent, part: number) {
    const { w, r } = this,
      [x, , z] = r.pos;
    if (e.how === "target") for (const p of targets(r)) crash(w, new THREE.Vector3(p[0], 0, p[2]), 0.8, 2);
    else if (e.how === "round") crash(w, r.pos, e.reach, 2, 4);
    else if (e.how === "fan") {
      const wall = this.stopped(e) ? undefined : ray(w.yard.solids, [x, 0.3, z], way(r.yaw), e.reach);
      if (wall) this.lands(wall);
    } else if (e.how === "line") {
      const yaw = r.yaw + THREE.MathUtils.degToRad(e.turn),
        far = Math.min(w.runs([x, 0, z], yaw), e.long * part),
        [dx, , dz] = way(yaw);
      crash(w, new THREE.Vector3(x + dx * far, 0, z + dz * far), e.wide / 2 + 0.1, 1);
    } else {
      const pose = muzzle(r, e.from),
        hit = pose && (r.ray ?? w.hits(r, pose.pos, along(pose)));
      if (!hit || hit.who) return;
      if (great(r)) crash(w, new THREE.Vector3(...hit.pos), 0.3, 0.5);
      else this.lands(hit);
    }
  }
}
/** All that listens to his moves. */
export function listen(w: World, r: Robot): Robot["moves"] {
  /** The blow that hit somebody last, in this round of the move. */
  let last: HurtEvent | undefined;
  /** He hit something: his own sparks for it, and what it does there. */
  const lands = (hit: Hit, much: number) => {
      moves.tell("hit", aimed(hit.pos, hit.out));
      reached(w, hit, much);
    },
    fight = new Fight<Robot["body"]>({
      node: (name) => muzzle(r, name),
      reach: (p) => (r.ray ? Math.hypot(...r.ray.pos.map((v, i) => v - p.pos[i]!)) : w.hits(r, p.pos, along(p as Pose)).reach),
      hurt({ who }, much, by) {
        last = by;
        const pose = by.how === "ray" ? muzzle(r, by.from) : undefined,
          met = pose && (r.ray ?? w.hits(r, pose.pos, along(pose))),
          out = r.pos.clone().sub(who.pos).setY(0).normalize(),
          at = met?.who === who ? met : { pos: from(who).addScaledVector(out, 0.35).toArray(), out: out.toArray() };
        moves.tell("hit", aimed(at.pos, at.out));
        hurt(w, who, great(r) ? Math.max(1, Math.round(much)) : much, new THREE.Vector3(...at.pos));
      },
      bullet(gun, much) {
        // It is there at once, and it starts over his own feet: the mouth of a long gun is already inside somebody who stands near.
        const start: Vec3 = [r.pos.x, gun.pos[1]!, r.pos.z],
          [mine, there] = [along(gun as Pose), line(r, start, r.act!.to!)],
          side = Math.abs(round(Math.atan2(mine[0], mine[2]), Math.atan2(there[0], there[2]))) > 0.8; // a gun in his side shoots to the side
        lands(w.hits(r, start, side ? mine : there), much);
      },
    }),
    walls = new Walls(
      w,
      r,
      (hit) => lands(hit, 0),
      (e) => last === e,
    ),
    // A move that is only shown hurts nobody.
    means: Listener = {
      begin: () => ((last = undefined), fight.begin(), walls.begin()),
      start: (e) => r.act?.to && (fight.start(e), walls.start(e)),
      stop: (e, cut) => (fight.stop(e, cut), walls.stop(e, cut)),
    },
    moves = showOf(
      r.f.bundle,
      r.f.clips,
      { play: (e: Effect, pose: Pose) => begin(w, r, e, pose), step() {} },
      (name) => r.node(name),
      [means],
      r.f.events,
    );
  return {
    tell: moves.tell,
    step(dt, clip, time) {
      moves.step(dt, clip, time);
      if (!r.act?.to) return;
      const me = { pos: r.pos.toArray(), yaw: r.yaw, targets: targets(r) },
        foes = w.foes(r).map((o) => o.body);
      fight.step(time, me, foes, COSTS[great(r) ? "great" : "other"]);
      walls.step(time);
    },
  };
}
