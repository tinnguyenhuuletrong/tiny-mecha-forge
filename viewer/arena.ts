// The arena: a small game round the effects. Drive, shoot, and the walls and the robots are real for every spark.
//
//   this file          who is where, who shoots at whom, what the hand does
//   fighter.ts         what each of them can do: his forms, his moves, and which ones bring effects
//   fx/show.ts         plays what each robot brings with him: his ray, his burn, his end
//   fx/extra           the particles. The game tells them its walls:  () => told
//   screens.ts         the picture
import * as THREE from "three";
import { type Play, Player, type Pose, aimed } from "../fx/core.ts";
import { MANY, extra } from "../fx/extra/core.ts";
import type { Skinned } from "../fx/extra/skin.ts";
import { type Solid, nearest as boxes, ray, strike } from "../fx/extra/solids.ts";
import type { Effect, Vec3 } from "../fx/format.ts";
import { Show } from "../fx/show.ts";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { type Assembly, assemble, buildMech } from "../src/build.ts";
import { dress } from "../src/effects.ts";
import { turnTurret } from "../src/modes.ts";
import type { Library } from "../src/types.ts";
import { CAST } from "./cast.ts";
import { type Bit, fall, knock, placeIn } from "./bits.ts";
import { type Fighter, type Form, fighterOf } from "./fighter.ts";
import { poseOf } from "./particles.ts";
import { type Actor, type Screen, chip, old } from "./screens.ts";
import { rigOf } from "../src/rig.ts";
import { skinOf } from "./skin.ts";
import { stand } from "./stand.ts";

declare global {
  interface Window {
    /** `many`: how many effects each design brings. */
    ARENA: Library & { creatures: Record<string, Creature>; many: Record<string, number> };
    /** For the film of the arena: one picture, so many seconds after the last one. */
    film?: (dt: number) => void;
  }
}
const lib = window.ARENA,
  $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T,
  any = (a: number, b: number) => a + Math.random() * (b - a),
  one = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!,
  UP: Vec3 = [0, 1, 0],
  ALONG = { half: [5.75, 0.4, 0.25] as Vec3 },
  WALLS: Solid[] = [
    { pos: [0, 0.4, -3.85], ...ALONG },
    { pos: [0, 0.4, 3.85], ...ALONG },
    { pos: [-5.75, 0.4, 0], half: [0.25, 0.4, 3.6] },
    { pos: [5.75, 0.4, 0], half: [0.25, 0.4, 3.6] },
    { pos: [-2.7, 0.4, -1], half: [0.25, 0.4, 1] },
    { pos: [2.7, 0.4, 0.9], half: [0.25, 0.4, 1] },
    { pos: [0.7, 0.4, -1.45], half: [1, 0.4, 0.25] },
    { pos: [-0.8, 0.4, 1.55], half: [1, 0.4, 0.25] },
    { pos: [4, 0.35, -1.6], half: [0.35, 0.35, 0.35], turn: 0.5 },
    { pos: [-4.1, 0.35, 1.4], half: [0.35, 0.35, 0.35], turn: -0.3 },
  ],
  BOXES = boxes(WALLS, [0, 0, 0]),
  /** A ship flies over what stands inside. */
  EDGE = boxes(WALLS.slice(0, 4), [0, 0, 0]),
  SPOTS = [[-4.5, -2.6], [-1.3, -2.7], [2, -2.7], [4.5, -2.8], [4.6, 0.3], [4.4, 2.6], [1.4, 2.6], [-2.6, 2.7], [-4.6, 2.8], [-4.5, -0.3], [-1.3, 0.1], [1.2, 0.1]].map(([x, z]) => new THREE.Vector3(x, 0, z)), // prettier-ignore
  THICK = 0.5,
  /** The film of the website: from farther away, and nobody waits long. */
  film = location.hash === "#film",
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
  /** How far a turret turns: every tank was looked at in "tank-turn". Farther, and his hull turns too. */
  TOUGH = 5,
  state = {
    who: CAST[0] as string,
    /** "": a mix. Or three of one kind. */
    foes: "",
    /** What his own move is: weapon 3. */
    move: "",
    weapon: "laser",
    still: false,
    shield: true,
    told: true,
    extras: true,
    slow: false,
    paused: calm,
    touched: -1e9,
  };

interface Act {
  clip: string;
  time: number;
  /** When it is over, if nobody wants something else before that. */
  until: number;
  /** What it does to others, each thing at its moment. */
  todo: { at: number; run: () => void }[];
  /** A blow at somebody far away: he slides to him, so many metres a second, until it lands. */
  dash?: { v: THREE.Vector3; until: number };
  /** He changes his form, and nobody can stop that. */
  done?: () => void;
}
interface Robot extends Actor {
  name: string;
  a: Assembly;
  f: Fighter;
  form: Form;
  /** How big he is in each form, about the place where he stands. His weapons do not count. */
  boxes: Record<Form, { mid: Vec3; half: Vec3 }>;
  /** A new round: nothing of him plays any more. */
  again: () => void;
  show: Show<Effect, { play(effect: Effect, pose: Pose): Play; step(): void }>;
  /** Where a node of his is. Whatever starts there knows how far it can go: a ray ends at the first thing on its way. */
  node: (name: string) => Skinned | undefined;
  pos: THREE.Vector3;
  yaw: number;
  /** A ship puts its nose down to shoot at the ground. */
  nose: number;
  /** Where his gun points, in the world. */
  aim: number;
  /** How far the turret of a tank is turned from his hull. It takes a moment to come round. */
  turret: number;
  speed: number;
  time: number;
  /** A move that plays once, over the others. */
  act?: Act;
  hp: number;
  /** How his end goes on: he falls or flies into pieces, he is gone, he comes back. */
  end?: { left: number; step: "falls" | "bursts" | "burns" | "gone" };
  goal?: THREE.Vector3;
  stuck: number;
  wait: number;
  bits: Bit[];
  /** Those he means with his great move, the nearest first. */
  aims: Robot[];
  /** Where his own ray ends now. */
  ray?: ReturnType<typeof hits>;
  rays: [Play, Effect][];
  /** What broke off: where it flies, and where the bones were then. */
  off: Map<string, { mesh: THREE.Mesh; back: THREE.Matrix4; bones: THREE.Matrix4[] }>;
}
const runs = (e: Effect) => e.layers.some((l) => l.extra?.run),
  draws = (e: Effect, as: string) => e.layers.some((l) => l.extra?.draw?.as === as),
  isTank = (r: Robot) => r.form === "tank",
  mid = (r: Robot): Vec3 => [r.pos.x, r.boxes[r.form]!.mid[1], r.pos.z],
  titleOf = (name: string) => (lib.mechs[name] ?? lib.creatures[name]!).title,
  way = (yaw: number, y = 0): Vec3 => [Math.sin(yaw), y, Math.cos(yaw)],
  free = (from: THREE.Vector3, to: THREE.Vector3, body = THICK) => !strike(BOXES, [from.x, 0.3, from.z], [to.x, 0.3, to.z], body),
  /** The shorter way round. */
  round = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

