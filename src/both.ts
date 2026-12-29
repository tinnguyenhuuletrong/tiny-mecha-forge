// Two hands on one weapon. A pose then says where the WEAPON is (see `carry` in clips.ts) and both arms are solved onto it.
// Arms this short barely meet in front of the chest, so the shoulder joints pull out, as they do on the plastic kits.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { BONE, HOLDS } from "./skeleton.ts";
import { type Kind, type Pose, solve } from "./clips.ts";
import type { Bone, Module, Vec3 } from "./types.ts";

const DEG = Math.PI / 180,
  AXIS = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) },
  turn = (axis: Vector3, deg: number) => new Quaternion().setFromAxisAngle(axis, deg * DEG);

/** How far a shoulder joint pulls out of the body, and how far the second fist may be from the grip. In u. */
export const PULL = 10,
  SPAN = [7, 20] as const;
export type Second = NonNullable<Module["second"]>;
export interface Both {
  hold: "gun" | "blade";
  second: Second;
  /** The hand on the grip. */
  main: "L" | "R";
}
export const kindOf = ({ hold, second }: Pick<Both, "hold" | "second">): Kind => (hold === "gun" ? "gun" : second.at[2] > 0 ? "pole" : "hilt");

/** Where the middle between the fists is, from the chest joint, and where the weapon points. For a grip in the right hand. */
export const READY_CARRY: Record<Kind, { x: number; y: number; z: number; turn: number; pitch: number; roll: number }> = {
  pole: { x: 0, y: 8, z: 25.5, turn: 65, pitch: 37, roll: 0 },
  hilt: { x: -1.3, y: 4.2, z: 25.8, turn: -28, pitch: 54, roll: 0 },
  gun: { x: -4, y: 6, z: 25.5, turn: 76, pitch: 9, roll: 0 },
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

/** Like solve, with both hands on the weapon. `miss` is how far the worse hand falls short, in u. */
export function solveBoth(drawn: Pose, both: Both) {
  const pose = both.main === "R" ? drawn : mirrored(drawn),
    r = solve(pose),
    on = 1 - pose.carry.free,
    slides: Partial<Record<Bone, Vector3>> = {};
  for (const S of ["L", "R"] as const) for (const b of [`upperArm.${S}`, `shoulder.${S}`] as const) slides[b] = new Vector3(...BONE[b].local); // always stated, so clips blend
  if (on <= 0) return { ...r, slides, miss: 0 };

  const { hold, second, main } = both,
    c = pose.carry,
    base = READY_CARRY[kindOf(both)],
    m = main === "R" ? 1 : -1;
  const way = turn(AXIS.y, m * (base.turn + c.turn))
    .multiply(turn(AXIS.x, -(base.pitch + c.pitch)))
    .multiply(turn(AXIS.z, m * (base.roll + c.roll)));
  if (c.aim) way.slerp(r.q.hips.clone().multiply(r.q.chest).invert().multiply(turn(AXIS.x, -c.kick)), c.aim);
  const across = new Vector3(...second.at).applyQuaternion(way),
    grip = new Vector3(m * (base.x + c.x), base.y + c.y, base.z + c.z).addScaledVector(across, -0.5);
  let miss = 0;
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const holds = S === main,
      to = holds ? grip : grip.clone().add(across),
      bar = AXIS[holds ? (hold === "gun" ? "y" : "z") : (second.along ?? "z")].clone().applyQuaternion(way);
    const joint = new Vector3(...BONE[`upperArm.${S}`].local),
      l1 = new Vector3(...BONE[`foreArm.${S}`].local).length(),
      l2 = new Vector3(...BONE[`hand.${S}`].local).length(),
      fist = new Vector3(...BONE[`grip.${S}`].local).length(),
      most = (l1 + l2) * 0.975;
    const from = joint.clone(),
      elbow = joint.clone().add(new Vector3(s * 5, -9, -2)),
      down = new Vector3(),
      arm = new Vector3(),
      fore = new Vector3();
    let short = 0;
    // The fist may turn freely round the bar, so it follows the forearm, and the forearm depends on the fist: go round a few times.
    for (let i = 0; i < 8; i++) {
      down
        .subVectors(to, elbow)
        .addScaledVector(bar, -bar.dot(new Vector3().subVectors(to, elbow)))
        .normalize();
      const wrist = to.clone().addScaledVector(down, -fist),
        line = wrist.clone().sub(joint),
        far = line.length(),
        pull = Math.min(PULL, Math.max(0, far - most));
      short = Math.max(0, far - most - pull);
      from.copy(joint).addScaledVector(line.normalize(), pull);
      const d = Math.min(most, wrist.distanceTo(from)),
        dir = wrist.sub(from).normalize();
      // Elbows hang down and out.
      const hang = new Vector3(s * 1.7, -1, 0);
      hang.addScaledVector(dir, -hang.dot(dir)).normalize();
      const a = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
      arm.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(hang, Math.sin(a));
      elbow.copy(from).addScaledVector(arm, l1);
      fore.copy(dir).multiplyScalar(d).add(from).sub(elbow).normalize();
    }
    miss = Math.max(miss, short);
    // The elbow is a hinge about the arm's own x.
    const x = new Vector3().crossVectors(arm.clone().negate(), fore).normalize(),
      y = arm.clone().negate(),
      // The bone itself leans a little: its own direction goes onto the line from shoulder to elbow.
      upper = frame(x, y).multiply(
        new Quaternion().setFromUnitVectors(new Vector3(...BONE[`foreArm.${S}`].local).normalize(), new Vector3(0, -1, 0)),
      ),
      lower = frame(x, fore.clone().negate()),
      hand = frame(new Vector3().crossVectors(down.clone().negate(), bar), down.clone().negate());
    // Half of the wrist's twist happens in the forearm.
    const rel = lower.clone().invert().multiply(hand),
      twist = 2 * Math.atan2(rel.y, rel.w);
    lower.multiply(turn(AXIS.y, (((((twist / DEG + 540) % 360) + 360) % 360) - 180) / 2));
    const goal = {
      [`upperArm.${S}`]: upper,
      [`foreArm.${S}`]: upper.clone().invert().multiply(lower),
      [`hand.${S}`]: lower.clone().invert().multiply(hand),
      [`shoulder.${S}`]: new Quaternion().slerp(new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), arm), 0.32),
      ...(holds && { [`grip.${S}`]: hand.clone().invert().multiply(way).multiply(quat(HOLDS[hold][S]).invert()) }),
    } as Partial<Record<Bone, Quaternion>>;
    for (const [b, g] of Object.entries(goal) as [Bone, Quaternion][]) r.q[b].slerp(g, on);
    const pulled = from.sub(joint).multiplyScalar(on);
    slides[`upperArm.${S}`]!.add(pulled);
    slides[`shoulder.${S}`]!.addScaledVector(pulled, 0.6);
  }
  return { ...r, slides, miss: on > 0.99 ? miss : 0 };
}
const frame = (x: Vector3, y: Vector3) => new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)));
const quat = (r: Vec3) => new Quaternion().setFromEuler(new Euler(r[0] * DEG, r[1] * DEG, r[2] * DEG));
