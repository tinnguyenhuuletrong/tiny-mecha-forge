// What a body in bodies/ draws its poses with: a trunk that leans, a limb that reaches for a point, a foot that walks.
// The biped has its own, older sums inside solve() in pose.ts.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";

export const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1);
const DEG = Math.PI / 180;
export const turnQ = (axis: Vector3, deg: number) => new Quaternion().setFromAxisAngle(axis, deg * DEG);
/** How a bone of the trunk stands against the one before it, in degrees: lean + = nose down, turn + = to its left, tilt + = left side up. */
export interface Trunk {
  lean: number;
  turn: number;
  tilt: number;
}
export const still: Trunk = { lean: 0, turn: 0, tilt: 0 };
export const trunk = ({ lean, turn, tilt }: Trunk) => new Quaternion().setFromEuler(new Euler(lean * DEG, turn * DEG, tilt * DEG, "YXZ"));
/** To and fro: 0, 1, 0, -1, 0 while t goes from 0 to 1. */
export const wave = (t: number) => Math.sin(t * Math.PI * 2);

/** Where a foot is, from where it stands at rest: x outward, y up, z ahead (u), and its toe up or down (degrees, + = heel up). */
export interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number;
}
/** One foot in a walk: on the floor it goes back at the speed of the ground, then it is lifted and brought ahead. `on`: the share of the time on the floor. */
export const step = (phase: number, stride: number, lift: number, on: number): Omit<Foot, "x"> => {
  const p = ((phase % 1) + 1) % 1;
  if (p < on) return { z: stride * (0.5 - p / on), y: 0, pitch: 0 };
  const a = (p - on) / (1 - on);
  return { z: stride * (a * a * (3 - 2 * a) - 0.5), y: lift * Math.sin(a * Math.PI), pitch: 26 * Math.sin(a * Math.PI) * (1 - a) };
};
/** Turns -Y onto `down`, keeping +Z near `front`. */
export const basis = (down: Vector3, front: Vector3) => {
  const y = down.clone().negate().normalize(),
    x = new Vector3().crossVectors(y, front).normalize(),
    z = new Vector3().crossVectors(x, y);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
};
/**
 * joint: where the limb starts (world). to: where its end must be. upper, lower: the two bones at rest, joint to joint.
 * front: the way the foot points. knee: 1 bends the middle joint to the front (a knee), -1 to the back (an elbow, a hock).
 * Gives the world rotation of both bones. A point too far away is reached for with an almost straight limb.
 */
export function reach(joint: Vector3, to: Vector3, upper: Vector3, lower: Vector3, front: Vector3, knee: 1 | -1 = 1) {
  const l1 = upper.length(),
    l2 = lower.length(),
    line = to.clone().sub(joint),
    d = Math.min(line.length(), (l1 + l2) * 0.9995),
    dir = line.normalize(),
    side = new Vector3().crossVectors(dir, front).normalize(),
    A = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))),
    first = dir.clone().applyAxisAngle(side, knee * A),
    second = dir.clone().multiplyScalar(d).addScaledVector(first, -l1);
  return { upper: basis(first, front).multiply(basis(upper, Z).invert()), lower: basis(second, front).multiply(basis(lower, Z).invert()) };
}
