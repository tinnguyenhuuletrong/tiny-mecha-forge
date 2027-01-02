// The fight without a page: who takes part, and one step of the game.
import * as THREE from "three";
import { Player, type Play } from "../fx/core.ts";
import { extra } from "../fx/extra/core.ts";
import { BODIES } from "../bodies/index.ts";
import { assembleCreature } from "../src/body.ts";
import { assemble, buildMech } from "../src/build.ts";
import { dress } from "../src/effects.ts";
import { placeIn } from "./bits.ts";
import { listen } from "./blows.ts";
import { fighterOf } from "./fighter.ts";
import { burst, come, ends, fly } from "./harm.ts";
import { drive, think } from "./puppet.ts";
import { type Robot, boxOf, mid, pose } from "./robot.ts";
import { skinOf } from "./skin.ts";
import { stand } from "./stand.ts";
import type { Tool } from "./tools.ts";
import { type World, any, led, one } from "./world.ts";
import { SPOTS } from "./yard.ts";

/** Builds one of them. It takes a moment. */
export function enlist(w: World, name: string): Robot {
  const beast = w.lib.creatures[name],
    a = beast ? assembleCreature(beast, BODIES[beast.body]!, w.lib.effects) : assemble(w.lib.mechs[name]!, {}, w.lib),
    mech = buildMech(a),
    f = fighterOf(a),
    raw = skinOf(mech)!,
    bones = mech.skeleton.bones.length,
    slots = Object.keys(mech.pieces),
    place = placeIn(mech, a),
    m = new THREE.Matrix4(),
    boxes = Object.fromEntries(
      f.forms.map((form) => {
        stand(mech, f.clips[f.stand(form)]!.sample(0), a);
        return [form, boxOf(mech)];
      }),
    );
  let moves: Robot["moves"] | undefined;
  const r: Robot = {
    name,
    mech,
    a,
    f,
    form: "",
    boxes,
    body: {
      get who() {
        return r;
      },
      radius: 0.45,
      get pos() {
        return mid(r);
      },
      get tall() {
        return r.boxes[r.form]!.half[1];
      },
    },
    pos: one(SPOTS).clone(),
    home: SPOTS[0]!,
    yaw: any(-3, 3),
    nose: 0,
    aim: 0,
    turret: 0,
    speed: 0,
    time: any(0, 1),
    hp: w.rules.tough,
    stuck: 0,
    wait: any(2, 5),
    bits: [],
    aims: [],
    rays: [],
    off: new Map(),
    skin: {
      get spots() {
        return raw.spots;
      },
      group(i) {
        const loose = r.off.get(slots[Math.floor(i / bones)]!);
        if (loose) return m.multiplyMatrices(loose.mesh.matrixWorld, loose.back).multiply(loose.bones[i % bones]!).elements;
        return r.end?.step === "gone" ? undefined : raw.group(i);
      },
    },
    node(name) {
      const pose = r.end?.step === "gone" ? undefined : place(name);
      if (!pose) return undefined;
      const first = w.hits(r, pose.pos, new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...pose.rot)).toArray());
      return { ...pose, skin: r.skin, reach: first.reach, ...((r.spot || r.aims.length) && { targets: r.spot ? [r.spot] : r.aims.map(mid) }) };
    },
    get moves() {
      return (moves ??= listen(w, r));
    },
    again: () => (moves = undefined),
  };
  return r;
}
/** A new round: you first, then the others. All are there at once, without the entrance. */
export function round(w: World, cast: readonly Robot[], spots: readonly number[]) {
  for (const r of w.robots) for (const b of r.bits) w.page.loose(b.mesh, false);
  const { film, extras } = w.rules;
  w.player = new Player(24, extras ? extra : undefined);
  [w.later, w.holes, w.lined] = [[], [], undefined];
  w.yard.mend();
  w.robots = [...cast];
  const you = w.robots[0]!;
  w.shared = Object.fromEntries(Object.entries(w.lib.effects!).map(([n, e]) => [n, dress(e, w.lib.mechs[you.name] ?? w.lib.creatures[you.name])]));
  for (const [i, r] of w.robots.entries()) {
    r.again();
    r.form = film && r.f.forms.includes("tank") ? "tank" : "";
    r.home = SPOTS[spots[i]!]!;
    come(w, r, r.home, true);
    r.aim = r.yaw = i ? Math.atan2(you.pos.x - r.pos.x, you.pos.z - r.pos.z) : Math.PI / 2;
  }
}
/** What moves the first of them. Nothing: he does it himself, with the tool `shows`. */
export interface Hand {
  /** Where he goes now. */
  goes(r: Robot, dt: number): THREE.Vector3 | undefined;
  /** Where he looks, if he is a tank. */
  looks(r: Robot): THREE.Vector3 | undefined;
}
export function step(w: World, dt: number, hand?: Hand, shows?: Tool) {
  const [me, ...others] = w.robots as [Robot, ...Robot[]];
  for (const r of w.robots) {
    const mine = r === me ? hand : undefined,
      want = mine
        ? mine.goes(r, dt)
        : r !== me && w.rules.still
          ? undefined
          : think(w, r, r === me ? others : [me], dt, r === me ? shows : undefined),
      look = r.form === "tank" && !r.act && mine?.looks(r);
    if (look) r.aim = Math.atan2(look.x - r.pos.x, look.z - r.pos.z);
    drive(w, r, want, dt);
    const { clip, t } = pose(r, dt);
    r.moves.step(dt, clip, t);
    r.rays = r.rays.filter(([play]) => (w.player.playing as readonly Play[]).includes(play));
    for (const [play, e] of r.rays) play.pose = led(w, r, e, play.pose);
    const now = r.act;
    // You see all of a move of yours, unless you want to go.
    if (now && !r.end && now.time >= (mine && !want ? now.until : Math.min(now.until, r.f.free(now.clip) ?? now.until))) {
      r.act = undefined;
      now.done?.();
    }
    fly(w, r, dt);
    ends(w, r, dt);
  }
  for (const h of w.holes) {
    h.left -= dt;
    if (h.left < 0) burst(w, h.pos, 1.2, 2, me);
  }
  w.holes = w.holes.filter((h) => h.left > 0);
  for (const l of w.later) l.left -= dt;
  const due = w.later.filter((l) => l.left <= 0);
  w.later = w.later.filter((l) => l.left > 0);
  for (const l of due) l.run();
  w.yard.step(dt, w.robots.filter((r) => !r.end).map((r) => r.pos), w.holes.map((h) => h.pos)); // prettier-ignore
  w.player.step(dt);
}