let player = new Player(24, extra),
  robots: Robot[] = [],
  /** Over him a line goes now: he comes, or he burns. One at a time. */
  lined: Robot | undefined,
  later: { left: number; run: () => void }[] = [],
  holes: { left: number; pos: THREE.Vector3 }[] = [],
  mists: { stop(): void }[] = [],
  screen: Screen,
  shared: Record<string, Effect> = {};
const after = (left: number, run: () => void) => void later.push({ left, run });

function make(name: string): Robot {
  const beast = lib.creatures[name],
    a = beast ? assembleCreature(beast, BODIES[beast.body]!, lib.effects) : assemble(lib.mechs[name]!, {}, lib),
    mech = buildMech(a),
    f = fighterOf(a),
    raw = skinOf(mech)!,
    bones = mech.skeleton.bones.length,
    slots = Object.keys(mech.pieces),
    place = placeIn(mech, a),
    m = new THREE.Matrix4();
  const show = () => new Show(f.bundle, { play: (e, pose) => begin(r, e, pose), step() {} }, (name) => r.node(name)),
    r: Robot = {
      name,
      mech,
      a,
      f,
      form: "",
      boxes: Object.fromEntries(
        f.forms.map((form) => {
          stand(mech, f.clips[f.stand(form)]!.sample(0), a);
          return [form, boxOf(mech)];
        }),
      ),
      pos: one(SPOTS).clone(),
      yaw: any(-3, 3),
      nose: 0,
      aim: 0,
      turret: 0,
      speed: 0,
      time: any(0, 1),
      hp: TOUGH,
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
        const first = hits(r, pose.pos, new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...pose.rot)).toArray());
        return { ...pose, skin: r.skin, reach: first.reach, ...(r.aims.length && { targets: r.aims.map(mid) }) };
      },
      show: show(),
      again: () => (r.show = show()),
    };
  return r;
}
/** Some corners of a piece, where they are now in the world. */
function corners(mesh: THREE.Mesh, many: number): THREE.Vector3[] {
  const n = mesh.geometry.getAttribute("position").count;
  return Array.from({ length: Math.min(n, many) }, (_, i) => mesh.getVertexPosition(Math.floor((i * n) / many), new THREE.Vector3()).applyMatrix4(mesh.matrixWorld)); // prettier-ignore
}
/** Around his armour, a little smaller: who shoots at a corner of the box must not hit air. */
function boxOf(mech: Robot["mech"]) {
  const box = new THREE.Box3().setFromPoints(
      Object.values(mech.pieces)
        .filter((p) => p.kind !== "module")
        .flatMap((p) => corners(p.mesh, 60)),
    ),
    [c, s] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
  return { mid: c.toArray() as Vec3, half: [Math.min(0.5, s.x * 0.4), s.y * 0.48, Math.min(0.6, s.z * 0.4)] as Vec3 };
}
/** An effect of his own great moment goes where he shoots: his ray, and the burn at its end. */
function led(r: Robot, e: Effect, pose: Pose): Pose {
  // What runs over the floor goes through robots, and a wall stops it.
  if (runs(e)) return { ...pose, reach: ray(WALLS, [pose.pos[0], 0.3, pose.pos[2]], along(pose), 30)?.reach } as Skinned;
  if (draws(e, "mark")) return { ...pose, ...aimed(r.ray!.pos, r.ray!.out) };
  if (!draws(e, "beam")) return pose;
  if (!r.ray) return { ...pose, reach: hits(r, pose.pos, along(pose)).reach } as Skinned; // it turns with him: no aim, only an end
  const to = r.ray!.pos.map((v, i) => v - pose.pos[i]!) as unknown as Vec3;
  return { ...pose, ...aimed(pose.pos as Vec3, to), reach: Math.hypot(...to) } as Skinned;
}
/** The Show gives what he plays a new pose in each picture. So it is led when it starts, and each time. */
function begin(r: Robot, e: Effect, pose: Pose): Play {
  if (!r.act || (!r.ray && !runs(e) && !draws(e, "beam"))) return player.play(e, pose);
  const play = player.play(e, led(r, e, pose));
  r.rays.push([play, e]);
  return play;
}
/** The first thing on a straight way: a wall, the floor or a robot. */
function hits(from: Robot, pos: Vec3 | readonly number[], to: Vec3): { reach: number; pos: Vec3; out: Vec3; who?: Robot } {
  const start = pos as Vec3;
  let best: ReturnType<typeof hits> = { reach: 30, pos: start.map((v, i) => v + to[i]! * 30) as unknown as Vec3, out: UP };
  const wall = ray(WALLS, start, to, 30);
  if (wall) best = wall;
  if (to[1] < 0 && -start[1] / to[1] < best.reach) {
    const reach = -start[1] / to[1];
    best = { reach, pos: [start[0] + to[0] * reach, 0.01, start[2] + to[2] * reach], out: UP };
  }
  for (const who of robots) {
    if (who === from || who.end) continue;
    const hit = ray([{ pos: mid(who), half: who.boxes[who.form]!.half, turn: who.yaw }], start, to, 30);
    if (hit && hit.reach < best.reach) best = { ...hit, who };
  }
  return best;
}
/** From here to what he shoots at. On the floor nobody stands, so the shot goes level, and a little down. A ship looks down at it. */
function line(r: Robot, from: Vec3, to: THREE.Vector3): Vec3 {
  if (!to.y && r.form !== "ship") return way(r.aim, -0.06);
  return to.clone().sub(new THREE.Vector3(...from)).normalize().toArray(); // prettier-ignore
}
/** The one who stands nearest to him. */
const nearest = (r: Robot): Robot | undefined =>
  robots.filter((o) => o !== r && !o.end).sort((x, y) => x.pos.distanceTo(r.pos) - y.pos.distanceTo(r.pos))[0];
