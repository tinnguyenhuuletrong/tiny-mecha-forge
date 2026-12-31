// What a robot weighs. Every bone carries some solids; a solid has a volume, and the volume is the mass.
import { Matrix4, Vector3 } from "three";
import { type Placed, solidGeometry } from "./build.ts";
import type { Sample } from "./modes.ts";
import { worldMatrices } from "./modes.ts";
import { floats } from "./shapes.ts";
import { isFormBone } from "./skeleton.ts";
import type { Bone, FormName } from "./types.ts";

/** In u a second, every second: 50u is a metre. */
export const GRAVITY = 490;
/** 1000 u3 of armour weigh 1. A gun is solid steel, armour is a shell. */
const STEEL = 2.5;
/** All that one bone carries. */
export interface Lump {
  bone: Bone;
  mass: number;
  /** The middle of its mass, in the space of the bone. */
  middle: Vector3;
  /** How wide the mass lies around that middle on each axis: the mean of x2, y2, z2. */
  spread: Vector3;
}
/** What each bone carries, on the robot or in a form. In a form the weapon and the shield are gone. A drone flies by itself. */
export function lumpsOf(solids: Pick<Placed, "part" | "matrix" | "bone" | "gear">[], form?: FormName): Lump[] {
  const all = new Map<Bone, { mass: number; first: Vector3; second: Vector3 }>();
  for (const s of solids) {
    const stowed = !!form && (s.bone.startsWith("grip") || (s.bone.startsWith("shield") && !!s.gear)),
      otherForm = isFormBone(s.bone) && !(form && s.bone.startsWith(form));
    if (s.bone.startsWith("drone") || stowed || otherForm) continue;
    if (!all.has(s.bone)) all.set(s.bone, { mass: 0, first: new Vector3(), second: new Vector3() });
    const sum = all.get(s.bone)!;
    for (const { geometry } of solidGeometry(s)) {
      const m = moments(floats(geometry)),
        weight = (Math.sign(m.volume) * (s.bone.includes("gun") ? STEEL : 1)) / 1000;
      sum.mass += m.volume * weight;
      sum.first.addScaledVector(m.first, weight);
      sum.second.addScaledVector(m.second, weight);
    }
  }
  return [...all]
    .filter(([, { mass }]) => mass > 1e-4)
    .map(([bone, { mass, first, second }]) => {
      const middle = first.divideScalar(mass);
      return { bone, mass, middle, spread: second.divideScalar(mass).sub(middle.clone().multiply(middle)) };
    });
}
/** Volume, and the sums of x and of x2 over it: each triangle makes a tetrahedron with the origin, and the ones outside cancel out. */
function moments(xyz: ArrayLike<number>) {
  let volume = 0;
  const first = new Vector3(),
    second = new Vector3(),
    [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < xyz.length; i += 9) {
    [a, b, c].forEach((v, k) => v.set(xyz[i + k * 3]!, xyz[i + k * 3 + 1]!, xyz[i + k * 3 + 2]!));
    const box = a.dot(b.clone().cross(c));
    volume += box / 6;
    for (const k of ["x", "y", "z"] as const) {
      const sum = a[k] + b[k] + c[k];
      first[k] += (box / 24) * sum;
      second[k] += (box / 120) * (a[k] ** 2 + b[k] ** 2 + c[k] ** 2 + sum ** 2);
    }
  }
  return { volume, first, second };
}
export const massOf = (body: readonly Lump[]) => body.reduce((n, l) => n + l.mass, 0);
/** The middle of all the mass, in a pose. */
export function middleOf(body: readonly Lump[], pose: Sample, joints?: Parameters<typeof worldMatrices>[1]): Vector3 {
  const at = worldMatrices(pose, joints);
  return body.reduce((v, l) => v.addScaledVector(l.middle.clone().applyMatrix4(at[l.bone]), l.mass), new Vector3()).divideScalar(massOf(body));
}
/** How hard it is to turn these lumps about a point, on each axis of the world. */
export function inertiaOf(body: readonly Lump[], at: Record<Bone, Matrix4>, about: Vector3): Vector3 {
  const sum = new Vector3();
  for (const { bone, mass, middle, spread } of body) {
    const p = middle.clone().applyMatrix4(at[bone]).sub(about),
      e = at[bone].elements,
      // The spread seen from the world: each axis of the bone, squared.
      wide = [0, 1, 2].map((k) => e[k]! ** 2 * spread.x + e[k + 4]! ** 2 * spread.y + e[k + 8]! ** 2 * spread.z),
      [x, y, z] = [p.x ** 2 + wide[0]!, p.y ** 2 + wide[1]!, p.z ** 2 + wide[2]!];
    sum.x += mass * (y + z);
    sum.y += mass * (x + z);
    sum.z += mass * (x + y);
  }
  return sum;
}
