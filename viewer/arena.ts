// The arena: a small game round the effects. Drive, shoot, and the walls and the robots are real for every spark.
//
//   this file          who is where, who shoots at whom, what the hand does
//   fx/show.ts         plays what each robot brings with him: his ray, his burn, his end
//   fx/extra           the particles. The game tells them its walls:  () => told
//   screens.ts         the picture
import * as THREE from "three";
import { type Play, Player, type Pose, aimed } from "../fx/core.ts";
import { MANY, extra } from "../fx/extra/core.ts";
import type { Skinned } from "../fx/extra/skin.ts";
import { type Solid, nearest, ray, strike } from "../fx/extra/solids.ts";
import type { Effect, Vec3 } from "../fx/format.ts";
import { Show } from "../fx/show.ts";
import { type Assembly, assemble, buildMech } from "../src/build.ts";
import { bundleOf, dress } from "../src/effects.ts";
import type { Sample } from "../src/modes.ts";
import { type Clip, clipsOf } from "../src/moves.ts";
import type { Library } from "../src/types.ts";
import { CAST } from "./cast.ts";
import { type Bit, fall, knock, placeIn } from "./bits.ts";
import { poseOf } from "./particles.ts";
import { type Actor, type Screen, chip, old } from "./screens.ts";
import { skinOf } from "./skin.ts";
import { stand } from "./stand.ts";

declare global {
  interface Window {
    ARENA: Library;
    /** For the film of the arena: one picture, so many seconds after the last one. */
    film?: (dt: number) => void;
  }
}
const lib = window.ARENA,
  $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T,
  any = (a: number, b: number) => a + Math.random() * (b - a),
  one = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!,
  UP: Vec3 = [0, 1, 0],
  /** Who can play. `own`: his great moment, a move of his. The others stand in the arena as targets. */
  OWN: Record<(typeof CAST)[number], { own: string; says: string }> = {
    rookie: { own: "tank-fire", says: "His gun" },
    lantern: { own: "chop", says: "Lamp ray" },
    sekhem: { own: "chop", says: "Sun ray" },
    caboose: { own: "tank-fire", says: "Steam gun" },
    fenwarden: { own: "launch", says: "Swamp maw" },
    cadenza: { own: "chop", says: "A big chord" },
  },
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
  BOXES = nearest(WALLS, [0, 0, 0]),
  SPOTS = [[-4.5, -2.6], [-1.3, -2.7], [2, -2.7], [4.5, -2.8], [4.6, 0.3], [4.4, 2.6], [1.4, 2.6], [-2.6, 2.7], [-4.6, 2.8], [-4.5, -0.3], [-1.3, 0.1], [1.2, 0.1]].map(([x, z]) => new THREE.Vector3(x, 0, z)), // prettier-ignore
  THICK = 0.5,
  /** The film of the website: from farther away, and nobody waits long. */
  film = location.hash === "#film",
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
  state = { who: "rookie", weapon: "laser", told: true, extras: true, slow: false, paused: calm, touched: -1e9 };

