// The arena: you against a puppet, to try out every move. The walls and the robots are real for every spark.
//
//   this file          who is where, who shoots at whom, what the hand does
//   yard.ts            the walls, crates and drums: what breaks, what comes back, the way round it
//   hud.ts             life, numbers, and the shape of a move on the floor
//   fighter.ts         what each of them can do: his forms, his moves, and which ones bring effects
//   fx/show.ts         plays what each robot brings with him: his ray, his burn, his end
//   fx/extra           the particles. The game tells them its walls:  () => told
//   screens.ts         the picture
import * as THREE from "three";
import { type Play, Player, type Pose, aimed } from "../fx/core.ts";
import { MANY, extra } from "../fx/extra/core.ts";
import type { Skinned } from "../fx/extra/skin.ts";
import { ray } from "../fx/extra/solids.ts";
import type { Effect, Vec3 } from "../fx/format.ts";
import { BODIES } from "../bodies/index.ts";
import { type Creature, assembleCreature } from "../src/body.ts";
import { type Assembly, assemble, buildMech } from "../src/build.ts";
import { dress } from "../src/effects.ts";
import { turnTurret } from "../src/modes.ts";
import type { Library } from "../src/types.ts";
import { CAST } from "./cast.ts";
import { type Bit, fall, knock, placeIn, showOf, type Shows } from "./bits.ts";
import type { HurtEvent } from "../fx/events.ts";
import { touches } from "../fx/fight.ts";
import { ROUND } from "../src/facts.ts";
import { type Fighter, type Form, SLIDE, fighterOf } from "./fighter.ts";
import { icon, makeHud } from "./hud.ts";
import { poseOf } from "./particles.ts";
import { type Actor, type Screen, chip, old } from "./screens.ts";
import { rigOf } from "../src/rig.ts";
import { skinOf } from "./skin.ts";
import { stand } from "./stand.ts";
import { SPOTS, Yard } from "./yard.ts";

declare global {
  interface Window {
    /** `many`: how many effects each design brings. */
    ARENA: Library & { creatures: Record<string, Creature>; many: Record<string, number> };
    /** For the film of the arena: one picture, so many seconds after the last one. */
    film?: (dt: number) => void;
  }
}
type Tool = "" | "laser" | "blast" | "hole" | "break";
const lib = window.ARENA,
  $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T,
  any = (a: number, b: number) => a + Math.random() * (b - a),
  one = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!,
  UP: Vec3 = [0, 1, 0],
  /** The film of the website: from farther away, and nobody waits long. */
  film = location.hash === "#film",
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
  /** How many blows he takes. Each one breaks a piece off. */
  TOUGH = film ? 5 : 10,
  /** So long he is gone. */
  GONE = 3,
  state = {
    who: CAST[0] as string,
    /** The puppet. */
    foe: CAST[1] as string,
    three: film,
    /** The puppet stands still. Else it fights. */
    still: !film,
    /** What a click does, until you choose something else. "": his quick shot or blow. */
    tool: "" as Tool,
    shield: true,
    told: true,
    extras: true,
    slow: false,
    paused: calm,
    /** Somebody plays. Before that, he shows what he can do by himself. */
    met: false,
  };

