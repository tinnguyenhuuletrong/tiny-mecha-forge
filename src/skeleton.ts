// The one skeleton every mech shares. Do not change it per mech: the clips depend on it.
//
// Units are "u": a mech stands about 100u tall from the soles to the top of the head.
// +Y is up, +Z is the way the mech faces, +X is the mech's own LEFT.
// Every bone rests with no rotation, so a bone's local axes are the world axes and a
// part's `pos` is simply "how far from the joint", in the same directions everywhere.
import { Bone as Bone3 } from "three";
import type { Bone, Hold, Vec3 } from "./types.ts";

/** Exported models are in metres: a 100u mech is 2m tall. */
export const U = 0.02;

// name, parent, joint position in the rest pose (world, in u). ".L" bones are mirrored to ".R".
type P3 = [number, number, number];
const TABLE: [Bone, Bone | null, P3][] = [
  ["root", null, [0, 0, 0]],
  ["hips", "root", [0, 36, 0]],
  ["skirtF.L", "hips", [6, 38, 7]],
  ["skirtS.L", "hips", [13, 38, 0]],
  ["skirtB", "hips", [0, 38, -8]],
  ["chest", "hips", [0, 43, 0]],
  ["head", "chest", [0, 63, 0]],
  ["back", "chest", [0, 54, -10]],
  ["wing.L", "back", [7, 58, -14]],
  ["shoulder.L", "chest", [18, 57, 0]],
  ["upperArm.L", "chest", [21, 56, 0]],
  ["foreArm.L", "upperArm.L", [22, 45, 0]],
  ["hand.L", "foreArm.L", [22, 33, 0]],
  ["grip.L", "hand.L", [22, 29, 0]], // what the fist holds. It has a bone of its own so that it can hide in a fold
  ["shield.L", "foreArm.L", [29, 38, 0]], // so has a shield, and it can stay upright in a guard
  ["upperLeg.L", "hips", [9, 35, 0]],
  ["lowerLeg.L", "upperLeg.L", [10, 22, 0]],
  ["foot.L", "lowerLeg.L", [10, 8, 0]],
  // The parts of a form: next to nothing on the robot, full size when he has become it. See HIDDEN.
  ["ship-gun", "chest", [0, 43, 0]],
  ["ship-side-gun.L", "chest", [0, 43, 0]],
  ["ship-wing.L", "chest", [0, 43, 0]],
  ["ship-engine", "chest", [0, 43, 0]],
  ["tank-gun", "head", [0, 63, 0]], // the head is the turret
  ["tank-top-gun", "head", [0, 63, 0]],
  ["tank-wheel.L", "hips", [0, 36, 0]],
  ["tank-plate", "hips", [0, 36, 0]],
  ["drone.L", "root", [40, 84, -8]], // touches nothing: a place in the air for things that fly beside the mech
];

const right = <B extends Bone | null>(n: B): B => (n?.endsWith(".L") ? (`${n.slice(0, -2)}.R` as B) : n);

/** [{name, parent, world:[x,y,z], local:[x,y,z]}] in parent-before-child order. */
export interface Joint {
  name: Bone;
  parent: Bone | null;
  world: P3;
  local: P3;
}
export const BONES: Joint[] = [];
for (const [name, parent, at] of TABLE) {
  BONES.push({ name, parent, world: at, local: [0, 0, 0] });
  if (name.endsWith(".L")) BONES.push({ name: right(name), parent: right(parent), world: [-at[0], at[1], at[2]], local: [0, 0, 0] });
}
BONES.sort((a, b) => depth(a) - depth(b));
function depth(b: Joint): number {
  return b.parent ? 1 + depth(BONES.find((q) => q.name === b.parent)!) : 0;
}
export const BONE = Object.fromEntries(BONES.map((b) => [b.name, b])) as Record<Bone, Joint>;
for (const b of BONES) b.local = b.world.map((v, i) => v - (b.parent ? BONE[b.parent].world[i]! : 0)) as P3;

/**
 * Places weapons and shields are held. Each is authored in its own space (+Z = muzzle or blade tip or
 * shield face, +Y = up, origin = the grip) and `rot` turns that space onto the bone.
 */
export const HOLDS: Record<Hold | "shield", { at: Vec3; L: Vec3; R: Vec3 }> = {
  // Barrel runs along the forearm, so it points where the forearm points.
  gun: { L: [90, 0, 0], R: [90, 0, 0], at: [0, 0, 0] },
  // Stands across the forearm: forward when the arm hangs, upright when the forearm is level.
  blade: { L: [0, 0, 0], R: [0, 0, 0], at: [0, 0, 0] },
  // The same, and the arm keeps the forearm level (see `staffArm` in modes.ts).
  staff: { L: [0, 0, 0], R: [0, 0, 0], at: [0, 0, 0] },
  // Strapped to the outside of the forearm, face outward and somewhat forward, so that it shows from the front.
  shield: { L: [0, 60, 0], R: [0, -60, 0], at: [0, 0, 0] },
};

/** Sole corners used to keep feet on the ground (relative to the foot joint). */
export const SOLE = { y: -BONE["foot.L"].world[1], toe: 15, heel: -9 };

/** The size of a thing that is hidden. Not 0: a flat matrix cannot be turned back. */
export const HIDDEN = 0.001;
export const isFormBone = (b: string) => /^(ship|tank)-/.test(b);
/** The parts of a form are out of sight until a clip brings them out. Bind the skin first: a skin is made at full size. */
export const hideForms = (bones: Record<Bone, Bone3>) => BONES.forEach((b) => isFormBone(b.name) && bones[b.name].scale.setScalar(HIDDEN));
/** Fresh three.js bones, in metres, in the order skins count them. */
export function makeBones() {
  const map = {} as Record<Bone, Bone3>;
  const list = BONES.map((b) => {
    const bone = new Bone3();
    // three.js strips dots from names in animation track paths, so runtime names use "_".
    bone.name = runtimeName(b.name);
    bone.position.set(...b.local).multiplyScalar(U);
    map[b.name] = bone;
    if (b.parent) map[b.parent].add(bone);
    return bone;
  });
  return { list, map, root: list[0]! };
}
export const runtimeName = (n: string): string => n.replace(".", "_");
/** The empty point at the mouth of a barrel: shots start there and fly along its +z. */
export const muzzleName = (slot: string, barrel: number) => `muzzle_${runtimeName(slot)}_${barrel}`;
