// The one skeleton every mech shares. Do not change it per mech: the clips depend on it.
//
// Units are "u": a mech stands about 100u tall from the soles to the top of the head.
// +Y is up, +Z is the way the mech faces, +X is the mech's own LEFT.
// Every bone rests with no rotation, so a bone's local axes are the world axes and a
// part's `pos` is simply "how far from the joint", in the same directions everywhere.
import { Bone, Vector3 } from "three";

/** Exported models are in metres: a 100u mech is 2m tall. */
export const U = 0.02;

// name, parent, joint position in the rest pose (world, in u). ".L" bones are mirrored to ".R".
const TABLE = [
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
  ["shield.L", "foreArm.L", [29, 38, 0]], // a mount of its own, so a shield can stay upright in a guard
  ["upperLeg.L", "hips", [9, 35, 0]],
  ["lowerLeg.L", "upperLeg.L", [10, 22, 0]],
  ["foot.L", "lowerLeg.L", [10, 8, 0]],
  ["drone.L", "root", [40, 84, -8]], // touches nothing: a place in the air for things that fly beside the mech
];

const right = (n) => (n && n.endsWith(".L") ? n.slice(0, -2) + ".R" : n);

/** [{name, parent, world:[x,y,z], local:[x,y,z]}] in parent-before-child order. */
export const BONES = [];
for (const [name, parent, at] of TABLE) {
  BONES.push({ name, parent, world: at });
  if (name.endsWith(".L")) BONES.push({ name: right(name), parent: right(parent), world: [-at[0], at[1], at[2]] });
}
BONES.sort((a, b) => depth(a) - depth(b));
function depth(b) { let d = 0; for (let p = b.parent; p; d++) p = BONES.find((q) => q.name === p).parent; return d; }
export const BONE = Object.fromEntries(BONES.map((b) => [b.name, b]));
for (const b of BONES) b.local = b.world.map((v, i) => v - (b.parent ? BONE[b.parent].world[i] : 0));

/**
 * Places weapons and shields are held. Each is authored in its own space (+Z = muzzle or blade tip or
 * shield face, +Y = up, origin = the grip) and `rot` turns that space onto the bone.
 */
export const HOLDS = {
  // Barrel runs along the forearm, so it points where the forearm points.
  gun: { "hand.L": [90, 0, 0], "hand.R": [90, 0, 0], at: [0, -4, 0] },
  // Stands across the forearm: forward when the arm hangs, upright when the forearm is level.
  blade: { "hand.L": [0, 0, 0], "hand.R": [0, 0, 0], at: [0, -4, 0] },
  // Strapped to the outside of the forearm, face outward.
  shield: { "shield.L": [0, 90, 0], "shield.R": [0, -90, 0], at: [0, 0, 0] },
};

/** Sole corners used to keep feet on the ground (relative to the foot joint). */
export const SOLE = { y: -BONE["foot.L"].world[1], toe: 15, heel: -9 };

/** Fresh three.js bones, in metres, in the order skins count them. */
export function makeBones() {
  const map = {};
  const list = BONES.map((b) => {
    const bone = new Bone();
    // three.js strips dots from names in animation track paths, so runtime names use "_".
    bone.name = runtimeName(b.name);
    bone.position.set(...b.local).multiplyScalar(U);
    map[b.name] = bone;
    if (b.parent) map[b.parent].add(bone);
    return bone;
  });
  return { list, map, root: list[0] };
}
export const runtimeName = (n) => n.replace(".", "_");
export const restOf = (n) => new Vector3(...BONE[n].world);