/** Where a shot of his starts: the mouth of his gun, or before his chest. */
function barrel(r: Robot, to: THREE.Vector3): Pose {
  const tip = isTank(r) ? poseOf(r.mech.object.getObjectByName("muzzle_tank-gun_0")) : undefined,
    w = way(r.aim),
    far = r.boxes[r.form]!.half[2] + 0.3,
    from = (tip?.pos as Vec3 | undefined) ?? [r.pos.x + w[0] * far, mid(r)[1] * 1.1, r.pos.z + w[2] * far];
  return aimed(from, line(r, from, to));
}
const along = (p: Pose): Vec3 => new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...p.rot)).toArray(),
  play = (name: string, pose: Skinned) => player.play(shared[name]!, pose),
  from = (who: Robot) => new THREE.Vector3(...mid(who));

/** He turns to it. Of a tank only the turret does, and his hull stays. */
function face(r: Robot, to: THREE.Vector3) {
  r.aim = Math.atan2(to.x - r.pos.x, to.z - r.pos.z);
  if (!isTank(r)) r.yaw = r.aim;
  if (r.form === "ship") r.nose = Math.min(0.5, Math.atan2(mid(r)[1] - to.y, Math.hypot(to.x - r.pos.x, to.z - r.pos.z)));
}
/** `to`: with a height, it is somebody. Without one it is a place on the floor. */
function shoot(r: Robot, weapon: string, to: THREE.Vector3, move = state.move) {
  if (r.end || r.act?.done || (r.act && r !== robots[0])) return; // who changes his form cannot shoot
  if (weapon === "own" && r.f.clips[move]) return act(r, move, to);
  r.act = undefined;
  face(r, to);
  pose(r, 0);
  if (weapon === "blast") {
    const p = to.clone().setY(0.3),
      gun = `${r.form}-fire`;
    if (r.f.clips[gun]) act(r, gun);
    after(0.22, () => {
      play("blast", aimed(p.toArray(), UP));
      for (const who of robots) if (who !== r && from(who).setY(0.3).distanceTo(p) < 1.15) hurt(who, 2, p);
    });
  } else if (weapon === "hole") {
    play("singularity", aimed([to.x, 0.75, to.z], [-0.14, 1, 0.22]));
    holes.push({ left: 2.4, pos: to.clone().setY(0) });
  } else {
    const mouth = barrel(r, to),
      first = hits(r, mouth.pos, along(mouth));
    play("laser", { ...mouth, skin: r.skin, reach: first.reach });
    after(0.6, () => {
      const hit = hits(r, mouth.pos, along(mouth)); // who drove away in time is not hit
      play("laser-hit", aimed(hit.pos, hit.out));
      if (hit.who) hurt(hit.who, 1, new THREE.Vector3(...hit.pos));
    });
  }
}
/** One of his own moves. With `to` it is meant for somebody, and hurts who is in its way. His effects come with it by themselves. */
function act(r: Robot, clip: string, to?: THREE.Vector3) {
  const { f } = r,
    c = f.clips[clip]!,
    todo: Act["todo"] = [],
    move: Act = (r.act = { clip, time: 0, until: c.loop ? Math.max(1.8, c.time) : c.time, todo });
  [r.rays, r.ray, r.aims] = [[], undefined, []];
  if (!to) return;
  const kind = f.way(clip),
    lands = (hit: ReturnType<typeof hits>, much: number) => {
      r.show.tell("hit", aimed(hit.pos, hit.out));
      if (hit.who) hurt(hit.who, much, new THREE.Vector3(...hit.pos));
    };
  if (kind) face(r, to);
  if (kind === "blow") r.yaw = r.aim; // a tank rams with his hull
  if (kind === "skill") return great(r, clip, to, todo);
  pose(r, 0);
  if (kind === "beam") {
    const go = () => {
      const mouth = barrel(r, to);
      return hits(r, mouth.pos, along(mouth));
    };
    r.ray = go();
    todo.push({ at: f.beam(clip)!.at + 0.05, run: () => lands(go(), 2) });
  } else if (kind === "shots") {
    for (const { at, from } of c.shots!)
      todo.push({
        at: at + 0.05,
        run: () => {
          const gun = r.node(from);
          if (!gun) return; // somebody shot it off
          // From over his own feet: the mouth of a long gun is already inside somebody who stands near.
          const start: Vec3 = [r.pos.x, gun.pos[1]!, r.pos.z],
            [mine, there] = [along(gun), line(r, start, to)],
            side = Math.abs(round(Math.atan2(mine[0], mine[2]), Math.atan2(there[0], there[2]))) > 0.8; // a gun in his side shoots to the side
          lands(hits(r, start, side ? mine : there), 2 / c.shots!.length);
        },
      });
  } else if (kind === "blow") {
    const s = f.strike(clip) ?? { reach: 1, arc: [-30, 30] },
      far = Math.hypot(to.x - r.pos.x, to.z - r.pos.z),
      dash = to.y ? THREE.MathUtils.clamp(far - s.reach * 0.8, 0, 1.9) : 0;
    if (dash) move.dash = { v: new THREE.Vector3(...way(r.aim)).multiplyScalar(dash / c.hit!), until: c.hit! };
    todo.push({
      at: c.hit!,
      run: () => {
        const mine = new THREE.Vector3(...mid(r)),
          met = robots.filter((o) => {
            const d = from(o).sub(mine).setY(0),
              off = (round(r.yaw, Math.atan2(d.x, d.z)) * 180) / Math.PI;
            return o !== r && !o.end && d.length() - 0.35 < s.reach && off > s.arc[0] - 25 && off < s.arc[1] + 25;
          });
        for (const who of met) {
          const d = from(who).sub(mine),
            out = d.clone().negate().normalize();
          lands({ reach: 0, pos: from(who).addScaledVector(out, 0.35).toArray(), out: out.toArray(), who }, 2);
        }
        const wall = met.length ? undefined : ray(WALLS, [mine.x, 0.4, mine.z], way(r.yaw), s.reach);
        if (wall) lands(wall, 0);
      },
    });
  }
}
/** His great move. His effects say what it does, and when: see blows() in fighter.ts. */
function great(r: Robot, clip: string, to: THREE.Vector3, todo: Act["todo"]) {
  const c = r.f.clips[clip]!,
    /** What is on its way already comes down, even if he does something else by then. */
    when = (at: number, run: () => void) => (at < (c.free ?? c.time) ? void todo.push({ at, run }) : after(at, run));
  const far = (o: Robot) => o.pos.distanceTo(to.clone().setY(0)),
    foes = robots.filter((o) => o !== r && !o.end && (r === robots[0] || o === robots[0])).sort((x, y) => far(x) - far(y)),
    strikes = (who: Robot, much: number) => {
      const pos = from(who),
        out = r.pos.clone().sub(who.pos).setY(0).normalize();
      r.show.tell("hit", aimed(pos.clone().addScaledVector(out, 0.35).toArray(), out.toArray()));
      hurt(who, much, pos);
    };
  r.aims = foes.slice(0, 3);
  for (const b of r.f.blows(clip)) {
    if (b.how === "target") when(b.at, () => r.aims.filter((o) => !o.end).forEach((o) => strikes(o, 1)));
    else if (b.how === "round")
      when(b.at, () => robots.filter((o) => o !== r && !o.end && o.pos.distanceTo(r.pos) < 2.2).forEach((o) => strikes(o, 2))); // prettier-ignore
    else {
      // It looks at many moments who stands there now. Each one is hit once.
      const met = new Set<Robot>(),
        N = Math.max(1, Math.round(b.takes / 0.05));
      for (let n = 1; n <= N; n++)
        when(b.at + (b.takes * n) / N, () => {
          const here: Robot[] = [];
          if (b.how === "ray") {
            const pose = r.node(b.from),
              who = pose && hits(r, pose.pos, along(pose)).who;
            if (who) here.push(who);
          } else {
            const [x, , z] = way(r.yaw + THREE.MathUtils.degToRad(b.turn)),
              wall = ray(WALLS, [r.pos.x, 0.3, r.pos.z], [x, 0, z], 30)?.reach ?? 30,
              end = Math.min(wall, (b.long * n) / N);
            for (const o of robots) {
              const d = o.pos.clone().sub(r.pos),
                ahead = d.x * x + d.z * z;
              if (o !== r && !o.end && ahead > 0 && ahead < end + 0.5 && Math.abs(d.x * z - d.z * x) < b.wide / 2 + 0.45) here.push(o);
            }
          }
          for (const o of here) if (!met.has(o)) strikes(met.add(o) && o, 2);
        });
    }
  }
  todo.sort((x, y) => x.at - y.at);
}
/** He changes his form, if he has it. From tank to ship he stands up in between. */
function become(r: Robot, to: Form) {
  const [next] = r.f.change(r.form, to);
  if (!next || r.end || r.act?.done) return;
  act(r, next);
  r.act!.done = () => {
    r.form = next.startsWith("to-") ? to : "";
    r.aim = r.yaw;
    become(r, to);
    if (r === robots[0]) panel();
  };
}
/** `where` it hit him: the piece that is nearest to it breaks. */
function hurt(r: Robot, much: number, where: THREE.Vector3) {
  if (r.end || !much) return;
  if (r === robots[0] && state.shield) {
    const box = r.boxes[r.form]!;
    play("barrier", { ...aimed(mid(r), [where.x - r.pos.x, 0.25, where.z - r.pos.z]), scale: Math.max(0.72, Math.hypot(...box.half)) });
    return;
  }
  r.hp -= much;
  for (let n = 0; n < much; n++) split(r, near(r, where));
  if (r.hp <= 0) wreck(r);
  else if (isTank(r) && !r.act && r.f.clips["tank-hit"]) act(r, "tank-hit");
}
/** His end. If his author made one, it plays. Else he flies into pieces. */
function wreck(r: Robot) {
  if (r.end) return;
  r.act = undefined;
  const last = r.f.bundle.cues.filter((c) => c.clip === "shutdown");
  if (last.length && !r.form) {
    act(r, "shutdown");
    r.end = { left: 2.6, step: "falls" };
  } else if (last.length) {
    // A tank does not go down on his knee, but his end is the same.
    for (const c of last) {
      const at = r.node(c.from!);
      if (at) player.play(r.f.effects.get(c.play)!, at);
    }
    after(0.55, () => pieces(r).forEach((slot) => split(r, slot)));
    r.end = { left: 1.5, step: "falls" };
  } else {
    if (!r.form && r.f.clips.shutdown) act(r, "shutdown");
    play("blast", aimed(mid(r), UP));
    const all = pieces(r);
    all.forEach((slot, i) => after((i / all.length) * 0.5, () => split(r, slot)));
    r.end = { left: 0.55, step: "bursts" };
  }
  if (r !== robots[0]) $("wrecks").textContent = String(Number($("wrecks").textContent) + 1);
}
/** What can still break off. */
const pieces = (r: Robot) =>
  Object.entries(r.mech.pieces)
    .filter(([, p]) => p.kind !== "frame" && p.mesh.visible)
    .map(([slot]) => slot);