interface Act {
  clip: string;
  time: number;
  /** When it is over, if nobody wants something else before that. */
  until: number;
  /** What it does to others, each thing at its moment. */
  todo: { at: number; run: () => void }[];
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
  show: Shows<{ play(effect: Effect, pose: Pose): Play; step(): void }>;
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
  /** Where he stood first: there a puppet comes back. */
  home: THREE.Vector3;
  /** A slide: so many metres a second, so long. */
  push?: { v: THREE.Vector3; left: number };
  stuck: number;
  wait: number;
  bits: Bit[];
  /** Those he means with his great move, the nearest first. */
  aims: Robot[];
  /** Or only a place, if nobody is there. */
  spot?: Vec3;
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
  yard = new Yard(),
  /** The shorter way round. */
  round = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

let player = new Player(24, extra),
  robots: Robot[] = [],
  /** What the hand told you: a way to go, and whom to hit. */
  order: { way: THREE.Vector3[]; foe?: Robot; fresh: number } | undefined,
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
  const show = () => showOf(f.bundle, f.clips, { play: (e: Effect, pose: Pose) => begin(r, e, pose), step() {} }, (name) => r.node(name)),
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
      home: SPOTS[0]!,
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
        return { ...pose, skin: r.skin, reach: first.reach, ...((r.spot || r.aims.length) && { targets: r.spot ? [r.spot] : r.aims.map(mid) }) };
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
  // What runs over the floor goes through robots, and breaks what stands there. Only the edge stops it.
  if (runs(e)) {
    const [a, , c] = along(pose),
      far = new Map<number, number>(),
      to = (turn: number) => ray(yard.edge, [pose.pos[0], 0.3, pose.pos[2]], way(Math.atan2(a, c) + THREE.MathUtils.degToRad(turn)), 30)?.reach ?? 30;
    return { ...pose, reach: (turn: number) => far.get(turn) ?? (far.set(turn, to(turn)), far.get(turn)!) } as Skinned;
  }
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
  const wall = ray(yard.solids, start, to, 30);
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
function shoot(r: Robot, weapon: Tool, to: THREE.Vector3, move?: string) {
  if (r.end || r.act?.done || (r.act && r !== robots[0])) return; // who changes his form cannot shoot
  if (!weapon && move) return act(r, move, to);
  r.act = undefined;
  face(r, to);
  pose(r, 0);
  if (weapon === "blast") {
    const p = to.clone().setY(0.3),
      gun = `${r.form}-fire`;
    if (r.f.clips[gun]) act(r, gun);
    after(0.22, () => {
      play("blast", aimed(p.toArray(), UP));
      burst(p, 1.15, 2, r);
    });
  } else if (weapon === "hole") {
    play("singularity", aimed([to.x, 0.75, to.z], [-0.14, 1, 0.22]));
    holes.push({ left: 2.4, pos: to.clone().setY(0) });
    for (const t of [0.5, 1, 1.5]) after(t, () => crash(to, 0.6 + t * 0.6, 1, 1)); // it tears the yard apart
  } else {
    const mouth = barrel(r, to),
      first = hits(r, mouth.pos, along(mouth));
    play("laser", { ...mouth, skin: r.skin, reach: first.reach });
    after(0.6, () => {
      const hit = hits(r, mouth.pos, along(mouth)); // who drove away in time is not hit
      play("laser-hit", aimed(hit.pos, hit.out));
      reached(hit, 1);
    });
  }
}
/** What it does to who or what stands there. */
function reached({ who, pos }: ReturnType<typeof hits>, much: number) {
  const at = new THREE.Vector3(...pos);
  if (who) hurt(who, much, at);
  else crash(at, 0.35, 1);
}
/** Something big goes off here: it hurts all who are near, but for him who did it. */
function burst(at: THREE.Vector3, far: number, much: number, by?: Robot) {
  for (const who of robots) if (who !== by && Math.hypot(who.pos.x - at.x, who.pos.z - at.z) < far) hurt(who, much, at);
  crash(at, far, 2, 5);
}
/** Breaks what stands near. A drum of fuel goes off, and lights the next one. */
function crash(at: THREE.Vector3, far: number, much: number, push = 3) {
  const broken = yard.smash(at, far, much, push);
  for (const { stuff, solid } of broken.filter((b, i) => b.stuff === "fuel" || i < 2)) {
    const pos = new THREE.Vector3(...solid.pos);
    if (stuff !== "fuel") play("dust", { ...aimed([pos.x, 0.05, pos.z], UP), scale: 0.8 });
    else
      after(any(0.06, 0.16), () => {
        play("blast", aimed(pos.toArray(), UP));
        burst(pos, 1.5, 2);
      });
  }
}
/** One of his own moves. With `to` it is meant for somebody, and hurts who is in its way. His effects come with it by themselves. */
function act(r: Robot, clip: string, to?: THREE.Vector3) {
  const { f } = r,
    c = f.clips[clip]!,
    todo: Act["todo"] = [];
  r.act = { clip, time: 0, until: c.loop ? Math.max(1.8, c.time) : c.time, todo };
  [r.rays, r.ray, r.push] = [[], undefined, undefined]; // whom he meant stays: what is on its way still comes down
  if (!to) return;
  const kind = f.way(clip),
    lands = (hit: ReturnType<typeof hits>, much: number) => {
      r.show.tell("hit", aimed(hit.pos, hit.out));
      reached(hit, much);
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
      dash = to.y ? THREE.MathUtils.clamp(far - s.reach * 0.8, 0, SLIDE) : 0;
    if (dash) r.push = { v: new THREE.Vector3(...way(r.aim)).multiplyScalar(dash / c.hit!), left: c.hit! };
    todo.push({
      at: c.hit!,
      run: () => {
        const mine = new THREE.Vector3(...mid(r)),
          met = robots.filter((o) => o !== r && !o.end && f.hurts(clip).some((h) => h.how === "fan" && struck(r, h, 0, o)));
        for (const who of met) {
          const d = from(who).sub(mine),
            out = d.clone().negate().normalize();
          lands({ reach: 0, pos: from(who).addScaledVector(out, 0.35).toArray(), out: out.toArray(), who }, 2);
        }
        const wall = met.length ? undefined : ray(yard.solids, [mine.x, 0.3, mine.z], way(r.yaw), s.reach);
        if (wall) lands(wall, 0);
      },
    });
  }
}
/** The same question that a game asks. */
const struck = (r: Robot, h: HurtEvent, age: number, o: Robot, targets?: THREE.Vector3[]) =>
  touches(h, age, { pos: r.pos.toArray(), yaw: r.yaw, targets: targets?.map((p) => p.toArray()) }, { pos: o.pos.toArray(), radius: 0.45 });
/** His great move. His effects say what it does, and when: see hurtsOf() in facts.ts. */
function great(r: Robot, clip: string, to: THREE.Vector3, todo: Act["todo"]) {
  const c = r.f.clips[clip]!,
    /** What is on its way already comes down, even if he does something else by then. */
    when = (at: number, run: () => void) => (at < (c.free ?? c.time) ? void todo.push({ at, run }) : after(at, run));
  const place = to.clone().setY(0),
    far = (o: Robot) => o.pos.distanceTo(place),
    foes = robots.filter((o) => o !== r && !o.end && (r === robots[0] || o === robots[0])).sort((x, y) => far(x) - far(y)),
    /** All of his blows together. */
    all = r.f.hurts(clip),
    strikes = (who: Robot, { share }: HurtEvent) => {
      const pos = from(who),
        out = r.pos.clone().sub(who.pos).setY(0).normalize();
      r.show.tell("hit", aimed(pos.clone().addScaledVector(out, 0.35).toArray(), out.toArray()));
      hurt(who, Math.max(1, Math.round(3 * share)), pos);
    };
  // Whom he means: who stands where the hand points, and from him on to the others. Nobody there? Then the place.
  const aims = foes[0] && far(foes[0]) < 1.3 ? foes.slice(0, 3) : [];
  [r.aims, r.spot] = [aims, aims.length ? undefined : [place.x, 0.6, place.z]];
  /** Lines and rays hurt each one once, also where two of them cross. */
  const met = new Set<Robot>();
  for (const b of all) {
    if (b.how === "target")
      when(b.at, () => {
        // Who ran into it is hit too.
        const places = aims.length ? aims.map((o) => o.pos.clone()) : [place];
        for (const p of places) crash(p, 0.8, 2);
        for (const o of robots) if (o !== r && !o.end && struck(r, b, 0, o, places)) strikes(o, b);
      });
    else if (b.how === "round")
      when(b.at, () => {
        crash(r.pos, b.reach, 2, 4);
        for (const o of robots) if (o !== r && !o.end && struck(r, b, 0, o)) strikes(o, b);
      });
    else if (b.how === "ray" || b.how === "line") {
      // It looks at many moments who stands there now.
      const takes = (b.until ?? b.at) - b.at,
        N = Math.max(1, Math.round(takes / 0.05));
      for (let n = 1; n <= N; n++)
        when(b.at + (takes * n) / N, () => {
          const here: Robot[] = [];
          if (b.how === "ray") {
            const pose = r.node(b.from),
              hit = pose && hits(r, pose.pos, along(pose));
            if (hit?.who) here.push(hit.who);
            else if (hit) crash(new THREE.Vector3(...hit.pos), 0.3, 0.5);
          } else {
            const [x, , z] = way(r.yaw + THREE.MathUtils.degToRad(b.turn)),
              wall = ray(yard.edge, [r.pos.x, 0.3, r.pos.z], [x, 0, z], 30)?.reach ?? 30,
              end = Math.min(wall, (b.long * n) / N);
            crash(new THREE.Vector3(r.pos.x + x * end, 0, r.pos.z + z * end), b.wide / 2 + 0.1, 1);
            here.push(...robots.filter((o) => o !== r && !o.end && struck(r, b, (takes * n) / N, o)));
          }
          for (const o of here) if (!met.has(o)) strikes(met.add(o) && o, b);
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
  hud.number(from(r).setY(r.boxes[r.form]!.half[1] * 2), String(Math.round(much * 100)), r === robots[0]);
  const was = r.hp;
  r.hp -= much;
  // Each whole blow is one piece.
  for (let n = Math.ceil(was) - Math.ceil(r.hp); n > 0; n--) split(r, near(r, where));
  if (r.hp <= 0) wreck(r);
  else if (isTank(r) && !r.act && r.f.clips["tank-hit"]) act(r, "tank-hit");
}
/** His end. If his author made one, it plays. Else he flies into pieces. */
function wreck(r: Robot) {
  if (r.end) return;
  r.act = undefined;
  r.hp = 0;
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
    crash(r.pos, 1, 2, 4);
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
  r.end = { left: GONE, step: "gone" };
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
const empty = (s: THREE.Vector3, r: Robot) => robots.every((o) => o === r || o.end || o.pos.distanceTo(s) > 1.4);
/** A puppet that stands still is back where it was. */
const where = (r: Robot) => (state.still && empty(r.home, r) ? r.home : one(SPOTS.filter((s) => empty(s, r))));
function come(r: Robot, to = where(r)) {
  mend(r);
  Object.assign(r, { end: undefined, act: undefined, push: undefined, goal: undefined, speed: 0, wait: any(2.5, 5) });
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
  if (r.push && (r.push.left -= dt) > 0) step.addScaledVector(r.push.v, dt);
  for (const h of holes) if (h.pos.distanceTo(r.pos) < 1.9) step.addScaledVector(h.pos.clone().sub(r.pos).setY(0).normalize(), dt * 1.1);
  for (const o of robots) {
    const gap = r.pos.clone().sub(o.pos).setY(0);
    if (o !== r && !o.end && gap.length() < 1.1) step.addScaledVector(gap.normalize(), dt * 1.5);
  }
  for (let k = 0; k < 2 && !r.end; k++) {
    const hit = yard.hit([r.pos.x, 0.3, r.pos.z], [r.pos.x + step.x, 0.3, r.pos.z + step.z], undefined, r.form === "ship");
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
    if (how === "skill" && r.f.hurts(n).every((b) => b.how === "round")) return far < ROUND;
    return how === "blow" ? far < r.f.strike(n)!.reach + 1.5 : how;
  });
  return can.length ? one(can) : undefined;
}
/** Who has no hand on him goes from spot to spot, and shoots at whom he sees. */
function think(r: Robot, foes: readonly Robot[], dt: number, weapon: Tool): THREE.Vector3 | undefined {
  r.wait -= dt;
  r.stuck = r.speed < 0.3 && !r.act ? r.stuck + dt : 0;
  if (!r.goal || r.goal.distanceTo(r.pos) < 0.3 || r.stuck > 1.5) {
    const open = SPOTS.filter((s) => s.distanceTo(r.pos) > 0.8 && (r.form === "ship" || yard.free(r.pos, s))),
      // not where another one is or goes, or they stand in a heap
      alone = open.filter((s) => robots.every((o) => o === r || (o.pos.distanceTo(s) > 1.8 && (o.goal?.distanceTo(s) ?? 9) > 1.8)));
    r.goal = one(alone.length ? alone : open.length ? open : SPOTS);
    r.stuck = 0;
    if (!r.act && r.f.forms.length > 1 && Math.random() < (r.f.best(r.form) ? 0.15 : 0.6)) become(r, one(r.f.forms.filter((f) => f !== r.form)));
  }
  const seen = foes.filter((f) => !f.end && yard.free(r.pos, f.pos, 0.02)).sort((x, y) => x.pos.distanceTo(r.pos) - y.pos.distanceTo(r.pos))[0];
  if (isTank(r) && !r.act) {
    const to = seen ? Math.atan2(seen.pos.x - r.pos.x, seen.pos.z - r.pos.z) : r.yaw;
    r.aim += round(r.aim, to) * Math.min(1, dt * (seen ? 5 : 2));
  }
  if (seen && r.wait < 0 && !r.act) {
    const move = choose(r, seen.pos.distanceTo(r.pos));
    if (weapon || move) shoot(r, weapon, from(seen), move);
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
  KEYS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] },
  /** His moves, in the order of the bar. R is his great move, F changes his form, and Space is a dodge. */
  SLOTS = ["Q", "W", "E", "A", "S", "D"],
  TOOLS: Record<string, Tool> = { Digit1: "laser", Digit2: "blast", Digit3: "hole", Digit4: "break" };
let stick: { id: number; x: number; y: number; dx: number; dy: number; moved: boolean } | undefined,
  /** Where the mouse is, if there is one. */
  mouse: { clientX: number; clientY: number } | undefined,
  /** The right button is down: he goes where it goes. */
  leads = false,
  /** A move that waits for its place: its shape lies on the floor. With `key` it goes when the key goes up. */
  ready: { clip: string; key?: string } | undefined,
  slots = new Map<string, string>(),
  clock = 0,
  /** From then on he can use the laser of the yard again. */
  cool = 0,
  auto = 0,
  demo = 0;
const taps = new Set<number>();
const touched = () => {
  state.met = true;
  $("tip").hidden = true;
};
function under(e: { clientX: number; clientY: number }): THREE.Ray {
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
/** Where he aims: who is under the mouse, else the floor there. Without a mouse: the nearest one. */
function there(me: Robot, at = mouse): THREE.Vector3 {
  const cast = at && under(at),
    foe = cast ? tapped(cast, 1.15).find((who) => who !== me) : nearest(me);
  if (foe) return from(foe);
  return ((cast && floor(cast)) || me.pos.clone().add(new THREE.Vector3(...way(me.yaw)).multiplyScalar(2)))
    .setY(0)
    .clamp(new THREE.Vector3(-5.4, 0, -3.5), new THREE.Vector3(5.4, 0, 3.5));
}
/** One of his moves at a place. He stops where he is for it. */
function cast(me: Robot, clip: string, to = there(me)) {
  if (!me.f.clips[clip]) return;
  order = undefined;
  if (clip === me.f.skill?.move) stands(me, to);
  else shoot(me, "", to, clip);
}
/** His quick shot or blow. It is not cut off by the next click. */
function attack(me: Robot, to: THREE.Vector3) {
  const clip = me.f.basic(me.form);
  // Without a shot or a blow of his own he has the laser of the yard. It is no move, so `act` does not hold him back.
  if (!clip) {
    if (clock < cool) return;
    cool = clock + 0.8;
  }
  if (me.act && me.act.time < (me.f.clips[me.act.clip]!.free ?? 0.5)) return;
  shoot(me, clip ? "" : "laser", to, clip);
}
/** A short slide to where the hand points. */
function dodge(me: Robot, to: THREE.Vector3) {
  const v = to.clone().sub(me.pos).setY(0);
  if (me.end || me.act?.done || v.length() < 0.05) return;
  const clip = round(me.yaw, Math.atan2(v.x, v.z)) > 0 ? "dodge-left" : "dodge-right";
  order = undefined;
  if (!me.form && me.f.clips[clip]) act(me, clip);
  else me.act = undefined;
  me.push = { v: v.normalize().multiplyScalar(5), left: 0.34 };
  play("dust", { ...aimed([me.pos.x, 0.05, me.pos.z], UP), scale: 0.7 });
}
/** Go there, or hit him until he falls. */
function command(e: PointerEvent, first: boolean) {
  const me = robots[0]!,
    cast = under(e),
    foe = tapped(cast, 1.15).find((who) => who !== me),
    to = floor(cast);
  if (foe) order = { way: [], foe, fresh: 0 };
  else if (to) order = { way: route(me, to), fresh: 0.4 };
  if (first && (foe || to)) hud.ping((foe?.pos ?? to!).clone().setY(0.02), !!foe);
}
const route = (r: Robot, to: THREE.Vector3) => (r.form === "ship" ? [yard.within(to)] : yard.path(r.pos, to));
/** The way that was told him. */
function follow(r: Robot, dt: number): THREE.Vector3 | undefined {
  if (!order || r.end) return void (order = undefined);
  const { foe } = order;
  if (foe) {
    if (foe.end) return void (order = undefined);
    const clip = r.f.basic(r.form),
      reach = clip && r.f.way(clip) === "blow" ? r.f.strike(clip)!.reach * 0.8 + 1 : 5;
    if (foe.pos.distanceTo(r.pos) < reach && yard.free(r.pos, foe.pos, 0.02)) {
      attack(r, from(foe));
      return undefined;
    }
  }
  // The yard changes while he walks.
  if ((order.fresh -= dt) < 0) Object.assign(order, { way: route(r, foe?.pos ?? order.way.at(-1)!), fresh: 0.4 });
  while (order.way[0] && order.way[0].distanceTo(r.pos) < 0.12) order.way.shift();
  const next = order.way[0];
  if (!next) {
    if (!foe) order = undefined;
    return undefined;
  }
  const to = next.clone().sub(r.pos);
  return order.way.length > 1 && to.length() < 1 ? to.setLength(1) : to;
}
/** A click, or a tap. */
function click(e: PointerEvent) {
  const me = robots[0]!;
  touched();
  if (ready) {
    cast(me, ready.clip, there(me, e));
    ready = undefined;
  } else if (state.tool === "break") pick(under(e));
  else if (state.tool) shoot(me, state.tool, there(me, e));
  else if (e.pointerType === "mouse") attack(me, there(me, e));
  else command(e, true);
}
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
/** A button of the mouse goes down. While another one is down already, the browser says so with a `pointermove`. */
function pushed(e: PointerEvent) {
  if (state.paused) return pause(false);
  if (e.button === 0) click(e);
  else if (e.button === 2) {
    touched();
    if (ready) return void (ready = undefined);
    leads = true;
    canvas.setPointerCapture(e.pointerId);
    command(e, true);
  }
}
canvas.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse") {
    mouse = e;
    return pushed(e);
  }
  if (state.paused) return pause(false);
  mouse = undefined;
  if (stick) return void taps.add(e.pointerId); // one finger drives, another one shoots
  stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") {
    mouse = e;
    leads &&= !!(e.buttons & 2);
    if (e.button >= 0 && e.buttons & (e.button === 2 ? 2 : e.button ? 0 : 1)) pushed(e);
    else if (leads && !order?.foe) command(e, false);
  } else if (stick?.id === e.pointerId) {
    [stick.dx, stick.dy] = [e.clientX - stick.x, e.clientY - stick.y];
    if (Math.hypot(stick.dx, stick.dy) > 14) {
      stick.moved = true;
      touched();
    }
  }
});
canvas.addEventListener("pointerup", (e) => {
  if (e.pointerType === "mouse") return void (leads = false); // the last button is up
  const drives = stick?.id === e.pointerId;
  if (taps.delete(e.pointerId) || (drives && !stick!.moved)) click(e);
  if (drives) stick = undefined;
});
canvas.addEventListener("pointercancel", (e) => {
  leads = false;
  taps.delete(e.pointerId);
  if (stick?.id === e.pointerId) stick = undefined;
});
canvas.addEventListener("pointerleave", () => (mouse = undefined));
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const on = (e.target as HTMLElement).tagName,
    me = robots[0];
  if (!me || on === "SELECT" || (on === "BUTTON" && ["Space", "Enter"].includes(e.code))) return;
  const clip = slots.get(e.code);
  if (TOOLS[e.code]) return arm(TOOLS[e.code]!);
  if (e.code === "Escape") {
    ready = undefined;
    return arm("");
  }
  if (clip) ready = { clip, key: e.code };
  else if (e.code === "KeyF") next(me);
  else if (e.code === "Space") dodge(me, hand()?.add(me.pos) ?? there(me));
  else if (KEYS[e.code]) keys.add(e.code);
  else return;
  touched();
  if (state.paused) pause(false);
  e.preventDefault();
});
window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (ready?.key !== e.code) return;
  const { clip } = ready;
  ready = undefined;
  if (robots[0]) cast(robots[0], clip);
});
window.addEventListener("blur", () => {
  keys.clear();
  [ready, leads] = [undefined, false];
});
/** His next form. */
function next(r: Robot) {
  const { forms } = r.f;
  order = undefined;
  become(r, forms[(forms.indexOf(r.form) + 1) % forms.length]!);
}
function hand(): THREE.Vector3 | undefined {
  const v = new THREE.Vector3();
  for (const k of keys) v.add(new THREE.Vector3(KEYS[k]![0], 0, KEYS[k]![1]));
  if (stick?.moved) v.set(stick.dx, 0, stick.dy).multiplyScalar(1 / 60);
  return v.lengthSq() ? v.clampLength(0, 1) : undefined;
}

