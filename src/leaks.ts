// Is a mesh a closed solid? Shoots lines through it and counts how often they go in and out.
import * as THREE from "three";
import type { Vec3 } from "./types.ts";

/** Above this share of leaking lines a mesh counts as open. */
export const LEAK = 0.08;
/**
 * Is it a closed solid? A straight line must go out as often as it goes in. This forgives the cracks between
 * triangles of different size that cutting leaves behind, which counting edges would not.
 */
export function leaks(at: readonly number[], tri: readonly number[]): { share: number; where?: Vec3 } {
  const T = tri.length / 3,
    p = (i: number) => new THREE.Vector3(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]),
    faces = Array.from({ length: T }, (_, f) => {
      const a = p(tri[f * 3]!);
      return { a, e1: p(tri[f * 3 + 1]!).sub(a), e2: p(tri[f * 3 + 2]!).sub(a) };
    });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    N = 160,
    h = new THREE.Vector3(),
    s = new THREE.Vector3(),
    q = new THREE.Vector3();
  let bad = 0,
    where: Vec3 | undefined;
  for (let i = 0; i < N; i++) {
    const f = faces[Math.floor(rnd() * T)]!,
      o = f.a
        .clone()
        .addScaledVector(f.e1, 0.2 + rnd() * 0.25)
        .addScaledVector(f.e2, 0.2 + rnd() * 0.25),
      d = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    let sum = 0;
    for (const { a, e1, e2 } of faces) {
      const det = e1.dot(h.crossVectors(d, e2));
      if (Math.abs(det) < 1e-9) continue;
      s.subVectors(o, a);
      const u = s.dot(h) / det;
      if (u < 0 || u > 1) continue;
      const w = d.dot(q.crossVectors(s, e1)) / det;
      if (w >= 0 && u + w <= 1) sum += Math.sign(det);
    }
    if (sum) {
      bad++;
      where ??= [o.x, o.y, o.z];
    }
  }
  return { share: bad / N, where };
}