function near(r: Robot, to: THREE.Vector3): string | undefined {
  const far = (slot: string) => {
    const all = corners(r.mech.pieces[slot as keyof typeof r.mech.pieces]!.mesh, 12);
    return all.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(all.length).distanceTo(to); // prettier-ignore
  };
  return pieces(r)
    .map((slot) => [slot, far(slot)] as const)
    .sort((x, y) => x[1] - y[1])[0]?.[0];
}
/** A piece of his armour breaks off, with all that it carries. */
function split(r: Robot, slot: string | undefined) {
  if (!slot || r.end?.step === "gone") return;
  const were = pieces(r);
  if (!were.includes(slot)) return;
  const bones = r.mech.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, r.mech.skeleton.boneInverses[i]!)),
    bits = knock(r.mech, slot, r.show);
  for (const b of bits) {
    b.mesh.updateMatrixWorld(true);
    screen.loose(b.mesh, true);
  }
  r.bits.push(...bits);
  const left = new Set(pieces(r));
  for (const s of were) if (bits[0] && !left.has(s)) r.off.set(s, { mesh: bits[0].mesh, back: bits[0].mesh.matrixWorld.clone().invert(), bones });
}
function leave(r: Robot) {
  r.end = { left: 3, step: "gone" };
  r.act = undefined;
  r.mech.object.visible = false;
  if (lined === r) lined = undefined;
}
/** All that broke off is on him again. */
function mend(r: Robot) {
  for (const b of r.bits) screen.loose(b.mesh, false);
  r.bits = [];
  r.off.clear();
  for (const [slot, p] of Object.entries(r.mech.pieces)) if (!p.mesh.visible) r.mech.attach(slot as Parameters<typeof r.mech.attach>[0]);
  r.hp = TOUGH;
}
function come(r: Robot, to = one(SPOTS.filter((s) => robots.every((o) => o === r || o.pos.distanceTo(s) > 1.6)))) {
  mend(r);
  Object.assign(r, { end: undefined, act: undefined, goal: undefined, speed: 0, wait: any(2.5, 5) });
  r.pos.copy(to);
  r.mech.object.visible = true;
  pose(r, 0);
  if (!state.extras) return;
  lined = r;
  play("warp-in", { ...aimed([r.pos.x, 0.01, r.pos.z], UP), skin: r.skin });
  after(1.7, () => {
    if (lined === r) lined = undefined;
  });
}
function pose(r: Robot, dt: number) {
  const { f, form } = r,
    goes = r.speed > 0.2,
    clip = r.act?.clip ?? (goes ? f.go(form) : f.stand(form)),
    c = f.clips[clip]!,
    pace = (c.speed ?? 0) * rigOf(r.a).u; // at this speed his feet do not slide. Short legs run
  if (r.act) r.act.time += dt;
  else r.time += dt * (goes && pace ? THREE.MathUtils.clamp(r.speed / pace, 0.8, 2.6) : 1);
  const now = r.act?.time ?? r.time,
    t = c.loop ? now % c.time : Math.min(now, c.time),
    s = c.sample(t);
  r.mech.object.position.copy(r.pos);
  r.mech.object.rotation.set(r.nose, r.yaw, 0, "YXZ");
  const gun = isTank(r) && !c.fold ? r.a.modes?.tank : undefined,
    left = round(r.turret, round(r.yaw, r.aim));
  r.turret = gun ? r.turret + THREE.MathUtils.clamp(left, -dt * 14, dt * 14) : 0;
  stand(r.mech, gun ? turnTurret(s, gun, THREE.MathUtils.radToDeg(r.turret)) : s, r.a);
  r.mech.object.updateMatrixWorld(true);
  return { clip, t };
}
const SPEED: Record<Form, number> = { "": 2.4, tank: 2.1, ship: 3 };
/** He turns to where he wants to go, drives, and slides along what stands there. */
function drive(r: Robot, want: THREE.Vector3 | undefined, dt: number) {
  const top = r.name in lib.creatures ? 1.6 : (SPEED[r.form] ?? 1.6),
    legs = r.form !== "tank" && r.form !== "ship",
    busy = r.act && (legs || r.act.done),
    d = want && !busy && !r.end ? want.length() : 0;
  if (d > 0.05) {
    const to = round(r.yaw, Math.atan2(want!.x, want!.z));
    r.yaw += Math.sign(to) * Math.min(Math.abs(to), dt * (legs ? 9 : 4.2));
    r.speed += (Math.min(1, d) * top * Math.max(0, Math.cos(to)) - r.speed) * Math.min(1, dt * 7);
  } else r.speed *= Math.max(0, 1 - dt * 8);
  if (!r.act) r.nose *= Math.max(0, 1 - dt * 5);
  const step = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw)).multiplyScalar(r.speed * dt);
  if (r.act?.dash && r.act.time < r.act.dash.until) step.addScaledVector(r.act.dash.v, dt);
  for (const h of holes) if (h.pos.distanceTo(r.pos) < 1.9) step.addScaledVector(h.pos.clone().sub(r.pos).setY(0).normalize(), dt * 1.1);
  for (const o of robots) {
    const gap = r.pos.clone().sub(o.pos).setY(0);
    if (o !== r && !o.end && gap.length() < 1.1) step.addScaledVector(gap.normalize(), dt * 1.5);
  }
  for (let k = 0; k < 2 && !r.end; k++) {
    const hit = strike(r.form === "ship" ? EDGE : BOXES, [r.pos.x, 0.3, r.pos.z], [r.pos.x + step.x, 0.3, r.pos.z + step.z], THICK);
    if (!hit) break;
    const out = new THREE.Vector3(hit.out[0], 0, hit.out[2]);
    if (!hit.t) r.pos.set(hit.pos[0], 0, hit.pos[2]).addScaledVector(out, 1e-3);
    step.addScaledVector(out, -Math.min(0, step.dot(out)));
  }
  if (!r.end) r.pos.add(step);
}
/** What he does to somebody so far away, when nobody tells him: a blow if he is near, else what shoots. */
function choose(r: Robot, far: number): string | undefined {
  const can = r.f.moves(r.form).filter((n) => {
    const how = r.f.way(n);
    if (how === "skill" && r.f.blows(n).every((b) => b.how === "round")) return far < 2.2;
    return how === "blow" ? far < r.f.strike(n)!.reach + 1.5 : how;
  });
  return can.length ? one(can) : undefined;
}
/** Who has no hand on him goes from spot to spot, and shoots at whom he sees. */
function think(r: Robot, foes: readonly Robot[], dt: number, weapon: string): THREE.Vector3 | undefined {
  r.wait -= dt;
  r.stuck = r.speed < 0.3 && !r.act ? r.stuck + dt : 0;
  if (!r.goal || r.goal.distanceTo(r.pos) < 0.3 || r.stuck > 1.5) {
    const open = SPOTS.filter((s) => s.distanceTo(r.pos) > 0.8 && (r.form === "ship" || free(r.pos, s))),
      // not where another one is or goes, or they stand in a heap
      alone = open.filter((s) => robots.every((o) => o === r || (o.pos.distanceTo(s) > 1.8 && (o.goal?.distanceTo(s) ?? 9) > 1.8)));
    r.goal = one(alone.length ? alone : open.length ? open : SPOTS);
    r.stuck = 0;
    if (!r.act && r.f.forms.length > 1 && Math.random() < (r.f.best(r.form) ? 0.15 : 0.6)) become(r, one(r.f.forms.filter((f) => f !== r.form)));
  }
  const seen = foes.filter((f) => !f.end && free(r.pos, f.pos, 0.02)).sort((x, y) => x.pos.distanceTo(r.pos) - y.pos.distanceTo(r.pos))[0];
  if (isTank(r) && !r.act) {
    const to = seen ? Math.atan2(seen.pos.x - r.pos.x, seen.pos.z - r.pos.z) : r.yaw;
    r.aim += round(r.aim, to) * Math.min(1, dt * (seen ? 5 : 2));
  }
  if (seen && r.wait < 0 && !r.act) {
    const move = choose(r, seen.pos.distanceTo(r.pos));
    if (weapon !== "own" || move) shoot(r, weapon, from(seen), move);
    else if (r.f.best(r.form)) shoot(r, "laser", from(seen));
    r.wait = (r === robots[0] ? 1.9 : any(4, 7)) * (film ? 0.6 : 1);
  }
  return r.goal.clone().sub(r.pos);
}
// ---- the hand
const keys = new Set<string>(),
  ground = new THREE.Vector3(),
  UPWARD = new THREE.Vector3(0, 1, 0),
  cam = new THREE.PerspectiveCamera(38, 1, 0.1, 60),
  canvas = $<HTMLCanvasElement>("view"),
  KEYS: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }, // prettier-ignore
  WEAPONS = ["laser", "blast", "own", "hole", "break"];
