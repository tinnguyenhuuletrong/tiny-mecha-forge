// One who stands in the arena: what he is made of, where he is, and how he is put into the pose of this moment.
import * as THREE from "three";
import type { Play, Pose } from "../fx/core.ts";
import type { Skinned } from "../fx/extra/skin.ts";
import type { Foe } from "../fx/fight.ts";
import type { Effect, Vec3 } from "../fx/format.ts";
import type { Assembly } from "../src/build.ts";
import { turnTurret } from "../src/modes.ts";
import { rigOf } from "../src/rig.ts";
import type { Bit } from "./bits.ts";
import type { Fighter, Form } from "./fighter.ts";
import type { Actor } from "./screens.ts";
import { stand } from "./stand.ts";

/** What he does now. */
export interface Act {
  clip: string;
  time: number;
  /** When it is over, if nobody wants something else before that. */
  until: number;
  /** Whom or what he means: with a height it is somebody. Without it the move is only shown, and hurts nobody. */
  to?: THREE.Vector3;
  /** He changes his form, and nobody can stop that. */
  done?: () => void;
}
/** What a straight line meets first: a wall, the floor or a robot. */
export interface Hit {
  reach: number;
  pos: Vec3;
  out: Vec3;
  who?: Robot;
}
export interface Robot extends Actor {
  name: string;
  a: Assembly;
  f: Fighter;
  form: Form;
  /** How big he is in each form, about the place where he stands. His weapons do not count. */
  boxes: Record<Form, { mid: Vec3; half: Vec3 }>;
  /** What a blow can hit. */
  body: Foe & { who: Robot };
  /** A new round: nothing of him plays any more. */
  again(): void;
  /** All that listens to his moves: his effects, and his fight. */
  readonly moves: { tell(on: "hit" | "break", pose: Pose, slot?: string): Play[]; step(dt: number, clip: string, time: number): void };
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
  /** Where a ray that he aims ends. He looks once: what breaks there or runs away does not make it longer. */
  ray?: Hit;
  rays: [Play, Effect][];
  /** What broke off: where it flies, and where the bones were then. */
  off: Map<string, { mesh: THREE.Mesh; back: THREE.Matrix4; bones: THREE.Matrix4[] }>;
}
export const isTank = (r: Robot) => r.form === "tank",
  mid = (r: Robot): Vec3 => [r.pos.x, r.boxes[r.form]!.mid[1], r.pos.z],
  from = (who: Robot) => new THREE.Vector3(...mid(who)),
  way = (yaw: number, y = 0): Vec3 => [Math.sin(yaw), y, Math.cos(yaw)],
  along = (p: Pose): Vec3 => new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...p.rot)).toArray(),
  /** The shorter way round. */
  round = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Some corners of a piece, where they are now in the world. */
export function corners(mesh: THREE.Mesh, many: number): THREE.Vector3[] {
  const n = mesh.geometry.getAttribute("position").count;
  return Array.from({ length: Math.min(n, many) }, (_, i) => mesh.getVertexPosition(Math.floor((i * n) / many), new THREE.Vector3()).applyMatrix4(mesh.matrixWorld)); // prettier-ignore
}
/** Around his armour, a little smaller: who shoots at a corner of the box must not hit air. */
export function boxOf(mech: Robot["mech"]) {
  const box = new THREE.Box3().setFromPoints(
      Object.values(mech.pieces)
        .filter((p) => p.kind !== "module")
        .flatMap((p) => corners(p.mesh, 60)),
    ),
    [c, s] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
  return { mid: c.toArray() as Vec3, half: [Math.min(0.5, s.x * 0.4), s.y * 0.48, Math.min(0.6, s.z * 0.4)] as Vec3 };
}
/** What can still break off. */
export const pieces = (r: Robot) =>
  Object.entries(r.mech.pieces)
    .filter(([, p]) => p.kind !== "frame" && p.mesh.visible)
    .map(([slot]) => slot);
/** The piece that is nearest to a place. */
export function near(r: Robot, to: THREE.Vector3): string | undefined {
  const far = (slot: string) => {
    const all = corners(r.mech.pieces[slot as keyof typeof r.mech.pieces]!.mesh, 12);
    return all.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(all.length).distanceTo(to); // prettier-ignore
  };
  return pieces(r)
    .map((slot) => [slot, far(slot)] as const)
    .sort((x, y) => x[1] - y[1])[0]?.[0];
}
/** He turns to it. Of a tank only the turret does, and his hull stays. */
export function face(r: Robot, to: THREE.Vector3) {
  r.aim = Math.atan2(to.x - r.pos.x, to.z - r.pos.z);
  if (!isTank(r)) r.yaw = r.aim;
  if (r.form === "ship") r.nose = Math.min(0.5, Math.atan2(mid(r)[1] - to.y, Math.hypot(to.x - r.pos.x, to.z - r.pos.z)));
}
/** Puts him where he is now in his move. */
export function pose(r: Robot, dt: number) {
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
