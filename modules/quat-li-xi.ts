import { defineModule, free, group, put, sheet } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";
import { petals } from "../parts/tet.ts";

// Room for size L on "ship-wing" (wings, sails, fins): x -12 to 12, y -2 to 50, z -32 to 32.
// +y points out of the socket, +z is forward, the origin is the plug.
const PIN: Vec3 = [0, 3, 0];
const FIRST = 34; // degrees ahead of straight out
const STEP = -16;
const way = (deg: number): Vec3 => [0, Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
/** A point on the ray at `deg`, `r` from the pin, `x` above the paper. */
const on = (deg: number, r: number, x = 0): Vec3 => [x, PIN[1] + way(deg)[1] * r, way(deg)[2] * r];
const fan = (n: number) => ({ n, orbit: [STEP * 2, 0, 0] as Vec3, orbitAt: PIN });
const card = (w: number, h: number, c = 0.9): Vec2[] => [
  [-w / 2, -h / 2 + c],
  [-w / 2 + c, -h / 2],
  [w / 2 - c, -h / 2],
  [w / 2, -h / 2 + c],
  [w / 2, h / 2 - c],
  [w / 2 - c, h / 2],
  [-w / 2 + c, h / 2],
  [-w / 2, h / 2 - c],
];
const flap: Vec2[] = [
  [-4.6, 2.2],
  [4.6, 2.2],
  [4.6, 0.6],
  [0, -3.6],
  [-4.6, 0.6],
];
const REDS = [FIRST, FIRST + STEP * 2, FIRST + STEP * 4] as const;

export default defineModule({
  name: "quat-li-xi",
  title: "Quạt lì xì",
  concept:
    "The fan that every family folds from lucky-money envelopes and hangs on the wall for Tết. Here it is a wing: red and yellow envelopes for feathers, bamboo for bones, and a new banknote looking out of each.",
  fits: ["ship-wing"],
  size: "L",
  effects: [{ play: "li-xi", on: ["ship-boost"], at: [0, 34, 0], toward: [0, 0, -1] }],
  palette: {
    red: { color: "#d01a0c", finish: "gloss" },
    yellow: { color: "#f7c800", finish: "armor" },
    gold: "@accent",
    paper: "@second",
    bamboo: { color: "#8fa63a", finish: "armor" },
    note: { color: "#7fbf9a", finish: "matte" },
  },
  parts: [
    { name: "stem", shape: "box", color: "gold", size: [5, 5, 8], chamfer: 1.2, pos: [0, 0.6, 0] },
    { name: "pin", shape: "cyl", color: "gold", r: 4.4, h: 5.6, axis: "x", sides: 20, bevel: 0.8, pos: PIN },
    {
      name: "folds",
      shape: "free",
      color: "paper",
      note: "folded paper: up and down twelve times",
      mesh: free(
        sheet((u, v) => on(FIRST + 7 + (STEP * 5 - 14) * u, 4 + 18 * v, (Math.round(u * 24) % 2 ? 1 : -1) * (0.3 + 1.1 * v)), 24, 1),
        { thick: 0.9 },
      ),
    },
    {
      name: "rib",
      shape: "cyl",
      color: "bamboo",
      r: 1.5,
      r2: 1.2,
      h: 22,
      sides: 8,
      pos: on(FIRST, 13),
      rot: [FIRST, 0, 0],
      copies: { n: 6, orbit: [STEP, 0, 0], orbitAt: PIN },
    },
    // yellow envelopes lie between the red ones, thinner, so both sides of the wing look the same
    {
      name: "yellow",
      shape: "plate",
      color: "yellow",
      outline: card(11, 17),
      depth: 1.6,
      bevel: 0.2,
      pos: on(FIRST + STEP, 31),
      rot: [FIRST + STEP, 90, 0],
      copies: fan(3),
    },
    {
      name: "red",
      shape: "plate",
      color: "red",
      outline: card(11, 17),
      depth: 3,
      bevel: 0.3,
      pos: on(FIRST, 30),
      rot: [FIRST, 90, 0],
      copies: fan(3),
    },
    {
      name: "flap",
      shape: "plate",
      color: "gold",
      outline: flap,
      depth: 0.8,
      bevel: 0.15,
      pos: on(FIRST, 36, 1.7),
      rot: [FIRST, 90, 0],
      mirror: true,
      copies: fan(3),
    },
    {
      name: "yellowflap",
      shape: "plate",
      color: "red",
      outline: flap,
      depth: 0.8,
      bevel: 0.15,
      pos: on(FIRST + STEP, 37, 0.9),
      rot: [FIRST + STEP, 90, 0],
      mirror: true,
      copies: fan(3),
    },
    {
      name: "seal",
      shape: "free",
      color: "yellow",
      mirror: true,
      mesh: free(group(...REDS.map((a) => put(petals(3.4, 0.1), on(a, 27.4, 1.9), [a, 90, 0])))),
    },
    {
      name: "banknote",
      shape: "plate",
      color: "note",
      outline: card(7.6, 9, 0.3),
      depth: 0.8,
      bevel: 0.1,
      pos: on(FIRST, 37.4),
      rot: [FIRST, 90, 0],
      copies: { n: 6, orbit: [STEP, 0, 0], orbitAt: PIN },
    },
    { name: "pinhead", shape: "ball", color: "red", size: [7.6, 5, 5], pos: PIN },
  ],
});
