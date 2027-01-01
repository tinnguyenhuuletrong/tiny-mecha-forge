import { defineModule, symmetric } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";

// Room for size L on "arm" (shields, bucklers, wrist weapons): x -17 to 17, y -26 to 26, z -5 to 14.
// Right half of a cello's belly, top to bottom: upper bout, corner, waist, corner, lower bout.
const half: Vec2[] = [
  [0, 13],
  [4, 13.4],
  [8.6, 12],
  [11.6, 8.8],
  [12.2, 5],
  [11, 1.8],
  [12.4, 0],
  [9, -2.4],
  [8, -5.4],
  [9.2, -9],
  [13.6, -10.6],
  [13.4, -12.4],
  [15.6, -15.4],
  [15.6, -19],
  [12.4, -22.4],
  [7, -24],
  [0, -24.4],
];
const cello = symmetric(half);
// The same shape drawn in by a constant-looking margin, about its own middle.
const shrink = (kx: number, ky: number): Vec2[] => cello.map(([x, y]) => [x * kx, (y + 5.5) * ky - 5.5]);
const hook: Vec2[] = [
  [0.3, 3.5],
  [0.6, 5],
  [1.5, 5.4],
  [2.2, 4.4],
  [3.3, 4.6],
  [3.2, 6.2],
  [1.7, 7.4],
  [-0.5, 6.9],
  [-1.7, 4.8],
  [-1.5, 2],
];
const fhole: Vec2[] = [...hook, ...hook.map(([x, y]): Vec2 => [-x, -y])].map(([x, y]) => [x * 0.66, y * 0.66]);

export default defineModule({
  name: "soundboard",
  title: "Soundboard shield",
  concept: "The front of a cello, neck and all, worn on the arm: it takes a blow and hums.",
  fits: ["arm"],
  size: "L",
  hp: 110,
  effects: [{ play: "soundboard-hum", on: ["guard"], at: [0, -6, 9] }],
  palette: {
    belly: "@main",
    ebony: "@second",
    brass: { color: "#d9a441", finish: "metal" },
    ivory: "#f1e6cf",
  },
  parts: [
    { name: "strap", shape: "box", color: "ebony", size: [6, 8, 5], pos: [0, 0, -0.5] },
    { name: "ribs", shape: "plate", color: "ebony", outline: cello, depth: 4, bend: 56, pos: [0, 0, 1.6] },
    { name: "purfling", shape: "plate", color: "brass", outline: shrink(0.93, 0.95), depth: 2.4, bend: 52, pos: [0, 0, 3.4] },
    { name: "belly", shape: "plate", color: "belly", outline: shrink(0.86, 0.905), depth: 3, bevel: 1, bend: 48, pos: [0, 0, 4] },
    { name: "fhole", shape: "plate", color: "ebony", outline: fhole, depth: 1.6, bevel: 0.2, pos: [7.8, -14, 4.5], rot: [0, 14, 8], mirror: true },
    { name: "backplate", shape: "plate", color: "belly", outline: shrink(0.88, 0.92), depth: 2, bend: 49, pos: [0, 0, -0.2] },
    { name: "backseam", shape: "box", color: "brass", size: [1, 32, 1.4], chamfer: 0.3, pos: [0, -5.6, -1] },
    { name: "neckblock", shape: "box", color: "belly", size: [5.6, 12, 4], taper: [0.8, 1], pos: [0, 15, 2.6] },
    { name: "fingerboard", shape: "box", color: "ebony", size: [5.4, 23, 2.6], taper: [0.72, 1], chamfer: 0.7, pos: [0, 9, 6.6] },
    {
      name: "bridge",
      shape: "plate",
      color: "ivory",
      outline: symmetric([
        [0, 2.4],
        [3, 1.8],
        [3.4, 0],
        [5, -2.2],
        [2.4, -2.2],
        [1.4, -0.8],
        [0, -0.8],
      ]),
      depth: 3.4,
      bevel: 0.3,
      pos: [0, -7, 7],
    },
    {
      name: "tailpiece",
      shape: "plate",
      color: "ebony",
      outline: symmetric([
        [0, 5.4],
        [3.4, 5],
        [2.2, -5],
        [0, -5.4],
      ]),
      depth: 2.4,
      pos: [0, -16.4, 6.4],
    },
    {
      name: "string",
      shape: "box",
      color: "brass",
      size: [0.5, 31, 0.5],
      chamfer: 0.1,
      pos: [0.65, 3.4, 8.3],
      copies: { n: 2, step: [1.2, 0, 0] },
      mirror: true,
    },
    { name: "endpin", shape: "cyl", color: "brass", r: 0.9, r2: 1.6, h: 3, sides: 12, pos: [0, -24.4, 2] },
    // Scroll: stepped discs, wider towards the eye, as on the real thing.
    { name: "volute", shape: "cyl", color: "belly", r: 3.6, h: 5, axis: "x", sides: 20, pos: [0, 22.2, 3.4] },
    { name: "volutestep", shape: "cyl", color: "belly", r: 2.4, h: 7, axis: "x", sides: 18, pos: [0, 22.2, 3.4] },
    { name: "voluteeye", shape: "cyl", color: "brass", r: 1.1, h: 8.4, axis: "x", sides: 14, pos: [0, 22.2, 3.4] },
    { name: "peg", shape: "cyl", color: "brass", r: 1, r2: 1.6, h: 5, axis: "x", sides: 12, pos: [4, 16.6, 2.4], mirror: true },
  ],
});