let stick: { id: number; x: number; y: number; dx: number; dy: number; moved: boolean } | undefined,
  clock = 0,
  auto = 0;
const taps = new Set<number>();
const touched = () => {
  state.touched = clock;
  $("tip").hidden = true;
};
function under(e: PointerEvent): THREE.Ray {
  const box = canvas.getBoundingClientRect(),
    cast = new THREE.Raycaster();
  cast.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), cam);
  return cast.ray;
}
const floor = (r: THREE.Ray, y = 0.3) => r.intersectPlane(new THREE.Plane(UPWARD, -y), ground)?.clone().setY(0); // prettier-ignore
/** Everybody who is under the finger, the nearest first. */
const tapped = (r: THREE.Ray, more = 1) =>
  robots
    .flatMap((who) => {
      const { half } = who.boxes[who.form]!,
        hit =
          !who.end &&
          ray([{ pos: mid(who), half: half.map((v) => v * more) as unknown as Vec3, turn: who.yaw }], r.origin.toArray(), r.direction.toArray(), 40);
      return hit ? [{ who, reach: hit.reach }] : [];
    })
    .sort((x, y) => x.reach - y.reach)
    .map((h) => h.who);
/** The piece under the finger breaks off, from anybody. The last one is his end. */
function pick(r: THREE.Ray) {
  const cast = new THREE.Raycaster(r.origin, r.direction);
  for (const who of tapped(r, 1.5)) {
    const hit = pieces(who)
      .flatMap((slot) => {
        const mesh = who.mech.pieces[slot as keyof typeof who.mech.pieces]!.mesh as THREE.SkinnedMesh;
        mesh.computeBoundingSphere(); // he moved since the last time
        const first = cast.intersectObject(mesh, false)[0];
        return first ? [{ slot, far: first.distance }] : [];
      })
      .sort((x, y) => x.far - y.far)[0];
    if (!hit) continue;
    split(who, hit.slot);
    if (!pieces(who).length) wreck(who);
    return;
  }
}
canvas.addEventListener("pointerdown", (e) => {
  if (state.paused) return pause(false);
  if (stick) return void taps.add(e.pointerId); // one finger drives, another one shoots
  stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (stick?.id === e.pointerId) {
    [stick.dx, stick.dy] = [e.clientX - stick.x, e.clientY - stick.y];
    if (Math.hypot(stick.dx, stick.dy) > 14) {
      stick.moved = true;
      touched();
    }
  }
  const me = robots[0],
    p = me && isTank(me) && !me.act ? floor(under(e)) : undefined;
  if (p && me && !state.paused && e.pointerType === "mouse" && !stick?.moved) me.aim = Math.atan2(p.x - me.pos.x, p.z - me.pos.z);
});
canvas.addEventListener("pointerup", (e) => {
  const drives = stick?.id === e.pointerId;
  if (taps.delete(e.pointerId) || (drives && !stick!.moved)) {
    const r = under(e),
      p = floor(r),
      foe = tapped(r).find((who) => who !== robots[0]);
    touched();
    if (state.weapon === "break") pick(r);
    else if (p && robots[0])
      shoot(robots[0], state.weapon, foe ? from(foe) : p.clamp(new THREE.Vector3(-5.4, 0, -3.5), new THREE.Vector3(5.4, 0, 3.5)));
  }
  if (drives) stick = undefined;
});
canvas.addEventListener("pointercancel", (e) => {
  taps.delete(e.pointerId);
  if (stick?.id === e.pointerId) stick = undefined;
});
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const n = Number(e.key) - 1;
  if ((e.target as HTMLElement).tagName === "SELECT") return;
  if (WEAPONS[n]) arm(WEAPONS[n]);
  else if (e.code === "KeyQ" && robots[0]) {
    cast(robots[0]);
    touched();
  } else if (e.code === "KeyF" && robots[0]) {
    const { forms } = robots[0].f;
    become(robots[0], forms[(forms.indexOf(robots[0].form) + 1) % forms.length]!);
    touched();
  } else if (KEYS[e.code]) {
    keys.add(e.code);
    touched();
    e.preventDefault();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("blur", () => keys.clear());
function hand(): THREE.Vector3 | undefined {
  const v = new THREE.Vector3();
  for (const k of keys) v.add(new THREE.Vector3(KEYS[k]![0], 0, KEYS[k]![1]));
  if (stick?.moved) v.set(stick.dx, 0, stick.dy).multiplyScalar(1 / 60);
  return v.lengthSq() ? v.clampLength(0, 1) : undefined;
}

// ---- the picture
function step(dt: number) {
  clock += dt;
  const [me, ...others] = robots as [Robot, ...Robot[]],
    way = hand();
  if (way) state.touched = clock;
  const idle = clock - state.touched > 15 && !state.still;
  if (idle && (auto -= dt) < 0) {
    auto = film ? 2.8 : 6; // nobody plays: he shows one weapon after the other
    arm(WEAPONS[(WEAPONS.indexOf(state.weapon) + 1) % 4]!);
  }
  for (const r of robots) {
    const mine = r === me && !idle,
      want = mine ? way : state.still ? undefined : think(r, r === me ? others : [me], dt, r === me ? state.weapon : "own");
    drive(r, want, dt);
    const { clip, t } = pose(r, dt);
    r.show.step(dt, clip, t);
    r.rays = r.rays.filter(([play]) => (player.playing as readonly Play[]).includes(play));
    for (const [play, e] of r.rays) play.pose = led(r, e, play.pose);
    const now = r.act;
    while (now?.todo.length && now.time >= now.todo[0]!.at) now.todo.shift()!.run();
    // You see all of a move of yours, unless you want to go.
    if (now && r.act === now && !r.end && now.time >= (mine && !way ? now.until : Math.min(now.until, r.f.clips[now.clip]!.free ?? now.until))) {
      r.act = undefined;
      now.done?.();
    }
    fly(r, dt);
    if (r.end && (r.end.left -= dt) < 0) {
      if (r.end.step === "gone") {
        if (!lined) come(r);
      } else if (r.end.step !== "falls" || !state.extras) leave(r);
      else if (!lined) {
        lined = r;
        play("ash", { ...aimed([r.pos.x, 0.01, r.pos.z], UP), skin: r.skin });
        r.end = { left: 1.75, step: "burns" };
      }
    }
  }
  for (const h of holes) {
    h.left -= dt;
    if (h.left < 0) for (const who of others) if (who.pos.distanceTo(h.pos) < 1.2) hurt(who, 2, h.pos);
  }
  holes = holes.filter((h) => h.left > 0);
  for (const l of later) l.left -= dt;
  const due = later.filter((l) => l.left <= 0);
  later = later.filter((l) => l.left > 0);
  for (const l of due) l.run();
  player.step(dt);
  look(dt);
}
/** What broke off falls, and bounces off the walls as the sparks do. */
function fly(r: Robot, dt: number) {
  for (const b of r.bits) {
    const from = b.mesh.position.toArray(),
      hit = strike(BOXES, from, b.mesh.position.clone().addScaledVector(b.v, dt).toArray(), b.half);
    if (!hit) continue;
    const out = new THREE.Vector3(...hit.out);
    b.v.addScaledVector(out, -1.5 * Math.min(0, b.v.dot(out)));
    b.mesh.position.set(...hit.pos).addScaledVector(out, 1e-3);
  }
  fall(r.bits, dt);
  for (const b of r.bits) b.mesh.updateMatrixWorld(true);
}
const middle = new THREE.Vector3();
function look(dt: number) {
  const me = robots[0]!,
    tall = THREE.MathUtils.clamp(1.6 / cam.aspect, 1, 1.35),
    high = film ? 3.8 : 3.3,
    d = (high / Math.tan((cam.fov * Math.PI) / 360)) * tall,
    room = Math.max(0, 5.9 - high * tall * cam.aspect);
  middle.lerp(
    new THREE.Vector3(THREE.MathUtils.clamp(me.pos.x, -room, room), 0, THREE.MathUtils.clamp(me.pos.z * 0.6 + 0.1, -1.1, 1.3)),
    Math.min(1, dt * 3),
  );
  cam.position.set(middle.x, d * 0.8, middle.z + d * 0.6);
  cam.lookAt(middle);
  cam.updateMatrixWorld();
}
const told = () => (state.told ? WALLS : []);
let sharp = Math.min(devicePixelRatio, 1.5),
  last = 0,
  seen = true,
  slow = 0,
  shown = 0,
  pictures = 0;
function size() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  screen.size(w, h, sharp);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
const alive = () =>
  player.batches.reduce((n, b) => {
    const many = b.part && b.layer.extra?.sim ? Math.min(b.packed[MANY]!, Math.max(1, Math.floor((screen.most * b.plays) / b.room))) : 1;
    return n + (b.layer.draw.as === "light" ? 0 : (b.head - b.tail) * many);
  }, 0);
const picture = () => screen.draw(cam, told(), lined);
function tick(t: number) {
  requestAnimationFrame(tick);
  const real = (t - last) / 1000;
  last = t;
  if (!seen || state.paused) return;
  slow = real > 0.024 && real < 0.5 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 40 && sharp > 0.75) {
    sharp = Math.max(0.75, sharp * 0.8); // too slow for a while: fewer pixels
    slow = 0;
    size();
  }
  step(Math.min(0.05, real) * (state.slow ? 0.2 : 1));
  picture();
  pictures++;
  if (t - shown > 400) {
    $("many").textContent = alive().toLocaleString("en");
    $("fps").textContent = String(Math.round((pictures * 1000) / (t - shown)));
    [shown, pictures] = [t, 0];
  }
}

