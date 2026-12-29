import { defineModule, free } from "../src/forge.ts";
import { talon } from "../parts/heirloom.ts";
import type { Claw } from "../parts/heirloom.ts";

// Drawn from the side ([z, y]) and turned a quarter, so that y points to the mech's left: root = thruster, tip = up and out.
const pod: Claw = {
  line: [
    [-15, 0],
    [-8, -1],
    [0, -0.5],
    [8, 2],
    [14, 6.5],
    [16.5, 13],
  ],
  high: [14, 19, 19, 14.5, 9, 0.8],
  wide: [15, 20, 19, 14, 8, 0.8],
};
const POD = { pos: [14, 13, 0], rot: [0, 0, -90], mirror: true } as const;

export default defineModule({
  name: "wishbone",
  title: "Wishbone",
  concept: "The giant eagle's wishbone, the spring that drove its wing beat, now bent between two boosters that are claws pointing at the sky.",
  fits: ["back"],
  size: "L",
  palette: {
    scale: "@main",
    horn: "@second",
    cere: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    steel: { color: "#8b98a3", finish: "metal" },
    hot: { color: "#ffb03a", finish: "glow" },
  },
  parts: [
    { name: "foot", shape: "box", color: "ink", size: [13, 8, 20], chamfer: 1.6, pos: [0, 2, -11] },
    {
      name: "keel",
      shape: "loft",
      color: "scale",
      corner: 0.45,
      pos: [0, 9, 0],
      rot: [90, 0, 0],
      rings: [
        { y: -12, w: 10, d: 10 },
        { y: 2, w: 13, d: 15 },
        { y: 12, w: 5, d: 8 },
      ],
    },
    {
      name: "bone",
      shape: "tube",
      color: "horn",
      r: [2, 3.6, 3.4, 3.6, 4, 3.6, 3.4, 3.6, 2],
      path: [
        [-17, 13, 5],
        [-14, 20.2, 7],
        [-7, 20.4, 0],
        [-2.5, 19.6, -8],
        [0, 19, -12],
        [2.5, 19.6, -8],
        [7, 20.4, 0],
        [14, 20.2, 7],
        [17, 13, 5],
      ],
    },
    { name: "clasp", shape: "cyl", color: "cere", r: 6.4, h: 7, sides: 8, pos: [0, 19, -11.5] },
    { name: "core", shape: "cyl", color: "hot", r: 4, h: 2, sides: 20, pos: [0, 22.4, -11.5] },
    {
      name: "gill",
      shape: "box",
      color: "ink",
      size: [9, 3, 1.8],
      chamfer: 0.5,
      pos: [15, 21.4, -9],
      mirror: true,
      copies: { n: 3, step: [0, 0.2, 4] },
    },
    { name: "pod", shape: "free", color: "scale", ...POD, mesh: free(talon(pod, 0, 0.62, { n: 14 })) },
    { name: "horn", shape: "free", color: "horn", ...POD, mesh: free(talon(pod, 0.6, 0.86, { grow: -0.5 })) },
    { name: "tip", shape: "free", color: "ink", ...POD, mesh: free(talon(pod, 0.85, 1, { grow: -0.35 })) },
    { name: "cere", shape: "free", color: "cere", ...POD, mesh: free(talon(pod, 0.56, 0.64, { grow: 0.7, n: 4 })) },
    {
      name: "bell",
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 20,
      profile: [
        [0, 0],
        [5, 0],
        [6, -4],
        [8, -10.5],
        [7, -10.5],
        [4, -3],
        [0, -3],
      ],
      pos: [14, 13, -14.5],
      mirror: true,
    },
    { name: "burn", shape: "ring", color: "hot", r: 7.9, thick: 1.6, axis: "z", pos: [14, 13, -24.2], mirror: true },
    { name: "flame", shape: "cyl", color: "hot", r: 6.2, h: 1, axis: "z", sides: 18, pos: [14, 13, -22], mirror: true },
  ],
});
