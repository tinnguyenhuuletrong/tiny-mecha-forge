// The solid shapes, about 1 in radius: place and normal of each corner, three corners for a face, no smooth edges.
import type { MESHES } from "./format.ts";

type P = [number, number, number];
export function solidMesh(name: (typeof MESHES)[number]): Float32Array {
  const g = (1 + Math.sqrt(5)) / 2,
    points: P[] =
      name === "rock" // an icosahedron
        ? [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map((p) => p.map((v) => v / 1.9) as P) // prettier-ignore
        : name === "shard" // a long splinter, its tips on y
          ? [[0, 1, 0], [0, -1, 0], [0.16, 0, 0], [0, 0, 0.16], [-0.16, 0, 0], [0, 0, -0.16]] // prettier-ignore
          : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const [x, y, z] = name === "card" ? [0.45, 0.8, 0.03] : [0.58, 0.58, 0.58]; // a card is flat: paper, a petal, a leaf
              return [i & 1 ? x : -x, i & 2 ? y : -y, i & 4 ? z : -z] as P;
            }),
    faces =
      name === "rock"
        ? [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] // prettier-ignore
        : name === "shard"
          ? [0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 2, 5, 1, 2, 3, 1, 3, 4, 1, 4, 5, 1, 5, 2]
          : [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5],
    out: number[] = [];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => points[faces[i + k]!]!) as [P, P, P],
      u = b.map((v, k) => v - a[k]!) as P,
      w = c.map((v, k) => v - a[k]!) as P,
      n: P = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      long = Math.hypot(...n);
    for (const p of [a, b, c]) out.push(...p, ...n.map((v) => v / long));
  }
  return new Float32Array(out);
}
