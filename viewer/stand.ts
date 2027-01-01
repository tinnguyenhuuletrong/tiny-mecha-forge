// One moment of a move, put on the bones. The sheets and the films both use it, for robots and creatures.
import { Quaternion, Vector3 } from "three";
import type { BuiltMech } from "../src/build.ts";
import { type Sample, sizeOf } from "../src/modes.ts";
import { type Rig, rigOf } from "../src/rig.ts";
import type { BONES } from "../src/skeleton.ts";

/** He goes round in a circle, `far` metres from where he began: to see what he does to the air. */
export function rounds(mech: BuiltMech, far: number, wide = 1.1) {
  const a = far / wide;
  mech.object.position.set(Math.sin(a) * wide, 0, Math.cos(a) * wide);
  mech.object.rotation.y = a + Math.PI / 2;
  mech.object.updateMatrixWorld(true);
}
export function stand(mech: BuiltMech, s: Sample | null, { rig }: { rig?: Rig }) {
  const { u, joints } = rigOf({ rig });
  for (const b of joints as typeof BONES) {
    const o = mech.bones[b.name];
    o.quaternion.copy(s?.q[b.name] ?? new Quaternion());
    o.position.copy(s?.at[b.name] ?? new Vector3(...b.local)).multiplyScalar(u);
    o.scale.copy(s?.size?.[b.name] ?? sizeOf(b.name));
  }
  mech.object.updateMatrixWorld(true);
  mech.skeleton.update();
}