// ---- the picture
/** What he shows by himself. */
const SHOW: Tool[] = ["", "blast", "", "hole"],
  hud = makeHud($("over"));
function step(dt: number) {
  clock += dt;
  const [me, ...others] = robots as [Robot, ...Robot[]],
    way = hand(),
    idle = film || !state.met; // nobody plays yet: he shows what he can do
  if (way) {
    order = undefined;
    touched();
  }
  if (idle && (auto -= dt) < 0) [auto, demo] = [film ? 2.8 : 5, demo + 1];
  for (const r of robots) {
    const mine = r === me && !idle,
      want = mine ? (way ?? follow(r, dt)) : r !== me && state.still ? undefined : think(r, r === me ? others : [me], dt, r === me ? SHOW[demo % 4]! : ""); // prettier-ignore
    if (mine && mouse && isTank(r) && !r.act) {
      const to = there(r);
      r.aim = Math.atan2(to.x - r.pos.x, to.z - r.pos.z);
    }
    drive(r, want, dt);
    const { clip, t } = pose(r, dt);
    r.show.step(dt, clip, t);
    r.rays = r.rays.filter(([play]) => (player.playing as readonly Play[]).includes(play));
    for (const [play, e] of r.rays) play.pose = led(r, e, play.pose);
    const now = r.act;
    while (now?.todo.length && now.time >= now.todo[0]!.at) now.todo.shift()!.run();
    // You see all of a move of yours, unless you want to go.
    if (now && r.act === now && !r.end && now.time >= (mine && !want ? now.until : Math.min(now.until, r.f.clips[now.clip]!.free ?? now.until))) {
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
    if (h.left < 0) burst(h.pos, 1.2, 2, me);
  }
  holes = holes.filter((h) => h.left > 0);
  for (const l of later) l.left -= dt;
  const due = later.filter((l) => l.left <= 0);
  later = later.filter((l) => l.left > 0);
  for (const l of due) l.run();
  yard.step(dt, robots.filter((r) => !r.end).map((r) => r.pos), holes.map((h) => h.pos)); // prettier-ignore
  player.step(dt);
  look(dt);
}
/** What broke off falls, and bounces off the walls as the sparks do. */
function fly(r: Robot, dt: number) {
  for (const b of r.bits) {
    const from = b.mesh.position.toArray(),
      hit = yard.hit(from, b.mesh.position.clone().addScaledVector(b.v, dt).toArray(), b.half);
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
    new THREE.Vector3(THREE.MathUtils.clamp(me.pos.x, -room, room), 0, THREE.MathUtils.clamp(me.pos.z * 0.6 + (film ? 0.1 : 0.5), -1.1, 1.5)),
    Math.min(1, dt * 3),
  );
  cam.position.set(middle.x, d * 0.8, middle.z + d * 0.6);
  cam.lookAt(middle);
  cam.updateMatrixWorld();
}
const told = () => (state.told ? yard.solids : []);
/** As the screen is, but for a very large one: there it would be too many pixels. */
const sharpest = () => Math.min(devicePixelRatio, 2, Math.sqrt(6e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight)));
/** What is left of it when the pictures come too slowly. */
let share = 1,
  last = 0,
  seen = true,
  slow = 0,
  shown = 0,
  pictures = 0;
