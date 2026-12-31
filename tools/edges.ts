// Counts the holes in the skin of a game file. A game that lights or cuts a mesh needs a closed one.
import { type BufferAttribute, type Object3D, SkinnedMesh } from "three";

/** Edges with a face on one side only: a hole in the skin. */
export function openEdges(object: Object3D): number {
  let open = 0;
  object.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return;
    const { position, skinIndex } = o.geometry.attributes as Record<string, BufferAttribute>,
      index = o.geometry.index!.array,
      at = (k: number) => [position!.getX(k), position!.getY(k), position!.getZ(k), skinIndex!.getX(k)].join(),
      edges = new Map<string, number>();
    for (let k = 0; k < index.length; k++) {
      const [a, b] = [at(index[k]!), at(index[k % 3 === 2 ? k - 2 : k + 1]!)];
      edges.set(`${a}/${b}`, (edges.get(`${a}/${b}`) ?? 0) + 1);
      edges.set(`${b}/${a}`, (edges.get(`${b}/${a}`) ?? 0) - 1);
    }
    open += [...edges.values()].filter((n) => n !== 0).length;
  });
  return open;
}
