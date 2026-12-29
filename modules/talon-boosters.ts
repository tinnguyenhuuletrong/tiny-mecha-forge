import { aim, defineModule, each, free, put } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { talon } from "../parts/talon.ts";

// +y is out of the back, +z is up. Everything is drawn for the left side and mirrored.
const X = 12.8,
  Y = 10.6;
const LEAN: Vec3 = [0, 9, 0]; // the engines splay out at the bottom

// A toe that starts at the outer side of the drum and closes over the back, claw towards the spine: drawn as [x, y].
const clasp = talon(
  [
    [19, 3],
    [23.2, 9],
    [21.4, 17],
    [14.5, 20.6],
    [8, 19.6],
    [4.6, 15.6],
  ],
  (t) => 7.4 * (t > 0.5 ? 1 - ((t - 0.5) / 0.5) ** 1.5 : 1) + 0.3,
  (t) => 4.8 * (t > 0.5 ? 1 - ((t - 0.5) / 0.5) ** 1.6 : 1) + 0.4,
);
const ROWS: { z: number; tilt: number }[] = [
  { z: 5, tilt: 8 },
  { z: -5, tilt: -4 },
];
const flat = (o: { z: number; tilt: number }, t0: number, t1: number, grow = 0) =>
  put(put(clasp(t0, t1, -1, 1, grow), [0, 0, 0], [0, 90, 0]), [0, 0, o.z], [0, o.tilt, 0]);

// The big claw on top of each drum, hooked outwards: drawn as [x, z].
const horn = talon(
  [
    [14.6, 5],
    [14.2, 10],
    [16.4, 13.8],
    [22, 14.6],
    [26.2, 11.4],
  ],
  (t) => 12.4 * (1 - t ** 1.5) + 0.4,
  (t) => 12.4 * (1 - t) ** 0.85 + 0.4,
);
const upright = aim([0, 0, 1], [1, 0, 0]);

export default defineModule({
  name: "talon-boosters",
  title: "Talon boosters",
  concept: "Two rocket drums carried off like prey: a falcon's feet clenched round them from the spine, claws in, engines still lit.",
  fits: ["back"],
  size: "L",
  palette: {
    shell: "@main",
    pale: "@second",
    toe: "@accent",
    ink: { color: "#1b2731", finish: "armor" },
    steel: { color: "#77848f", finish: "metal" },
    ember: { color: "#ff9a2e", finish: "glow" },
  },
  parts: [
    { name: "mount", shape: "box", color: "ink", size: [14, 9, 20], chamfer: 1.6, pos: [0, 3, -4] },
    { name: "spine", shape: "box", color: "shell", size: [8, 12, 24], chamfer: 2, taper: [0.6, 0.86], pos: [0, 10, -2] },
    { name: "keel", shape: "box", color: "toe", size: [3, 3, 9], chamfer: 1, pos: [0, 16, 2] },
    {
      name: "drum",
      shape: "lathe",
      color: "pale",
      axis: "z",
      sides: 12,
      profile: [
        [0, -13],
        [6.2, -13],
        [7.6, -10],
        [7.6, 6],
        [6.6, 9],
        [0, 9],
      ],
      pos: [X, Y, 0],
      rot: LEAN,
      mirror: true,
    },
    { name: "collar", shape: "cyl", color: "toe", r: 7.5, r2: 7.9, h: 3.4, axis: "z", sides: 12, pos: [X + 1.3, Y, 8.4], rot: LEAN, mirror: true },
    {
      name: "bell",
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 20,
      profile: [
        [0, -12],
        [5, -12],
        [5.4, -14],
        [8.6, -20.6],
        [7.6, -20.6],
        [4, -16],
        [0, -16],
      ],
      pos: [X, Y, 0],
      rot: LEAN,
      mirror: true,
    },
    {
      name: "burn",
      shape: "lathe",
      color: "ember",
      axis: "z",
      sides: 20,
      profile: [
        [0, -17],
        [6.4, -18],
        [6.6, -20.6],
        [4.6, -23.4],
        [0, -25.6],
      ],
      pos: [X, Y, 0],
      rot: LEAN,
      mirror: true,
    },
    { name: "clasp", shape: "free", color: "shell", mirror: true, mesh: free(each(ROWS, (o) => ({ geometry: flat(o, 0.3, 0.68) }))) },
    { name: "claw", shape: "free", color: "ink", mirror: true, mesh: free(each(ROWS, (o) => ({ geometry: flat(o, 0.67, 1, 0.18) }))) },
    {
      name: "knuckle",
      shape: "free",
      color: "toe",
      mirror: true,
      mesh: free([...each(ROWS, (o) => ({ geometry: flat(o, 0.02, 0.19, 0.4) })), ...each(ROWS, (o) => ({ geometry: flat(o, 0.18, 0.33, 0.75) }))]),
    },
    {
      name: "horn",
      shape: "free",
      color: "shell",
      mirror: true,
      mesh: free([
        { geometry: put(horn(0.16, 0.68), [0, Y, 0], upright) },
        { geometry: put(horn(0.67, 1, -1, 1, 0.18), [0, Y, 0], upright), color: "ink" },
      ]),
    },
  ],
});
