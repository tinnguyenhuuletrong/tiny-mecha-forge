import { defineModule, free, skin } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

// Drawn as the left wing: +y runs out to the tip, +z is the front edge, -x is UP.
const CHORD = 21;
const FRONT = 8.5;
const REAR = FRONT - CHORD;
/** The wing cut across: [share of the way from the front edge to the rear one, how far down]. Flat below, round above. */
const AIRFOIL: Vec2[] = [
  [0, 0.6],
  [0.06, -1.4],
  [0.25, -2.7],
  [0.55, -2.2],
  [1, -0.5],
  [1, 0.6],
  [0.55, 1.3],
  [0.15, 1.6],
];
const rise = (y: number) => -0.05 * y;
const section = (y: number, fat = 1, chord = CHORD): Vec3[] =>
  AIRFOIL.map(([t, x]) => [rise(y) + x * fat, y, FRONT - CHORD * 0.45 + (0.45 - t) * chord]);
const span = (from: number, to: number, fat = 1, chord = CHORD) => free(skin([section(from, fat, chord), section(to, fat, chord)]));

export default defineModule({
  name: "duster-wing",
  title: "Duster wing",
  concept:
    "Half the wing of a crop duster: one straight plank with a bright band, and a pipe with nozzles behind it. What it sprays now is not water.",
  fits: ["ship-wing"],
  size: "L",
  effects: [{ play: "crop-mist", on: ["ship-boost"], at: [5, 25, -14.6], toward: [0, 0, -1] }],
  palette: {
    skin: "@second",
    tip: "@main",
    hot: "@accent",
    band: { color: "#2f7be0", finish: "gloss" },
    iron: { color: "#2b2f36", finish: "metal" },
    steel: { color: "#9aa3ab", finish: "metal" },
    rust: { color: "#a8502a", finish: "matte" },
  },
  parts: [
    { name: "root", shape: "free", color: "tip", mesh: span(-2, 5, 1.3, CHORD + 1), note: "a collar where the wing leaves the body" },
    { name: "plank", shape: "free", color: "skin", mesh: span(5, 42) },
    { name: "band", shape: "free", color: "band", mesh: span(27, 35, 1.18, CHORD + 0.6) },
    {
      name: "tip",
      shape: "free",
      color: "tip",
      mesh: free(skin([section(42), section(46.5, 0.9, 19), section(49, 0.6, 14), section(49.8, 0.3, 8)])),
    },
    {
      name: "edge",
      shape: "tube",
      color: "steel",
      r: 0.9,
      straight: true,
      path: [
        [rise(5) + 0.2, 5, FRONT - 0.2],
        [rise(42) + 0.2, 42, FRONT - 0.2],
      ],
      note: "bare metal: stones took the paint",
    },
    {
      name: "gap",
      shape: "tube",
      color: "iron",
      r: 0.45,
      straight: true,
      path: [
        [rise(8) - 1.5, 8, REAR + 5],
        [rise(26) - 1.5, 26, REAR + 5],
      ],
      note: "the flap starts here",
    },
    // the spray bar
    {
      name: "bar",
      shape: "tube",
      color: "iron",
      r: 1,
      straight: true,
      path: [
        [rise(4) + 3, 4, REAR - 1],
        [rise(46) + 3, 46, REAR - 1],
      ],
    },
    {
      name: "hanger",
      shape: "box",
      color: "iron",
      size: [3, 1.2, 4.4],
      pos: [rise(9) + 1.6, 9, REAR + 0.8],
      chamfer: 0.3,
      copies: { n: 3, step: [-0.8, 16, 0] },
    },
    {
      name: "nozzle",
      shape: "cyl",
      color: "rust",
      axis: "x",
      r: 1,
      r2: 1.7,
      h: 2.8,
      sides: 8,
      pos: [rise(8) + 4.4, 8, REAR - 1],
      copies: { n: 5, step: [-0.45, 9, 0] },
    },
    { name: "pump", shape: "ball", color: "rust", size: [4.4, 4.4, 9], pos: [2.4, 13, FRONT - 6] },
    { name: "pump-foot", shape: "box", color: "iron", size: [2, 1.6, 4], pos: [0.6, 13, FRONT - 6.4] },
    { name: "lamp", shape: "ball", color: "hot", size: [2.6, 4.4, 2.6], pos: [rise(22) + 0.2, 22, FRONT - 0.2] },
    { name: "tip-lamp", shape: "ball", color: "hot", size: [2, 2, 3.4], pos: [rise(49), 48.6, FRONT - 9] },
  ],
});
