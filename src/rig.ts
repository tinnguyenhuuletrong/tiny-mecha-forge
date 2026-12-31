// What the shared code must know of any body: its joints, and how long one "u" is. The biped's own table is in skeleton.ts.
import { Bone as Bone3, type Quaternion, type Vector3 } from "three";
import { BONES, U, runtimeName } from "./skeleton.ts";
import type { Bone } from "./types.ts";

export type P3 = [number, number, number];
/** One joint: where it is when the body rests (in u, in the world), and from its parent. Every bone rests with no rotation. */
export interface Joint<B extends string = string> {
  name: B;
  parent: B | null;
  world: P3;
  local: P3;
}
/** The joints of a body, parents first, and the metres in one u. A bigger u is a bigger body. */
export interface Rig {
  joints: readonly Joint[];
  u: number;
}
/** Bone rotations, and where the joints are that do not sit at their rest place (u, in the parent's space). */
export interface Turned<B extends string = string> {
  q: Record<B, Quaternion>;
  at: Partial<Record<B, Vector3>>;
}
type Sided<B extends string> = B extends `${infer N}.L` ? B | `${N}.R` : B;
const right = <B extends string | null>(n: B): B => (n?.endsWith(".L") ? (`${n.slice(0, -2)}.R` as B) : n);

/** name, parent, place at rest. A ".L" joint gets its ".R" twin by itself. */
export function jointsOf<const B extends string>(table: readonly (readonly [B, NoInfer<B> | null, P3])[]): Joint<Sided<B>>[] {
  const out: Joint[] = [];
  for (const [name, parent, at] of table) {
    out.push({ name, parent, world: at, local: [0, 0, 0] });
    if (name.endsWith(".L")) out.push({ name: right(name), parent: right(parent), world: [-at[0], at[1], at[2]], local: [0, 0, 0] });
  }
  const by = new Map(out.map((j) => [j.name, j])),
    depth = (j: Joint): number => (j.parent ? 1 + depth(by.get(j.parent)!) : 0);
  out.sort((a, b) => depth(a) - depth(b));
  for (const j of out) j.local = j.world.map((v, i) => v - (j.parent ? by.get(j.parent)!.world[i]! : 0)) as P3;
  return out as Joint<Sided<B>>[];
}
/** The robot's own rig, or the one that a creature brings. Shared code asks this and never reads BONES or U by itself. */
export const rigOf = ({ rig }: { rig?: Rig }): Rig => rig ?? { joints: BONES, u: U };
/** Fresh three.js bones for a rig, in metres, in the order skins count them. The names are typed as a robot's. */
export function bonesOf({ joints, u }: Rig) {
  const map = {} as Record<Bone, Bone3>,
    list = joints.map((j) => {
      const bone = new Bone3();
      bone.name = runtimeName(j.name);
      bone.position.set(...j.local).multiplyScalar(u);
      map[j.name as Bone] = bone;
      if (j.parent) map[j.parent as Bone].add(bone);
      return bone;
    });
  return { list, map, root: list[0]! };
}