// ---- the buttons
const press = (group: string, value: string) => {
  for (const b of document.querySelectorAll<HTMLElement>(`[data-${group}]`)) b.setAttribute("aria-pressed", String(b.dataset[group] === value));
};
function arm(weapon: string) {
  state.weapon = weapon;
  press("weapon", weapon);
  for (const p of document.querySelectorAll<HTMLElement>("[data-says]")) p.hidden = p.dataset.says !== weapon;
}
function pause(on: boolean) {
  state.paused = on;
  $("pause").textContent = on ? "Play" : "Pause";
}
const button = (text: string, data: Record<string, string>, pressed?: boolean) => {
    const b = Object.assign(document.createElement("button"), { textContent: text });
    Object.assign(b.dataset, data);
    if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
    return b;
  },
  /** "tank-fire" of a tank is "Fire". */
  nice = (clip: string, form: Form = "") => {
    const s = (form && clip.startsWith(`${form}-`) ? clip.slice(form.length + 1) : clip).replaceAll("-", " ");
    return s[0]!.toUpperCase() + s.slice(1);
  };
/** What you can do as the one you are now. */
const named = (r: Robot, clip: string) => (clip === r.f.skill?.move ? r.f.skill.title : nice(clip, r.form));
/** From any form: he stands up first. */
function cast(r: Robot) {
  const { skill } = r.f;
  if (!skill || r.end || r.act?.done) return;
  const go = () => {
    const foe = nearest(r);
    shoot(r, "own", foe ? from(foe) : r.pos.clone().add(new THREE.Vector3(...way(r.yaw, 0))), skill.move);
  };
  if (!r.form) return go();
  become(r, "");
  const done = r.act!.done!;
  r.act!.done = () => (done(), go());
}
function panel() {
  const { f, form, name } = robots[0]!,
    moves = f.moves(form),
    many = lib.many[name]!;
  if (!moves.includes(state.move)) state.move = f.best(form) ?? moves[0] ?? "";
  $("forms").replaceChildren(...f.forms.map((to) => button(to ? nice(to) : nice(lib.creatures[name]?.body ?? "robot"), { form: to }, to === form)));
  $("form").hidden = f.forms.length < 2;
  $("skills").hidden = !f.skill;
  $("skill").textContent = f.skill?.title ?? "";
  $("moves").replaceChildren(
    ...moves.map((n) => {
      const b = button(named(robots[0]!, n), { move: n }, n === state.move);
      b.classList.toggle("shows", f.shows(n));
      return b;
    }),
  );
  $("own").textContent = state.move ? named(robots[0]!, state.move) : "His move";
  $("brings").textContent =
    many > 1
      ? `${titleOf(name)} brings ${many} effects. A dot marks a move that shows one.`
      : `${titleOf(name)} has only the sparks of his armour when it breaks.`;
}
const built = new Map<string, Robot>();
/** A new round. `who` is yours, and three others are there too. */
function start(who = state.who) {
  state.who = who;
  for (const r of robots) for (const b of r.bits) screen.loose(b.mesh, false);
  player = new Player(24, state.extras ? extra : undefined);
  screen.use(player);
  [later, holes, lined] = [[], [], undefined];
  const mix = CAST.filter((n) => n !== who).slice(0, 3),
    cast = [who, ...mix.map((n, i) => (state.foes ? `${state.foes}/${i}` : n))]; // three of a kind are three robots
  for (const n of built.keys()) if (!cast.includes(n)) built.delete(n); // the screen throws them away
  for (const n of cast) if (!built.has(n)) built.set(n, make(n.split("/")[0]!));
  robots = cast.map((n) => built.get(n)!);
  for (const r of robots) {
    r.again();
    r.form = r.f.forms.includes("tank") ? "tank" : "";
  }
  shared = Object.fromEntries(Object.entries(lib.effects!).map(([n, e]) => [n, dress(e, lib.mechs[who] ?? lib.creatures[who])]));
  screen.put(robots, WALLS);
  for (const [i, r] of robots.entries()) {
    const extras = state.extras;
    state.extras = false; // all are there at once, without the entrance
    come(r, SPOTS[[10, 3, 7, 0][i]!]);
    r.aim = r.yaw;
    state.extras = extras;
  }
  mists = state.extras ? [play("mist", { ...aimed([1.7, 0.15, 2.4], UP), skin: robots[0]!.skin })] : [];
  for (const [i, r] of robots.entries())
    if (i || !state.extras) player.play({ ...shared.mist!, name: "body", layers: [] }, { ...aimed([0, 0, 0], UP), skin: r.skin } as Skinned); // he moves the air too
  middle.set(robots[0]!.pos.x, 0, 0);
  look(1);
  state.move = "";
  panel();
}
/** The lists of everybody, those with the most effects first. */
function lists() {
  const all = Object.keys(lib.many).sort((a, b) => lib.many[b]! - lib.many[a]! || titleOf(a).localeCompare(titleOf(b))),
    group = (label: string, names: string[]) => {
      const g = Object.assign(document.createElement("optgroup"), { label });
      g.append(...names.map((n) => new Option(lib.many[n]! > 1 ? `${titleOf(n)} (${lib.many[n]})` : titleOf(n), n)));
      return g;
    };
  for (const id of ["who", "foes"])
    $(id).append(
      group("Robots (effects)", all.filter((n) => n in lib.mechs && lib.many[n]! > 1)),
      group("Creatures (effects)", all.filter((n) => n in lib.creatures)),
      group("Other robots", all.filter((n) => n in lib.mechs && lib.many[n]! < 2)),
    ); // prettier-ignore
}
/** Building a robot takes a moment, so the page says so first. */
function anew(what: Partial<Pick<typeof state, "who" | "foes">>) {
  Object.assign(state, what);
  say(`Building ${titleOf(what.who ?? (what.foes || state.who))}…`);
  requestAnimationFrame(() =>
    setTimeout(() => {
      start();
      $("wait").hidden = true;
      history.replaceState(null, "", `#${state.who}`);
      if (state.paused) still();
    }),
  );
}
const still = () => {
  step(1 / 60);
  picture();
};
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("button"),
    me = robots[0];
  if (!b || !me) return;
  const { weapon, form, move, told: walls, extras } = b.dataset;
  touched();
  if (weapon) arm(weapon);
  else if (form !== undefined) become(me, form);
  else if (move) {
    if (me.f.way(move)) {
      state.move = move;
      press("move", move);
      $("own").textContent = named(me, move);
      arm("own");
      const foe = nearest(me);
      shoot(me, "own", foe ? from(foe) : me.pos.clone().add(new THREE.Vector3(...way(me.yaw, 0))));
    } else if (!me.end && !me.act?.done) act(me, move);
  } else if (walls) press("told", String((state.told = walls === "true")));
  else if (extras) {
    press("extras", String((state.extras = extras === "true")));
    start();
  } else if (b.id === "skill") cast(me);
  else if (b.id === "wreck") for (const o of robots.slice(1)) wreck(o);
  else if (b.id === "wreck-me") wreck(me);
  else if (b.id === "mend") for (const o of robots.filter((o) => !o.end)) mend(o);
  else if (b.id === "still") b.setAttribute("aria-pressed", String((state.still = !state.still)));
  else if (b.id === "shield") b.setAttribute("aria-pressed", String((state.shield = !state.shield)));
  else if (b.id === "slow") b.setAttribute("aria-pressed", String((state.slow = !state.slow)));
  else if (b.id === "pause") pause(!state.paused);
  if (!state.paused || b.id === "pause") return;
  if (form !== undefined || move || ["skill", "wreck", "wreck-me", "mend"].includes(b.id))
    pause(false); // nothing of that is seen while time stands still
  else still();
});
for (const id of ["who", "foes"] as const) $(id).addEventListener("change", (e) => anew({ [id]: (e.target as HTMLSelectElement).value }));
const say = (text: string) => {
  $("wait").textContent = text;
  $("wait").hidden = false;
};
const lineEffects = [lib.effects!["warp-in"]!, lib.effects!.ash!].map((e) => dress(e));
try {
  screen = (navigator.gpu && (await chip(canvas).catch(() => undefined))) || old(canvas, lineEffects);
} catch (e) {
  say("This browser cannot draw in 3D.");
  throw e;
}
$("chip").textContent = screen.lost ? "" : "No WebGPU: fewer sparks";
void screen.lost?.then(() => {
  pause(true);
  say("The graphics chip stopped. Load the page again.");
});
lists();
const asked = decodeURIComponent(location.hash.slice(1));
if (asked in lib.many) state.who = asked;
$<HTMLSelectElement>("who").value = state.who;
start();
size();
arm("laser");
pause(state.paused);
step(1 / 60);
picture();
new ResizeObserver(() => {
  size();
  if (state.paused) picture();
}).observe(canvas);
new IntersectionObserver(([e]) => (seen = e!.isIntersecting)).observe(canvas);
$("wait").hidden = true;
document.body.classList.toggle("film", film); // only the picture
if (film)
  Object.assign(window, { film: (dt: number) => (step(dt), picture()), step, robots: () => robots, playing: () => player.playing, count: alive });
else requestAnimationFrame(tick);
void mists;
