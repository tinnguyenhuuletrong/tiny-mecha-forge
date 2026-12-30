// The pose language: how a move is written down, and how a pose becomes angles of bones.
//
// A pose says what the mech DOES, not what each bone's angles are:
//   hips  {x,y,z, lean,turn,tilt}   offset from standing, and degrees (lean + = forward, turn + = to its left)
//   chest {lean,turn,tilt}  head {lean,turn,tilt}
//   armL / armR {fwd,out,in,twist,bend, wrist,cock}   all + = natural direction, same signs on both sides
//   footL / footR {x,y,z,pitch,yaw}   where the SOLE is: x outward from the middle, y above the floor,
//                                     pitch + = heel up, yaw + = toes out. Knees are solved from this.
//   carry {x,y,z, turn,pitch,roll, aim,kick, free}   only for a weapon held in both hands: how far it moves (u) and turns
//                                     (degrees) from its ready carry in front of the chest. aim 1 = level and straight ahead
//                                     whatever the body does, kick = muzzle up, free 1 = the second hand lets go
//   wings, shield  0..1  wings spread / shield turned square to the front
// Shoulders and skirt armour follow the limbs by themselves (see solve).
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { BONES, BONE, HOLDS, SOLE } from "./skeleton.ts";
import type { Bone, Vec3 } from "./types.ts";

const DEG = Math.PI / 180;
const Q = () => new Quaternion(),
  V = (a: Vec3) => new Vector3(...a);
const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1);
const turnQ = (axis: Vector3, deg: number) => Q().setFromAxisAngle(axis, deg * DEG);

interface Trunk {
  lean: number;
  turn: number;
  tilt: number;
}
interface Arm {
  fwd: number;
  out: number;
  in: number;
  twist: number;
  bend: number;
  wrist: number;
  cock: number;
}
/** Frames in a second of an exported move. */
export const FPS = 30;
export interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
}
export interface Carry {
  x: number;
  y: number;
  z: number;
  turn: number;
  pitch: number;
  roll: number;
  aim: number;
  kick: number;
  free: number;
}
/** How a weapon is held in both hands: the second fist ahead on a shaft, behind on a long hilt, or under a gun. */
export type Kind = "pole" | "hilt" | "gun";
export interface Pose {
  hips: Trunk & { x: number; y: number; z: number };
  chest: Trunk;
  head: Trunk;
  armL: Arm;
  armR: Arm;
  footL: Foot;
  footR: Foot;
  carry: Carry;
  wings: number;
  shield: number;
}
/** Changes from READY; anything left out stays as it is there. */
export type PoseChange = { [K in keyof Pose]?: Pose[K] extends number ? number : Partial<Pose[K]> };
export type Ease = "smooth" | "linear" | "in" | "out" | "back" | "lift";
export type Key = [time: number, change: PoseChange, ease?: Ease];

export const READY: Pose = {
  hips: { x: 0, y: -4, z: 0, lean: 3, turn: 0, tilt: 0 },
  chest: { lean: 3, turn: 0, tilt: 0 },
  head: { lean: -4, turn: 0, tilt: 0 },
  armL: { fwd: 6, out: 24, in: 0, twist: 0, bend: 38, wrist: 0, cock: 0 },
  armR: { fwd: 6, out: 24, in: 0, twist: 0, bend: 38, wrist: 0, cock: 0 },
  footL: { x: 13, y: 0, z: 4, pitch: 0, yaw: 14 },
  footR: { x: 13, y: 0, z: -4, pitch: 0, yaw: 18 },
  carry: { x: 0, y: 0, z: 0, turn: 0, pitch: 0, roll: 0, aim: 0, kick: 0, free: 0 },
  wings: 0.2,
  shield: 0,
};

type Nums = { [k: string]: number | Nums };
const mixAny = (a: Nums, b: Nums, t: number): Nums =>
  Object.fromEntries(
    Object.entries(a).map(([k, v]) => {
      const w = b[k]!;
      return [k, typeof v === "number" ? v + ((w as number) - v) * t : mixAny(v, w as Nums, t)];
    }),
  );
export const blend = (a: Pose, b: Pose, t: number) => mixAny(a as unknown as Nums, b as unknown as Nums, t) as unknown as Pose;
export const change = (base: Pose, d: PoseChange = {}): Pose =>
  Object.fromEntries(
    Object.entries(base).map(([k, v]) => {
      const c = d[k as keyof Pose];
      return [k, typeof v === "number" ? (c ?? v) : { ...v, ...(c as object) }];
    }),
  ) as unknown as Pose;
export const EASE: Record<Ease, (t: number) => number> = {
  smooth: (t) => t * t * (3 - 2 * t),
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, // overshoots, then settles: weight
  lift: (t) => EASE.smooth(1 - (1 - t) ** 1.6), // slow to start, then it creeps the last bit
};
/** keys: [time, pose changes from READY, ease into this key]. */
export const keyed =
  (keys: Key[]) =>
  (t: number): Pose => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1]![0]) i++;
    const [t0, a] = keys[i]!,
      [t1, b, ease = "smooth"] = keys[i + 1]!;
    return blend(change(READY, a), change(READY, b), EASE[ease](Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))));
  };