interface Robot extends Actor {
  name: string;
  a: Assembly;
  clips: Record<string, Clip>;
  effects: ReadonlyMap<string, Effect>;
  /** A new round: nothing of him plays any more. */
  again: () => void;
  show: Show<Effect, { play(effect: Effect, pose: Pose): Play; step(): void }>;
  tank: boolean;
  /** Where a node of his is. Whatever starts there knows how far it can go: a ray ends at the first thing on its way. */
  node: (name: string) => Skinned | undefined;
  pos: THREE.Vector3;
  yaw: number;
  /** Where his gun points, in the world. */
  aim: number;
  speed: number;
  time: number;
  /** A move that plays once, over the others. `then` comes at its moment. */
  act?: { clip: string; time: number; at: number; then?: () => void };
  hp: number;
  /** How his end goes on: he falls, he is gone, he comes back. */
  end?: { left: number; step: "falls" | "burns" | "gone" };
  goal?: THREE.Vector3;
  stuck: number;
  wait: number;
  bits: Bit[];
  /** Where his own ray ends now. */
  ray?: ReturnType<typeof hits>;
  rays: [Play, Effect][];
  /** What broke off: where it flies, and where the bones were then. */
  off: Map<string, { mesh: THREE.Mesh; back: THREE.Matrix4; bones: THREE.Matrix4[] }>;
}
const draws = (e: Effect, as: string) => e.layers.some((l) => l.extra?.draw?.as === as),
  at = (r: Robot, y = 0.45): Vec3 => [r.pos.x, y, r.pos.z],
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
  const recipe = lib.mechs[name]!,
    a = assemble(recipe, {}, lib),
    mech = buildMech(a),
    clips = clipsOf(a),
    bundle = bundleOf(a) ?? { fx: 1 as const, effects: [], cues: [] },
    raw = skinOf(mech)!,
    bones = mech.skeleton.bones.length,
    slots = Object.keys(mech.pieces),
    place = placeIn(mech, a),
    m = new THREE.Matrix4();
  const show = () => new Show(bundle, { play: (e, pose) => begin(r, e, pose), step() {} }, (name) => r.node(name)),
    r: Robot = {
      name,
      mech,
      a,
      clips, // prettier-ignore
      effects: new Map(bundle.effects.map((e) => [e.name, e])),
      tank: "tank" in clips,
      pos: one(SPOTS).clone(),
      yaw: any(-3, 3),
      aim: 0,
      speed: 0,
      time: any(0, 1),
      hp: 3,
      stuck: 0,
      wait: any(2, 5),
      bits: [],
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
        return { ...pose, skin: r.skin, reach: first.reach };
      },
      show: show(),
      again: () => (r.show = show()),
    };
  return r;
}
/** An effect of his own great moment goes where he shoots: his ray, and the burn at its end. */
function led(r: Robot, e: Effect, pose: Pose): Pose {
  if (draws(e, "mark")) return { ...pose, ...aimed(r.ray!.pos, r.ray!.out) };
  if (!draws(e, "beam")) return pose;
  const to = r.ray!.pos.map((v, i) => v - pose.pos[i]!) as unknown as Vec3;
  return { ...pose, ...aimed(pose.pos as Vec3, to), reach: Math.hypot(...to) } as Skinned;
}
/** The Show gives what he plays a new pose in each picture. So it is led when it starts, and each time. */
function begin(r: Robot, e: Effect, pose: Pose): Play {
  if (!r.ray || !r.act) return player.play(e, pose);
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
    const hit = ray([{ pos: at(who, who.tank ? 0.42 : 0.85), half: who.tank ? [0.42, 0.42, 0.5] : [0.4, 0.85, 0.35], turn: who.yaw }], start, to, 30);
    if (hit && hit.reach < best.reach) best = { ...hit, who };
  }
  return best;
}
/** Where a shot of his starts: the mouth of his gun, or before his chest. It goes level, and a little down. */
function barrel(r: Robot): Pose {
  const tip = r.tank ? poseOf(r.mech.object.getObjectByName("muzzle_tank-gun_0")) : undefined,
    w = way(r.aim, -0.06);
  return aimed((tip?.pos as Vec3 | undefined) ?? [r.pos.x + w[0] * 0.75, 0.95, r.pos.z + w[2] * 0.75], w);
}
const play = (name: string, pose: Skinned) => player.play(shared[name]!, pose);

