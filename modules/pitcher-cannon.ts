import { SphereGeometry } from "three";
import { aim, defineModule, free, group, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { cord, horn, leaf, plate } from "../parts/flytrap.ts";
import type { Surf } from "../parts/flytrap.ts";

// The trumpet's skin, bare: [height of the middle, z, radius]. The last few turn back in and hollow the mouth.
const STEM: Vec3[] = [
  [11.4, -2.6, 0.7], // the end of the stalk rolls up, like a young fern
  [9, -4.9, 1.4],
  [5.6, -4.1, 2.6],
  [4.2, 0, 3.7],
  [4.2, 6, 4.6],
  [4, 13, 5.6],
];
const THROAT: Vec3[] = [
  [4, 12.6, 5.6],
  [3.6, 19, 6.8],
  [3.2, 25, 8.4],
  [3, 28.6, 10.2],
  [3, 28, 8.4],
  [3.4, 23, 6.4],
  [3.6, 17, 5],
];
/** The outside of the throat as a surface: u once round (0 is on top), v from the back to the lip. */
const throat: Surf = (u, v, off = 0) => {
  const at = v * 3,
    i = Math.min(2, Math.floor(at)),
    [a, b] = [THROAT[i]!, THROAT[i + 1]!],
    k = at - i;
  const [y, z, r] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + off];
  return [Math.sin(u * Math.PI) * r, y + Math.cos(u * Math.PI) * r, z];
};
const lid = leaf({ w: 9.4, l: 14, fold: -2.2, curve: 2.4, root: 0.45 });
const ruffled: Surf = (u, v, off = 0) => {
  const [x, y, z] = lid(u, v, off);
  return [x, y, z + Math.abs(u) ** 2 * 0.7 * Math.sin(v * 13)];
};
const LID = { at: [0, 11, 22] as Vec3, rot: aim([0, -0.3, -1], [0, 1, -0.3]) };

export default defineModule({
  name: "pitcher-cannon",
  title: "Pitcher cannon",
  concept: "A trumpet pitcher plant that learned to spit back: what falls into the jug below comes out of the mouth, much faster.",
  fits: ["hand", "ship-gun", "tank-gun"],
  size: "L",
  hold: "gun",
  muzzles: [[0, 3.4, 37]],
  effects: [
    { play: "nectar-spit", on: "shot" },
    { play: "snap-bite", on: "hit" },
  ],
  palette: {
    leaf: "@main",
    flesh: "@second",
    ivory: "@accent",
    bog: { color: "#2b1526" },
    ink: { color: "#150910", finish: "matte" },
    steel: { color: "#a9a4b4", finish: "metal" },
    dew: { color: "#7df3ff", finish: "glow" },
  },
  parts: [
    { name: "grip", shape: "box", color: "bog", size: [2.8, 8, 3.6], pos: [0, -0.5, 0] },
    { name: "stem", shape: "free", color: "leaf", mesh: free(horn(STEM)) },
    { name: "throat", shape: "free", color: "ivory", mesh: free(horn(THROAT, 14)) },
    {
      name: "collar",
      shape: "free",
      color: "leaf",
      mesh: free(
        horn(
          [
            [4, 10.6, 5.6],
            [4, 11.4, 6.7],
            [3.9, 14.6, 7.1],
            [3.9, 15.4, 6],
          ],
          8,
        ),
      ),
    },
    {
      name: "veins",
      shape: "free",
      color: "flesh",
      mesh: free(
        group(
          ...range(8, (i) => {
            const u = -0.875 + 0.25 * i;
            return cord(
              throat,
              range(5, (_, t): [number, number] => [u + (i % 2 ? 0.05 : -0.05) * Math.sin(t * 9), 0.25 + 0.72 * t]),
              0.55,
              0,
              4,
            );
          }),
        ),
      ),
    },
    { name: "lip", shape: "ring", color: "flesh", r: 9.6, thick: 3, axis: "z", pos: [0, 3, 28.8] },
    {
      name: "lid",
      shape: "free",
      color: "leaf",
      pos: LID.at,
      rot: LID.rot,
      mesh: free(plate(ruffled, { u: [-1, 1], nu: 7, nv: 14, off: [0.7, -0.7] })),
    },
    {
      name: "lidlining",
      shape: "free",
      color: "flesh",
      pos: LID.at,
      rot: LID.rot,
      mesh: free(plate(ruffled, { u: [-0.8, 0.8], v: [0.05, 0.88], nu: 5, nv: 10, off: [-0.5, -1.3] })),
    },
    { name: "gullet", shape: "cyl", color: "ink", r: 7, h: 1.6, axis: "z", sides: 14, pos: [0, 3.3, 23.4] },
    { name: "barrel", shape: "cyl", color: "steel", r: 3.4, h: 20, axis: "z", sides: 16, pos: [0, 3.4, 25] },
    { name: "muzzle", shape: "ring", color: "bog", r: 3.4, thick: 1.8, axis: "z", pos: [0, 3.4, 35] },
    { name: "bore", shape: "cyl", color: "dew", r: 2.3, h: 1, axis: "z", sides: 16, pos: [0, 3.4, 35.2] },
    // the jug below: the magazine
    {
      name: "jug",
      shape: "lathe",
      color: "flesh",
      sides: 16,
      profile: [
        [0, -11],
        [3.4, -10],
        [5.2, -6.6],
        [4.6, -2.6],
        [3.4, 0],
        [0, 1],
      ],
      pos: [0, -1, 11.5],
    },
    { name: "jugrim", shape: "ring", color: "ivory", r: 3.8, thick: 1.5, axis: "y", pos: [0, -1.4, 11.5] },
    { name: "jugdew", shape: "ball", color: "dew", size: [3.4, 5, 3], pos: [4.4, -7, 11.5], mirror: true },
    // a sundew's feeler is the sight
    {
      name: "feeler",
      shape: "tube",
      color: "flesh",
      r: [1.2, 0.9, 0.7],
      path: [
        [0, 7, 0],
        [0, 12.6, -2],
        [0, 15, 3],
      ],
    },
    { name: "feelerdew", shape: "free", color: "dew", pos: [0, 15, 4], mesh: free(new SphereGeometry(1.9, 12, 8)) },
  ],
});