const sharp = () => Math.max(Math.min(0.75, sharpest()), sharpest() * share);
function size() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (!w || !h) return;
  screen.size(w, h, sharp());
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
const alive = () =>
  player.batches.reduce((n, b) => {
    const many = b.part && b.layer.extra?.sim ? Math.min(b.packed[MANY]!, Math.max(1, Math.floor((screen.most * b.plays) / b.room))) : 1;
    return n + (b.layer.draw.as === "light" ? 0 : (b.head - b.tail) * many);
  }, 0);
function picture() {
  screen.draw(cam, told(), lined);
  const me = robots[0]!;
  hud.draw(
    cam,
    robots.map((r) => {
      const { mid, half } = r.boxes[r.form]!,
        gone = r.end?.step === "gone";
      return {
        name: titleOf(r.name),
        at: (gone && state.still && r !== me ? r.home : r.pos).clone().setY(gone ? 0.5 : mid[1] + half[1] + 0.55),
        life: r.hp / TOUGH,
        mine: r === me,
        back: gone ? Math.max(0, r.end!.left) : undefined,
      };
    }),
    ready && !me.end ? { marks: me.f.marks(ready.clip), from: me.pos, to: there(me) } : undefined,
  );
  for (const b of $("bar").querySelectorAll<HTMLElement>("[data-cast]")) b.classList.toggle("on", b.dataset.cast === (ready?.clip ?? me.act?.clip));
}
function tick(t: number) {
  requestAnimationFrame(tick);
  const real = (t - last) / 1000;
  last = t;
  if (!seen || state.paused) return;
  slow = real > 0.024 && real < 0.5 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 40 && sharp() > 0.75) {
    share *= 0.8; // too slow for a while: fewer pixels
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
function arm(tool: Tool) {
  state.tool = tool === state.tool ? "" : tool;
  press("tool", state.tool);
  for (const p of document.querySelectorAll<HTMLElement>("[data-says]")) p.hidden = p.dataset.says !== state.tool;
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
/** His great move. From any form: he stands up first. */
function stands(r: Robot, to: THREE.Vector3) {
  if (r.end || r.act?.done) return;
  const go = () => shoot(r, "", to, r.f.skill!.move);
  if (!r.form) return go();
  become(r, "");
  const done = r.act!.done!;
  r.act!.done = () => (done(), go());
}
/** The bar: what he can do in this form, and the key of each. */
function bar(r: Robot) {
  const { f, form } = r,
    great = f.skill?.move,
    list = f.moves(form).filter((n) => f.way(n) && n !== great),
    slot = (key: string, name: string, marks: Parameters<typeof icon>[0], data: Record<string, string>, big = false, sign?: string) => {
      const b = button("", data),
        kbd = Object.assign(document.createElement("kbd"), { textContent: key });
      b.append(icon(marks, sign), Object.assign(document.createElement("span"), { textContent: name }), kbd);
      b.classList.toggle("great", big);
      return b;
    };
  slots = new Map(list.slice(0, SLOTS.length).map((n, i) => [`Key${SLOTS[i]}`, n]));
  if (great) slots.set("KeyR", great);
  ready = undefined;
  $("bar").replaceChildren(
    ...[...slots].map(([key, n]) => slot(key.slice(3), named(r, n), f.marks(n), { cast: n }, n === great)),
    slot("Space", "Dodge", [], { do: "dodge" }, false, "M5 7l5 5-5 5M12 7l5 5-5 5"),
    ...(f.forms.length > 1 ? [slot("F", "Change", [], { do: "form" }, false, "M5 10a7 7 0 0 1 13-2M19 4v5h-5M19 14a7 7 0 0 1-13 2M5 20v-5h5")] : []),
  );
}
function panel() {
  const { f, form, name } = robots[0]!,
    moves = f.moves(form),
    many = lib.many[name]!;
  $("forms").replaceChildren(...f.forms.map((to) => button(to ? nice(to) : nice(lib.creatures[name]?.body ?? "robot"), { form: to }, to === form)));
  $("form").hidden = f.forms.length < 2;
  $("moves").replaceChildren(
    ...moves.map((n) => {
      const b = button(named(robots[0]!, n), { move: n });
      b.classList.toggle("shows", f.shows(n));
      return b;
    }),
  );
  $("brings").textContent =
    many > 1
      ? `${titleOf(name)} brings ${many} effects. A dot marks a move that shows one.`
      : `${titleOf(name)} has only the sparks of his armour when it breaks.`;
  bar(robots[0]!);
}
const built = new Map<string, Robot>();
/** A new round: you, and the puppet. */
function start(who = state.who) {
  state.who = who;
  for (const r of robots) for (const b of r.bits) screen.loose(b.mesh, false);
  player = new Player(24, state.extras ? extra : undefined);
  screen.use(player);
  [later, holes, lined, order] = [[], [], undefined, undefined];
  yard.mend();
  const more = CAST.filter((n) => n !== who && n !== state.foe).slice(0, state.three ? 2 : 0),
    cast = [who, state.foe === who ? `${who}/2` : state.foe, ...more]; // you against yourself are two robots
  for (const n of built.keys()) if (!cast.includes(n)) built.delete(n); // the screen throws them away
  for (const n of cast) if (!built.has(n)) built.set(n, make(n.split("/")[0]!));
  robots = cast.map((n) => built.get(n)!);
  for (const r of robots) {
    r.again();
    r.form = film && r.f.forms.includes("tank") ? "tank" : "";
  }
  shared = Object.fromEntries(Object.entries(lib.effects!).map(([n, e]) => [n, dress(e, lib.mechs[who] ?? lib.creatures[who])]));
  screen.put(robots, yard.chunks);
  for (const [i, r] of robots.entries()) {
    const extras = state.extras;
    state.extras = false; // all are there at once, without the entrance
    r.home = SPOTS[(film ? [10, 3, 7, 0] : [10, 11, 6, 2])[i]!]!;
    come(r, r.home);
    r.aim = r.yaw = i ? Math.atan2(robots[0]!.pos.x - r.pos.x, robots[0]!.pos.z - r.pos.z) : Math.PI / 2;
    state.extras = extras;
  }
  mists = state.extras ? [play("mist", { ...aimed([1.7, 0.15, 2.4], UP), skin: robots[0]!.skin })] : [];
  for (const [i, r] of robots.entries())
    if (i || !state.extras) player.play({ ...shared.mist!, name: "body", layers: [] }, { ...aimed([0, 0, 0], UP), skin: r.skin } as Skinned); // he moves the air too
  middle.set(robots[0]!.pos.x, 0, 0);
  look(1);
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
  for (const id of ["who", "foe"])
    $(id).append(
      group("Robots (effects)", all.filter((n) => n in lib.mechs && lib.many[n]! > 1)),
      group("Creatures (effects)", all.filter((n) => n in lib.creatures)),
      group("Other robots", all.filter((n) => n in lib.mechs && lib.many[n]! < 2)),
    ); // prettier-ignore
}
/** Building a robot takes a moment, so the page says so first. */
function anew(what: Partial<Pick<typeof state, "who" | "foe" | "three">>) {
  Object.assign(state, what);
  say(`Building ${titleOf(what.who ?? what.foe ?? state.who)}…`);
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
  const { tool, form, move, cast: clip, do: what, told: walls, extras } = b.dataset,
    hand = (e as PointerEvent).pointerType;
  touched();
  if (hand) b.blur(); // the next Space is a dodge, not this button again
  if (tool) arm(tool as Tool);
  else if (clip) {
    // With a mouse, the next click says where. Without one, it goes to the nearest.
    if (hand === "mouse") ready = ready?.clip === clip ? undefined : { clip };
    else cast(me, clip);
  } else if (what === "dodge") dodge(me, me.pos.clone().add(new THREE.Vector3(...way(me.yaw + Math.PI / 2))));
  else if (what === "form") next(me);
  else if (form !== undefined) become(me, form);
  else if (move) {
    const foe = nearest(me);
    if (me.f.way(move)) cast(me, move, foe ? from(foe) : undefined);
    else if (!me.end && !me.act?.done) act(me, move);
  } else if (walls) press("told", String((state.told = walls === "true")));
  else if (extras) {
    press("extras", String((state.extras = extras === "true")));
    start();
  } else if (b.id === "wreck") for (const o of robots.slice(1)) wreck(o);
  else if (b.id === "wreck-me") wreck(me);
  else if (b.id === "ruin") crash(new THREE.Vector3(), 99, 99);
  else if (b.id === "mend") {
    yard.mend();
    for (const o of robots)
      if (!o.end) mend(o);
      else if (o.end.step === "gone") o.end.left = 0; // he comes now
  } else if (b.id === "still") b.setAttribute("aria-pressed", String((state.still = !state.still)));
  else if (b.id === "three") {
    b.setAttribute("aria-pressed", String(!state.three));
    anew({ three: !state.three });
  } else if (b.id === "shield") b.setAttribute("aria-pressed", String((state.shield = !state.shield)));
  else if (b.id === "slow") b.setAttribute("aria-pressed", String((state.slow = !state.slow)));
  else if (b.id === "pause") pause(!state.paused);
  if (!state.paused || b.id === "pause") return;
  if (form !== undefined || move || clip || what || ["wreck", "wreck-me", "ruin", "mend"].includes(b.id))
    pause(false); // nothing of that is seen while time stands still
  else still();
});
for (const id of ["who", "foe"] as const)
  $(id).addEventListener("change", (e) => {
    const list = e.target as HTMLSelectElement;
    list.blur(); // or the keys would go on choosing in the list
    anew({ [id]: list.value });
  });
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
if (state.foe === state.who) state.foe = CAST[0]!;
for (const id of ["who", "foe"] as const) $<HTMLSelectElement>(id).value = state[id];
start();
size();
pause(state.paused);
if (matchMedia("(pointer: coarse)").matches) $("how").textContent = "Drag to drive. Tap the floor to walk, the puppet to attack, or a skill.";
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
