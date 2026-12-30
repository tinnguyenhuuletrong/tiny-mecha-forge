import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape } from "three";
import type { BufferGeometry } from "three";
import { faces, group, lerp, put, range, skin } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

/**
 * Like skin(), for flat sections: half the points run along the front, the other half back along the rear. The ends are closed with a strip
 * from front to rear, because skin() closes a long bent end with straight chords, and on a bowed plate those stick out of the back.
 */
const flat = (rings: Vec3[][]) => {
  const n = rings[0]!.length,
    last = (rings.length - 1) * n,
    ends = [0, last].flatMap((o) => range(n / 2 - 1, (i) => [o + i, o + i + 1, o + n - 2 - i, o + n - 1 - i]));
  return faces(rings.flat(), [
    ...range(rings.length - 1, (r) => range(n, (i) => [r * n + i, r * n + ((i + 1) % n), (r + 1) * n + ((i + 1) % n), (r + 1) * n + i])).flat(),
    ...ends,
  ]);
};

/**
 * A fire axe's head, the shape Tocsin's whole set repeats: a thick neck at y = 0 that flares along +Y to one thin crescent edge.
 * x runs along the edge, z is the thickness. `length` is measured in the middle of the blade, `bulge` is how much of it is the crescent.
 */
export function axe(o: { length: number; neck: number; flare: number; thick: number; thin?: number; bulge?: number; curve?: number }) {
  const { length, neck, flare, thick, thin = 1.2, bulge = 4, curve = 2 } = o;
  const half = (t: number) => (neck + (flare - neck) * Math.max(0, t) ** curve) / 2;
  const at = (u: number, t: number, side: 1 | -1, grow = 0): Vec3 => [
    u * (half(t) + grow),
    t * (length - bulge) + bulge * t ** 2 * (1 - u * u),
    side * ((lerp(thick, thin, Math.max(0, t) ** 0.8) / 2) * (1 - 0.4 * u ** 4) + grow),
  ];
  const across = range(9, (_, t) => t * 2 - 1);
  const ring = (t: number, grow: number, thin = 1, up = 0) => {
    const row = (side: 1 | -1) => across.map((u) => at(u, t, side, grow)).map(([x, y, z]): Vec3 => [x, y + up, z * thin]);
    return [...row(1), ...row(-1).reverse()];
  };
  // Both ends run out to almost no thickness: a ground edge at the tip, and no flat cap at the foot that would stick out of a bowed plate.
  const slab = (t0: number, t1: number, n: number, grow: number, tip: number) =>
    flat([...(t0 > 0 ? [ring(t0, grow, 0.1)] : []), ...range(n, (_, k) => ring(lerp(t0, t1, k), grow)), ring(t1, grow, 0.1, tip)]);
  return {
    /** The head, up to station `to`. Under an edge, stop it a little inside: two skins on one curve weave through each other. */
    body: (to = 1) => slab(0, to, 9, 0, 0.2),
    /** The ground cutting edge, from station `from` (0 to 1) to the tip. */
    edge: (from = 0.82) => slab(from, 1, 4, 0.35, 1.2),
    /** A flat field on one face, `u` of the width, between two stations, `lift` proud of it. */
    field: (u: number, t0: number, t1: number, lift = 0.5, side: 1 | -1 = 1) =>
      flat(
        range(7, (_, k): Vec3[] => {
          const t = lerp(t0, t1, k),
            row = across.map((a) => at(a * u, t, side));
          return [...row.map(([x, y, z]): Vec3 => [x, y, z + side * lift]), ...row.reverse().map(([x, y]): Vec3 => [x, y, side * 0.2])];
        }),
      ),
  };
}

/** A scaling ladder: foot at the origin, climbing +Y, facing +Z. */
export function ladder(o: { length: number; width: number; rungs: number; rail?: number }): { rails: BufferGeometry; rungs: BufferGeometry } {
  const { length, width, rungs, rail = 2.2 } = o,
    step = length / rungs;
  return {
    rails: group(...[-1, 1].map((s) => put(new BoxGeometry(rail, length, rail * 1.4), [(s * (width - rail)) / 2, length / 2, 0]))),
    rungs: group(...range(rungs, (i) => put(new CylinderGeometry(0.85, 0.85, width - rail, 8), [0, step * (i + 0.5), 0], [0, 0, 90]))),
  };
}

const drawn = (points: Vec2[], depth: number) => {
  const s = new Shape();
  s.moveTo(...points[0]!);
  for (const p of points.slice(1)) s.lineTo(...p);
  return new ExtrudeGeometry(s, { depth, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 1 });
};

/** The company's emblem, 28 high and 17 wide, facing +Z: a flame with three tongues, and the drop of water that puts it out. */
export const flame = (depth: number, size = 1) =>
  drawn(
    (
      [
        [0, -13],
        [5, -11.4],
        [8, -6.4],
        [8.4, -1],
        [6.6, 5.4],
        [4.8, 1.2],
        [4, 6],
        [0.4, 15],
        [-1.6, 7.6],
        [-4, 3.4],
        [-6, 8.4],
        [-8.4, 0],
        [-8, -6.4],
        [-5, -11.4],
      ] satisfies Vec2[]
    ).map(([x, y]): Vec2 => [x * size, y * size]),
    depth,
  );
export const drop = (depth: number, size = 1) =>
  drawn(
    (
      [
        [0, -10],
        [2.8, -9],
        [4, -6.4],
        [3, -3],
        [0, 3],
        [-3, -3],
        [-4, -6.4],
        [-2.8, -9],
      ] satisfies Vec2[]
    ).map(([x, y]): Vec2 => [x * size, y * size]),
    depth,
  );

/** A steel hook in the xy plane, foot at the origin, climbing +Y and curling over to +X. */
export const claw = (r: number, thick: number) =>
  skin(
    range(9, (_, t): Vec3[] => {
      const a = Math.PI * (1 - 1.15 * t),
        w = lerp(thick, 0.3, t ** 1.6);
      return range(8, (i) => {
        const b = (i / 8) * Math.PI * 2,
          d = r + Math.cos(b) * w;
        return [r + Math.cos(a) * d, Math.sin(a) * d * 1.25, Math.sin(b) * w * 0.8];
      });
    }),
  );
