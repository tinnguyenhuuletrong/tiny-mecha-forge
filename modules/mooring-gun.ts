import { ExtrudeGeometry, Shape, Vector2 } from "three";
import { defineModule, free, range, skin, warp } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

const AXIS = 6.4; // height of the barrel over the grip

// Forcola: the carved walnut crutch a gondola's oar turns in. Drawn from the side (z, y), then thinned towards both ends.
const outline = new Shape();
outline.moveTo(-13, 4.5);
outline.splineThru(
  [
    [-12, 7.6],
    [-8.6, 7.4],
    [-5.4, 5],
    [-3, 8.4],
    [2, 9],
    [9, 7],
    [14, 6],
    [17, 3.4],
    [13, 1.6],
    [9, 1.4],
    [7, -2.6],
    [4.4, -1.6],
    [2.6, 1.6],
    [-1.6, 1.2],
    [-4.6, -0.6],
    [-8, -1],
    [-10, -5.6],
    [-12.8, -4.8],
    [-13, 4.5],
  ].map(([x, y]) => new Vector2(x, y)),
);
const forcola = warp(
  new ExtrudeGeometry(outline, { depth: 3.4, bevelThickness: 1.2, bevelSize: 0.8, bevelSegments: 2, curveSegments: 3 })
    .translate(0, 0, -1.7)
    .rotateY(-Math.PI / 2),
  ([x, y, z]) => [x * (1.1 - 0.35 * Math.abs(z / 24) - (y < 0 && z > -6 ? 0.25 : 0)), y, z],
);

// The stripe that winds round every mooring pole.
const stripe = skin(
  range(43, (_, t): Vec3[] => {
    const a = t * Math.PI * 2 * 3.5,
      z = 14.4 + t * 16.4,
      c = Math.cos(a),
      s = Math.sin(a);
    return [
      [c * 1.4, s * 1.4, z - 1.2],
      [c * 2.75, s * 2.75, z - 1.2],
      [c * 2.75, s * 2.75, z + 1.2],
      [c * 1.4, s * 1.4, z + 1.2],
    ];
  }),
);

export default defineModule({
  name: "mooring-gun",
  title: "Mooring gun",
  concept: "A striped mooring pole resting in a carved oar crutch, with a harbour lamp for a sight. It tells you where to stop.",
  fits: ["hand", "ship-gun", "tank-gun"],
  size: "M",
  hp: 70,
  hold: "gun",
  second: { at: [0, -1.4, 17], along: "y" },
  muzzles: [[0, AXIS, 38]],
  effects: [{ play: "harbour-light", on: "shot" }],
  palette: {
    lacquer: "@main",
    stripe: "@second",
    gilt: "@accent",
    pole: "#efe4cd",
    walnut: { color: "#7d4526", finish: "gloss" },
    dark: { color: "#24222b", finish: "matte" },
    steel: { color: "#c9d0d8", finish: "metal" },
    lamp: { color: "#ff9ec0", finish: "glow" },
  },
  parts: [
    { name: "grip", shape: "box", color: "dark", size: [2.8, 8, 3.6], pos: [0, -0.8, 0] },
    { name: "forcola", shape: "free", color: "walnut", mesh: free(forcola) },
    { name: "buttplate", shape: "box", color: "gilt", size: [4.4, 13.5, 1.6], chamfer: 0.6, pos: [0, 0.6, -13] },
    {
      name: "breech",
      shape: "loft",
      color: "lacquer",
      corner: 0.3,
      pos: [0, AXIS + 0.8, -8],
      rot: [90, 0, 0],
      rings: [
        { y: 0, w: 4, d: 5 },
        { y: 3, w: 7, d: 7.4 },
        { y: 16, w: 7.6, d: 8 },
        { y: 23, w: 6.2, d: 6.4 },
      ],
    },
    { name: "breechband", shape: "ring", color: "gilt", r: 3.5, thick: 1.5, axis: "z", pos: [0, AXIS + 0.6, 14.6] },
    { name: "pole", shape: "cyl", color: "pole", r: 2.4, h: 20, axis: "z", sides: 20, pos: [0, AXIS, 23] },
    { name: "polestripe", shape: "free", color: "stripe", pos: [0, AXIS, 0], mesh: free(stripe) },
    {
      name: "crown",
      shape: "lathe",
      color: "gilt",
      axis: "z",
      sides: 20,
      profile: [
        [2, 0],
        [3.6, 0.6],
        [3.6, 1.8],
        [2.7, 2.6],
        [4.3, 5],
        [4, 6.6],
        [2.8, 8],
        [1.9, 8],
        [1.9, 5],
        [0, 5],
      ],
      pos: [0, AXIS, 30],
    },
    { name: "bore", shape: "cyl", color: "dark", r: 1.8, h: 1, axis: "z", sides: 16, pos: [0, AXIS, 35.2] },
    { name: "foregrip", shape: "box", color: "dark", size: [2.8, 9, 3.4], pos: [0, -0.6, 17] },
    // the comb from a gondola's prow, as a bayonet
    {
      name: "comb",
      shape: "plate",
      color: "steel",
      outline: [
        [0, 0],
        [0, -3],
        ...range(4, (i): [number, number][] => [
          [1.4 + i * 2.6, -2.4],
          [1.6 + i * 2.6, -4.8],
          [2.8 + i * 2.6, -4.8],
          [3 + i * 2.6, -2.4],
        ]).flat(),
        [12, -3],
        [12.6, -5.6],
        [15, -6.6],
        [17.4, -5.2],
        [18, -2.6],
        [15.6, 0],
      ],
      depth: 1.8,
      bevel: 0.3,
      pos: [0, AXIS - 2, 19],
      rot: [0, -90, 0],
    },
    // lamp sight
    { name: "lampfoot", shape: "box", color: "gilt", size: [2.4, 4, 9], chamfer: 0.6, pos: [0, 11.6, 3] },
    { name: "lampglass", shape: "cyl", color: "lamp", r: 2.9, h: 7, axis: "z", sides: 8, pos: [0, 14, 3.4] },
    {
      name: "lampbar",
      shape: "box",
      color: "gilt",
      size: [0.9, 0.9, 8],
      chamfer: 0.2,
      pos: [0, 16.9, 3.4],
      copies: { n: 8, orbit: [0, 0, 45], orbitAt: [0, 14, 3.4] },
    },
    {
      name: "lampcap",
      shape: "lathe",
      color: "gilt",
      axis: "z",
      sides: 8,
      profile: [
        [0, -7],
        [1.2, -6.2],
        [0.8, -4.6],
        [3.2, -2],
        [3.4, 0],
        [0, 0],
      ],
      pos: [0, 14, 0],
    },
    { name: "lamphood", shape: "ring", color: "gilt", r: 3.1, thick: 1.4, axis: "z", pos: [0, 14, 7.4] },
  ],
});
