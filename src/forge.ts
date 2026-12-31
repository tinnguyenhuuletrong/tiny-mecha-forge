// The authoring API. A mech, module or loadout file imports from here and exports one definition.
// The definition must come out as plain data (numbers, strings, lists), but how you compute it is up to you.
export { cut, faces, free, group, hull, inlay, join, overlap, put, sheet, skin, warp } from "./free.ts";
export { glb } from "./glb.ts";
import { Euler, Matrix4, Vector3 } from "three";
import type { Loadout, Mech, Module, Recipe, Vec2, Vec3 } from "./types.ts";

export type { Fold, Mode, Part, Ring, Shape, Solid, Vec2, Vec3 } from "./types.ts";

export const defineMech = <const C extends string>(mech: Mech<C>): Mech<C> => mech;
export const defineModule = <const C extends string>(module: Module<C>): Module<C> => module;
export const defineEffect = (effect: Recipe): Recipe => effect;
export const defineLoadout = (loadout: Loadout): Loadout => loadout;

/** n results of fn(i, t), t running 0 to 1. Spread it into `parts` for rows that change as they go. */
export const range = <const T>(n: number, fn: (i: number, t: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => fn(i, n > 1 ? i / (n - 1) : 0));
/** One part per entry of a list: like list.map, but colours and [x, y, z] keep their exact types. */
export const each = <const I, const T>(list: readonly I[], fn: (item: I, i: number) => T): T[] => list.map(fn);
/** Draw the right half of an outline from the top middle to the bottom middle; get the whole, even on both sides. */
export const symmetric = (half: readonly Vec2[]): Vec2[] => [
  ...half,
  ...half
    .filter(([x]) => x !== 0)
    .toReversed()
    .map(([x, y]): Vec2 => [-x, y]),
];
/**
 * The `rot` that makes a part's +Y run along `along` and turns its +Z to face `face` (as near as it can). For any `rot`:
 * a plate, a free shape in put(), a bone in a mode.   rot: aim([1, 1, 0], [0, 0, 1])
 */
export const aim = (along: Vec3, face: Vec3): Vec3 => {
  const y = new Vector3(...along).normalize(),
    x = new Vector3().crossVectors(y, new Vector3(...face)).normalize(),
    { x: a, y: b, z: c } = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
  return [a, b, c].map((v) => +((v * 180) / Math.PI).toFixed(2)) as unknown as Vec3;
};
/** Corners of a regular polygon. `inner`, a share of `r` below 1, makes a star, gear or flower: polygon(8, 10, 0.6). */
export const polygon = (n: number, r: number, inner = 1, turn = 0): Vec2[] =>
  range(inner === 1 ? n : n * 2, (i) => {
    const a = ((turn + (360 * i) / (inner === 1 ? n : n * 2)) * Math.PI) / 180,
      k = i % 2 && inner !== 1 ? r * inner : r;
    return [Math.sin(a) * k, Math.cos(a) * k];
  });
/** Points along a circle's arc in the outline plane, from one angle to another (0 is up, clockwise). Good for curved blades. */
export const arc = (r: number, from: number, to: number, n = 8, at: Vec2 = [0, 0]): Vec2[] =>
  range(n, (_, t) => {
    const a = ((from + (to - from) * t) * Math.PI) / 180;
    return [at[0] + Math.sin(a) * r, at[1] + Math.cos(a) * r];
  });
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
