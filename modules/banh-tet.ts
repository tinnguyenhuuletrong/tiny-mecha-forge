import { BoxGeometry, LatheGeometry, Vector2 } from "three";
import { defineModule, each, free, group, inlay, put, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { tuft } from "../parts/tet.ts";

const AXIS = 9.4; // the middle of the cake, below the hull
const R = 7;
// The roll in its leaves: a round tail, a straight body, open in front.
const roll = put(
  new LatheGeometry(
    (
      [
        [0, -11.6],
        [3.4, -11.2],
        [5.6, -9.6],
        [6.7, -6.6],
        [R, -3],
        [R, 14],
        [R, 39],
        [0, 39],
      ] as [number, number][]
    ).map(([r, z]) => new Vector2(r, z)),
    28,
  ),
  [0, 0, 0],
  [90, 0, 0],
);
// One leaf of the wrapping lies over the other on a slant.
const overlap = put(new BoxGeometry(8, 30, 80), [6, 0, 9], [0, 26, 0]);

export default defineModule({
  name: "banh-tet",
  title: "Bánh tét cannon",
  concept:
    "The long New Year cake of the South, brother of the square bánh chưng from the North: sticky rice in banana leaves, tied with string, cut open in front. The shot comes out of the pork in the middle.",
  fits: ["ship-gun"],
  size: "L",
  muzzles: [[0, AXIS, 45]],
  effects: [{ play: "banh-tet-ban", on: "shot" }],
  palette: {
    leaf: { color: "#1d5a24", finish: "armor" },
    fold: { color: "#2f7a2c", finish: "armor" },
    string: { color: "#ead9a0", finish: "matte" },
    rice: { color: "#eef0cf", finish: "matte" },
    bean: { color: "#eab52a", finish: "matte" },
    pork: { color: "#d8705e", finish: "matte" },
    trim: "@accent",
    dark: { color: "#1a0f12", finish: "matte" },
  },
  parts: [
    { name: "saddle", shape: "box", color: "trim", size: [8, 9, 15], chamfer: 1.6, pos: [0, 2.6, 3] },
    { name: "roll", shape: "free", color: "leaf", pos: [0, AXIS, 0], mesh: free(roll) },
    { name: "leafover", shape: "free", color: "fold", pos: [0, AXIS, 0], mesh: free(inlay(roll, overlap, 0.35)) },
    ...each([-5.5, 2.1, 9.7, 17.3, 24.9, 32.5], (z, i) => ({
      name: `string${i}`,
      shape: "ring" as const,
      color: "string" as const,
      r: R + 0.1,
      thick: 1.3,
      axis: "z" as const,
      pos: [0, AXIS, z] as Vec3,
    })),
    {
      name: "stringlong",
      shape: "box",
      color: "string",
      size: [1.3, 1.3, 38.6],
      chamfer: 0.3,
      pos: [0, AXIS + R + 0.1, 13.6],
      copies: { n: 4, orbit: [0, 0, 90], orbitAt: [0, AXIS, 13.6] },
    },
    // the leaves are peeled back round the mouth
    {
      name: "peel",
      shape: "free",
      color: "fold",
      pos: [0, AXIS, 0],
      mesh: free(
        group(
          ...range(8, (i) => {
            const a = ((i + 0.5) * Math.PI) / 4,
              o: Vec3 = [Math.cos(a), Math.sin(a), 0];
            return tuft([o[0] * 6.2, o[1] * 6.2, 37.4], [o[0] * 0.34, o[1] * 0.34, -1], o, 9, 5.6, 1.6);
          }),
        ),
      ),
    },
    // the slice: rice, mung bean, pork, and the barrel
    { name: "rice", shape: "cyl", color: "rice", r: 6.3, h: 8, axis: "z", sides: 28, bevel: 0.7, pos: [0, AXIS, 40] },
    { name: "bean", shape: "cyl", color: "bean", r: 4.7, h: 3, axis: "z", sides: 24, bevel: 0.3, pos: [0, AXIS, 43.2] },
    { name: "pork", shape: "ring", color: "pork", r: 2.7, thick: 1.8, axis: "z", pos: [0, AXIS, 44.6] },
    { name: "bore", shape: "cyl", color: "dark", r: 2.3, h: 2, axis: "z", sides: 18, pos: [0, AXIS, 44] },
  ],
});
