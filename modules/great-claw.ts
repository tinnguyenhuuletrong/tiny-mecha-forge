import { defineModule, free } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";
import { talon } from "../parts/heirloom.ts";
import type { Claw } from "../parts/heirloom.ts";

// It hangs from the knuckle: the broad root is on top, the tip comes back under the hands.
const claw: Claw = {
  line: [
    [44, 10],
    [50.3, 2],
    [47.5, -6],
    [36.5, -11],
    [26, -14.2],
    [16, -17.2],
  ],
  high: [13, 18, 17.5, 12, 7, 0.6],
  wide: [8, 7, 5.6, 4.4, 3, 0.4],
};
const crest: Vec2[] = [
  [55, 8],
  [50, 17.4],
  [40, 17.8],
  [31, 15],
  [41, 10],
];

export default defineModule({
  name: "great-claw",
  title: "Great claw",
  concept: "The hind claw of an extinct giant eagle on its own leg bone: it does not cut the field, it takes the whole field away.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  second: { at: [0, 0, 14.5] },
  palette: {
    scale: "@main",
    horn: "@second",
    cere: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    hot: { color: "#ffb03a", finish: "glow" },
  },
  parts: [
    {
      name: "shaft",
      shape: "tube",
      color: "ink",
      r: [1.6, 1.6, 1.6, 1.8, 2.4],
      path: [
        [0, 0, -20],
        [0, 0, 0],
        [0, 0, 20],
        [0, 1.5, 28],
        [0, 8, 40],
      ],
    },
    { name: "claw", shape: "free", color: "horn", mesh: free(talon(claw, 0.05, 0.84, { low: -0.5, n: 26 })) },
    { name: "tip", shape: "free", color: "ink", mesh: free(talon(claw, 0.83, 1, { grow: 0.15 })) },
    { name: "edge", shape: "free", color: "hot", mesh: free(talon(claw, 0.2, 0.84, { high: -0.45, n: 22, grow: 0.12 })) },
    { name: "scale-1", shape: "free", color: "scale", mesh: free(talon(claw, 0, 0.22, { grow: 0.9 })) },
    { name: "scale-2", shape: "free", color: "scale", mesh: free(talon(claw, 0.2, 0.42, { grow: 0.6, low: 0.1 })) },
    { name: "scale-3", shape: "free", color: "scale", mesh: free(talon(claw, 0.4, 0.62, { grow: 0.35, low: 0.4 })) },
    { name: "cere", shape: "cyl", color: "cere", r: 3.6, r2: 5, h: 5, axis: "z", sides: 8, pos: [0, 7, 37.5], rot: [-22, 0, 0] },
    {
      name: "crest",
      shape: "plate",
      color: "horn",
      outline: crest,
      depth: 3,
      bevel: 0.7,
      rot: [0, -90, 0],
      inset: { color: "cere", margin: 1.7, face: "both" },
    },
    { name: "wrap", shape: "cyl", color: "cere", r: 2.3, h: 1.6, axis: "z", sides: 10, pos: [0, 0, 5], copies: { n: 2, step: [0, 0, 17] } },
    {
      name: "butt",
      shape: "loft",
      color: "horn",
      corner: 0.4,
      pos: [0, 0, -15],
      rot: [-90, 0, 0],
      rings: [
        { y: 0, w: 5, d: 5 },
        { y: 3, w: 4.4, d: 5 },
        { y: 8.6, w: 0.8, d: 1, z: -2.5 },
      ],
    },
  ],
});