function shoot(r: Robot, weapon: string, to: THREE.Vector3) {
  if (r.end || r.act) return;
  r.aim = Math.atan2(to.x - r.pos.x, to.z - r.pos.z);
  if (!r.tank) r.yaw = r.aim;
  pose(r, 0);
  if (weapon === "blast") {
    const p = to.clone();
    if (r.tank && r.clips["tank-fire"]) r.act = { clip: "tank-fire", time: 0, at: 9 };
    after(0.22, () => {
      play("blast", aimed([p.x, 0.3, p.z], UP));
      for (const who of robots) if (who !== r && who.pos.distanceTo(p) < 1.15) hurt(who, 2, p);
    });
  } else if (weapon === "hole") {
    play("singularity", aimed([to.x, 0.75, to.z], [-0.14, 1, 0.22]));
    holes.push({ left: 2.4, pos: to.clone() });
  } else if (weapon === "laser") {
    const from = barrel(r),
      w = way(r.aim, -0.06),
      first = hits(r, from.pos, w);
    play("laser", { ...from, skin: r.skin, reach: first.reach });
    after(0.6, () => {
      const hit = hits(r, from.pos, w); // who drove away in time is not hit
      play("laser-hit", aimed(hit.pos, hit.out));
      if (hit.who) hurt(hit.who, 1, r.pos);
    });
  } else {
    // His own: a move, and his effects come with it. His ray may wait a moment before it goes.
    const clip = OWN[r.name as keyof typeof OWN].own,
      c = r.clips[clip];
    if (!c) return shoot(r, "laser", to);
    const cue = r.show.bundle.cues.find((q) => q.clip === clip && draws(r.effects.get(q.play)!, "beam")),
      beam = cue && r.effects.get(cue.play)!.layers.find((l) => l.extra?.draw?.as === "beam"),
      waits = cue && (cue.at ?? 0) + (beam?.spawn.at ?? 0),
      aim = way(r.aim, -0.06);
    r.rays = [];
    r.ray = waits === undefined ? undefined : hits(r, barrel(r).pos, aim);
    r.act = {
      clip,
      time: 0,
      at: (waits ?? c.shots?.[0]?.at ?? c.hit ?? 0.3) + 0.05,
      then: () => {
        const from = barrel(r),
          hit = hits(r, from.pos, aim);
        r.show.tell("hit", aimed(hit.pos, hit.out));
        if (hit.who) hurt(hit.who, waits ? 2 : 1, r.pos);
      },
    };
  }
}
function hurt(r: Robot, much: number, from: THREE.Vector3) {
  if (r.end) return;
  if (r === robots[0]) {
    // The one you drive has a shield.
    play("barrier", { ...aimed(at(r, r.tank ? 0.45 : 0.95), [from.x - r.pos.x, 0.25, from.z - r.pos.z]), scale: r.tank ? 0.72 : 1 });
    return;
  }
  r.hp -= much;
  lose(r, much);
  if (r.hp > 0) {
    if (r.tank && !r.act) r.act = { clip: "tank-hit", time: 0, at: 9 };
    return;
  }
  r.act = undefined;
  const last = r.show.bundle.cues.filter((c) => c.clip === "shutdown");
  if (last.length && r.tank) {
    // A tank does not go down on his knee, but his end is the same.
    for (const c of last) {
      const from = r.node(c.from!);
      if (from) player.play(r.effects.get(c.play)!, from);
    }
    after(0.55, () => lose(r, 9));
    r.end = { left: 1.5, step: "falls" };
  } else if (last.length) {
    r.act = { clip: "shutdown", time: 0, at: 9 };
    r.end = { left: 2.6, step: "falls" };
  } else {
    lose(r, 4);
    play("blast", aimed(at(r, 0.35), UP));
    leave(r);
  }
  $("wrecks").textContent = String(Number($("wrecks").textContent) + 1);
}
/** So many pieces of his armour break off. */
function lose(r: Robot, many: number) {
  for (let n = 0; n < many; n++) {
    const left = Object.entries(r.mech.pieces).filter(([, p]) => p.kind !== "frame" && p.mesh.visible);
    if (!left.length) return;
    const bones = r.mech.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, r.mech.skeleton.boneInverses[i]!)),
      were = new Set(left.map(([slot]) => slot)),
      bits = knock(r.mech, one(left)[0], r.show);
    for (const b of bits) {
      b.mesh.updateMatrixWorld(true);
      screen.loose(b.mesh, true);
    }
    r.bits.push(...bits);
    for (const slot of were)
      if (bits[0] && !r.mech.pieces[slot as keyof typeof r.mech.pieces]!.mesh.visible)
        r.off.set(slot, { mesh: bits[0].mesh, back: bits[0].mesh.matrixWorld.clone().invert(), bones });
  }
}
function leave(r: Robot) {
  r.end = { left: 3, step: "gone" };
  r.mech.object.visible = false;
  if (lined === r) lined = undefined;
}
function come(r: Robot, to = one(SPOTS.filter((s) => robots.every((o) => o === r || o.pos.distanceTo(s) > 1.6)))) {
  for (const b of r.bits) screen.loose(b.mesh, false);
  r.bits = [];
  r.off.clear();
  for (const [slot, p] of Object.entries(r.mech.pieces)) if (!p.mesh.visible) r.mech.attach(slot as Parameters<typeof r.mech.attach>[0]);
  Object.assign(r, { hp: 3, end: undefined, act: undefined, goal: undefined, speed: 0, wait: any(2.5, 5) });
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
/** The turret of a tank turns about its neck, with the pack: as `aim` of src/modes.ts. */
function turned(s: Sample, by: number): Sample {
  const neck = s.at.head!.clone(),
    q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), by),
    out = { ...s, q: { ...s.q }, at: { ...s.at } };
  for (const b of ["head", "back"] as const) {
    out.at[b] = s.at[b]!.clone().sub(neck).applyQuaternion(q).add(neck);
    out.q[b] = q.clone().multiply(s.q[b]!);
  }
  return out;
}
function pose(r: Robot, dt: number) {
  const goes = r.speed > 0.2,
    clip = r.act?.clip ?? (r.tank ? (goes ? "tank-drive" : "tank") : goes ? "run" : "idle"),
    c = r.clips[clip]!;
  if (r.act) r.act.time += dt;
  else r.time += dt;
  const t = r.act ? Math.min(r.act.time, c.time) : r.time % c.time,
    s = c.sample(t);
  r.mech.object.position.copy(r.pos);
  r.mech.object.rotation.y = r.yaw;
  stand(r.mech, s.at.head && r.tank ? turned(s, round(r.yaw, r.aim)) : s, r.a);
  r.mech.object.updateMatrixWorld(true);
  return { clip, t };
}
/** He turns to where he wants to go, drives, and slides along what stands there. */
function drive(r: Robot, want: THREE.Vector3 | undefined, dt: number) {
  const top = r.tank ? 2.1 : 2.4,
    busy = r.act && r.act.clip !== "tank-hit" && !r.tank,
    d = want && !busy && !r.end ? want.length() : 0;
  if (d > 0.05) {
    const to = round(r.yaw, Math.atan2(want!.x, want!.z));
    r.yaw += Math.sign(to) * Math.min(Math.abs(to), dt * (r.tank ? 4.2 : 9));
    r.speed += (Math.min(1, d) * top * Math.max(0, Math.cos(to)) - r.speed) * Math.min(1, dt * 7);
  } else r.speed *= Math.max(0, 1 - dt * 8);
  const step = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw)).multiplyScalar(r.speed * dt);
  for (const h of holes) if (h.pos.distanceTo(r.pos) < 1.9) step.addScaledVector(h.pos.clone().sub(r.pos).setY(0).normalize(), dt * 1.1);
  for (const o of robots) {
    const gap = r.pos.clone().sub(o.pos).setY(0);
    if (o !== r && !o.end && gap.length() < 1.1) step.addScaledVector(gap.normalize(), dt * 1.5);
  }
  for (let k = 0; k < 2 && !r.end; k++) {
    const hit = strike(BOXES, [r.pos.x, 0.3, r.pos.z], [r.pos.x + step.x, 0.3, r.pos.z + step.z], THICK);
    if (!hit) break;
    const out = new THREE.Vector3(hit.out[0], 0, hit.out[2]);
    if (!hit.t) r.pos.set(hit.pos[0], 0, hit.pos[2]).addScaledVector(out, 1e-3);
    step.addScaledVector(out, -Math.min(0, step.dot(out)));
  }
  if (!r.end) r.pos.add(step);
}
/** Who has no hand on him goes from spot to spot, and shoots at whom he sees. */
function think(r: Robot, foes: readonly Robot[], dt: number, weapon: string): THREE.Vector3 | undefined {
  r.wait -= dt;
  r.stuck = r.speed < 0.3 && !r.act ? r.stuck + dt : 0;
  if (!r.goal || r.goal.distanceTo(r.pos) < 0.3 || r.stuck > 1.5) {
    const open = SPOTS.filter((s) => s.distanceTo(r.pos) > 0.8 && free(r.pos, s)),
      // not where another one is or goes, or they stand in a heap
      alone = open.filter((s) => robots.every((o) => o === r || (o.pos.distanceTo(s) > 1.8 && (o.goal?.distanceTo(s) ?? 9) > 1.8)));
    r.goal = one(alone.length ? alone : open.length ? open : SPOTS);
    r.stuck = 0;
  }
  const seen = foes.filter((f) => !f.end && free(r.pos, f.pos, 0.02)).sort((x, y) => x.pos.distanceTo(r.pos) - y.pos.distanceTo(r.pos))[0];
  if (seen && r.tank && !r.act) r.aim += round(r.aim, Math.atan2(seen.pos.x - r.pos.x, seen.pos.z - r.pos.z)) * Math.min(1, dt * 5);
  else if (r.tank && !r.act) r.aim += round(r.aim, r.yaw) * Math.min(1, dt * 2);
  if (seen && r.wait < 0) {
    shoot(r, weapon, seen.pos);
    r.wait = (r === robots[0] ? 1.9 : any(4, 7)) * (film ? 0.6 : 1);
  }
  return r.goal.clone().sub(r.pos);
}