/** The same pose seen in a mirror, for a weapon gripped by the left hand. */
export function mirrored(p: Pose): Pose {
  const flip = <T extends { turn: number }>(t: T): T => ({ ...t, turn: -t.turn, ...("tilt" in t && { tilt: -(t.tilt as number) }) });
  return {
    ...p,
    hips: { ...flip(p.hips), x: -p.hips.x },
    chest: flip(p.chest),
    head: flip(p.head),
    armL: p.armR,
    armR: p.armL,
    footL: p.footR,
    footR: p.footL,
  };
}

// --- pose -> bone rotations ---------------------------------------------------------------------

const trunk = ({ lean, turn, tilt }: Trunk) => Q().setFromEuler(new Euler(lean * DEG, turn * DEG, tilt * DEG, "YXZ"));
const basis = (down: Vector3, front: Vector3) => {
  // turns -Y onto `down`, keeping +Z near `front`
  const y = down.clone().negate().normalize(),
    x = new Vector3().crossVectors(y, front).normalize(),
    z = new Vector3().crossVectors(x, y);
  return Q().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
};

/** One pose to local rotations for every bone, plus where the hips are (u). */
export function solve(pose: Pose) {
  const q = Object.fromEntries(BONES.map((b) => [b.name, Q()])) as Record<Bone, Quaternion>;
  const hipsAt = V(BONE.hips.world).add(new Vector3(pose.hips.x, pose.hips.y, pose.hips.z));
  q.hips = trunk(pose.hips);
  q.chest = trunk(pose.chest);
  q.head = trunk(pose.head);
  const back: number[] = [],
    drones = {} as Record<"drone.L" | "drone.R", Vector3>;
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const a = pose[`arm${S}`];
    q[`upperArm.${S}`] = turnQ(Y, -s * a.in)
      .multiply(turnQ(X, -a.fwd))
      .multiply(turnQ(Z, s * a.out))
      .multiply(turnQ(Y, -s * a.twist));
    q[`foreArm.${S}`] = turnQ(X, -a.bend);
    q[`hand.${S}`] = turnQ(X, a.wrist).multiply(turnQ(Z, s * a.cock));
    q[`shoulder.${S}`] = Q().slerp(turnQ(X, -a.fwd).multiply(turnQ(Z, s * a.out)), 0.32);
    q[`wing.${S}`] = turnQ(Z, s * pose.wings * 26).multiply(turnQ(Y, -s * pose.wings * 12));
    if (pose.shield) {
      const world = q.hips.clone().multiply(q.chest).multiply(q[`upperArm.${S}`]).multiply(q[`foreArm.${S}`]);
      q[`shield.${S}`] = Q().slerp(world.invert().multiply(turnQ(Y, -HOLDS.shield[S][1])), pose.shield);
    }

    // Leg: put the sole where the pose says, then solve hip and knee.
    const f = pose[`foot${S}`],
      c = Math.cos(f.pitch * DEG),
      n = Math.sin(f.pitch * DEG);
    const lowest = Math.min(SOLE.y * c - SOLE.toe * n, SOLE.y * c - SOLE.heel * n);
    const ankle = new Vector3(s * f.x, f.y - lowest, f.z);
    const footQ = turnQ(Y, s * f.yaw).multiply(turnQ(X, f.pitch));
    const thigh = V(BONE[`lowerLeg.${S}`].local),
      shin = V(BONE[`foot.${S}`].local),
      l1 = thigh.length(),
      l2 = shin.length();
    const joint = V(BONE[`upperLeg.${S}`].local).applyQuaternion(q.hips).add(hipsAt);
    const to = ankle.sub(joint),
      d = Math.min(to.length(), (l1 + l2) * 0.9995),
      dir = to.normalize();
    const front = new Vector3(0, 0, 1).applyQuaternion(turnQ(Y, s * f.yaw));
    const side = new Vector3().crossVectors(dir, front).normalize(); // turning about this swings the thigh toward the front
    const A = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const t = dir.clone().applyAxisAngle(side, A),
      k = dir.clone().multiplyScalar(d).addScaledVector(t, -l1);
    const thighQ = basis(t, front).multiply(basis(thigh, Z).invert()),
      shinQ = basis(k, front).multiply(basis(shin, Z).invert());
    const hipsInv = q.hips.clone().invert();
    q[`upperLeg.${S}`] = hipsInv.clone().multiply(thighQ);
    q[`lowerLeg.${S}`] = thighQ.clone().invert().multiply(shinQ);
    q[`foot.${S}`] = shinQ.clone().invert().multiply(footQ);

    // Skirt plates are pushed by the thigh and never swing into it.
    const rel = t.clone().applyQuaternion(hipsInv);
    const fwd = Math.atan2(rel.z, -rel.y) / DEG,
      out = Math.atan2(s * rel.x, -rel.y) / DEG;
    q[`skirtF.${S}`] = turnQ(X, -Math.max(0, fwd) * 0.8);
    q[`skirtS.${S}`] = turnQ(Z, s * Math.max(0, out) * 0.7);
    back.push(-fwd);
  }
  q.skirtB = turnQ(X, Math.max(0, ...back) * 0.7);
  // Drones hold their place in the air and trail the body a little.
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const)
    drones[`drone.${S}`] = V(BONE[`drone.${S}`].world).add(new Vector3(pose.hips.x * 0.5, (pose.hips.y + 4) * 0.7 + s * 1.2, pose.hips.z * 0.4));
  return { q, hipsAt, drones };
}