// ---- the hand
const keys = new Set<string>(),
  ground = new THREE.Vector3(),
  cam = new THREE.PerspectiveCamera(38, 1, 0.1, 60),
  canvas = $<HTMLCanvasElement>("view"),
  KEYS: Record<string, [number, number]> = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }, // prettier-ignore
  WEAPONS = ["laser", "blast", "own", "hole"];
let stick: { id: number; x: number; y: number; dx: number; dy: number; moved: boolean } | undefined,
  clock = 0,
  auto = 0;
const taps = new Set<number>();
const touched = () => {
  state.touched = clock;
  $("tip").hidden = true;
};
function under(e: PointerEvent): THREE.Vector3 | undefined {
  const box = canvas.getBoundingClientRect(),
    cast = new THREE.Raycaster();
  cast.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), cam);
  return cast.ray
    .intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3), ground)
    ?.clone()
    .setY(0);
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
  const p = under(e),
    me = robots[0];
  if (p && me?.tank && !me.act && e.pointerType === "mouse" && !stick?.moved) me.aim = Math.atan2(p.x - me.pos.x, p.z - me.pos.z);
});
canvas.addEventListener("pointerup", (e) => {
  const drives = stick?.id === e.pointerId;
  if (taps.delete(e.pointerId) || (drives && !stick!.moved)) {
    const p = under(e);
    touched();
    if (p && robots[0]) shoot(robots[0], state.weapon, p.clamp(new THREE.Vector3(-5.4, 0, -3.5), new THREE.Vector3(5.4, 0, 3.5)));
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
  if (WEAPONS[n]) arm(WEAPONS[n]);
  else if (KEYS[e.code]) {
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
  const idle = clock - state.touched > 15;
  if (idle && (auto -= dt) < 0) {
    auto = film ? 2.8 : 6; // nobody plays: he shows one weapon after the other
    arm(WEAPONS[(WEAPONS.indexOf(state.weapon) + 1) % WEAPONS.length]!);
  }
  for (const r of robots) {
    const want = r === me && !idle ? way : think(r, r === me ? others : [me], dt, r === me ? state.weapon : "own");
    drive(r, want, dt);
    const { clip, t } = pose(r, dt);
    r.show.step(dt, clip, t);
    r.rays = r.rays.filter(([play]) => (player.playing as readonly Play[]).includes(play));
    for (const [play, e] of r.rays) play.pose = led(r, e, play.pose);
    if (r.act && r.act.time >= r.act.at && r.act.then) {
      const { then } = r.act;
      r.act.then = undefined;
      then();
    }
    if (r.act && !r.end && r.act.time >= (r.clips[r.act.clip]!.free ?? r.clips[r.act.clip]!.time)) r.act = undefined;
    fly(r, dt);
    if (r.end && (r.end.left -= dt) < 0) {
      if (r.end.step === "gone") {
        if (!lined) come(r);
      } else if (r.end.step === "burns" || !state.extras) leave(r);
      else if (!lined) {
        lined = r;
        play("ash", { ...aimed([r.pos.x, 0.01, r.pos.z], UP), skin: r.skin });
        r.end = { left: 1.75, step: "burns" };
      }
    }
  }
  for (const h of holes) {
    h.left -= dt;
    if (h.left < 0) for (const who of others) if (who.pos.distanceTo(h.pos) < 1.2) hurt(who, 1, h.pos);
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
    tall = Math.max(1, 1.25 / cam.aspect),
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
const built = new Map<string, Robot>();
/** A new round. `who` is yours, and three of the others are there too. */
function start(who = state.who) {
  state.who = who;
  for (const r of robots) for (const b of r.bits) screen.loose(b.mesh, false);
  player = new Player(24, state.extras ? extra : undefined);
  screen.use(player);
  [later, holes, lined] = [[], [], undefined];
  const cast = [who, ...CAST.filter((n) => n !== who)].slice(0, 4);
  for (const n of cast) if (!built.has(n)) built.set(n, make(n));
  robots = cast.map((n) => built.get(n)!);
  for (const r of robots) r.again();
  shared = Object.fromEntries(Object.entries(lib.effects!).map(([n, e]) => [n, dress(e, lib.mechs[who]!)]));
  screen.put(robots, WALLS);
  for (const [i, r] of robots.entries()) {
    const extras = state.extras;
    state.extras = false; // all are there at once, without the entrance
    come(r, SPOTS[[10, 3, 7, 0][i]!]);
    state.extras = extras;
  }
  mists = state.extras ? [play("mist", { ...aimed([1.7, 0.15, 2.4], UP), skin: robots[0]!.skin })] : [];
  for (const [i, r] of robots.entries())
    if (i || !state.extras) player.play({ ...shared.mist!, name: "body", layers: [] }, { ...aimed([0, 0, 0], UP), skin: r.skin } as Skinned); // he moves the air too
  middle.set(robots[0]!.pos.x, 0, 0);
  look(1);
  $("own").textContent = OWN[who as keyof typeof OWN].says;
  press("who", who);
}
document.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("button");
  if (!b) return;
  const { weapon, who, told: walls, extras } = b.dataset;
  if (weapon) {
    touched();
    arm(weapon);
  } else if (who) start(who);
  else if (walls) press("told", String((state.told = walls === "true")));
  else if (extras) {
    press("extras", String((state.extras = extras === "true")));
    start();
  } else if (b.id === "more") b.setAttribute("aria-expanded", String(document.body.classList.toggle("more")));
  else if (b.id === "slow") b.setAttribute("aria-pressed", String((state.slow = !state.slow)));
  else if (b.id === "pause") pause(!state.paused);
  if (state.paused && (who || walls || extras)) {
    step(1 / 60);
    picture();
  }
});

const say = (text: string) => {
  $("wait").textContent = text;
  $("wait").hidden = false;
};
const lineEffects = [lib.effects!["warp-in"]!, lib.effects!.ash!].map((e) => dress(e, lib.mechs.rookie!));
try {
  screen = (navigator.gpu && (await chip(canvas).catch(() => undefined))) || old(canvas, lineEffects);
} catch (e) {
  say("This browser cannot draw in 3D.");
  throw e;
}
$("chip").textContent = screen.lost ? "WebGPU" : "No WebGPU here: fewer sparks";
void screen.lost?.then(() => {
  pause(true);
  say("The graphics chip stopped. Load the page again.");
});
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
if (film) Object.assign(window, { film: (dt: number) => (step(dt), picture()), step, robots: () => robots, count: alive });
else requestAnimationFrame(tick);
void mists;
