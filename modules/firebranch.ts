import { defineModule, free, put } from "../src/forge.ts";
import { axe } from "../parts/axe.ts";

const AXIS = 5; // height of the barrel over the grip
const blade = axe({ length: 25, neck: 10, flare: 27, thick: 5.4, thin: 0.8, bulge: 5, curve: 2.2 });
const DOWN = (g: ReturnType<typeof put>) => put(put(g, [0, 0, 0], [0, 90, 0]), [0, 3, 14.6], [180, 0, 0]); // edge to the ground, along the barrel

export default defineModule({
  name: "firebranch",
  title: "Firebranch",
  concept:
    "The nozzle of a fire hose, grown to cannon size, with its own bottle of pressure on top and an axe under the barrel for doors that will not open.",
  fits: ["hand"],
  size: "L",
  hold: "gun",
  muzzles: [[0, AXIS, 32.8]],
  palette: {
    shell: "@main",
    coat: "@second",
    signal: "@accent",
    dark: { color: "#22252d", finish: "matte" },
    steel: { color: "#c3ccd6", finish: "metal" },
    water: { color: "#58d8ff", finish: "glow" },
    dial: "#f2efe4",
  },
  parts: [
    { name: "grip", shape: "box", color: "dark", size: [2.8, 8, 3.6], pos: [0, -0.8, 0] },
    {
      name: "pump",
      shape: "loft",
      color: "coat",
      corner: 0.28,
      pos: [0, AXIS + 0.6, -6],
      rot: [90, 0, 0],
      rings: [
        { y: 0, w: 7, d: 6 },
        { y: 4, w: 12, d: 10 },
        { y: 15, w: 15, d: 13 },
        { y: 19, w: 13, d: 12 },
      ],
    },
    // the bottle: a fire extinguisher lying on the receiver
    {
      name: "bottle",
      shape: "lathe",
      color: "signal",
      axis: "z",
      sides: 20,
      profile: [
        [0, -22],
        [3.4, -21.4],
        [5.6, -19],
        [6.2, -16],
        [6.2, 0],
        [5, 3.4],
        [2.4, 5.4],
        [0, 5.4],
      ],
      pos: [0, 11.7, 0],
    },
    { name: "bottleband", shape: "ring", color: "steel", r: 6, thick: 1.4, axis: "z", pos: [0, 11.7, -14], copies: { n: 2, step: [0, 0, 11.5] } },
    { name: "valve", shape: "box", color: "steel", size: [3.4, 4, 5], chamfer: 0.8, pos: [0, 11.7, 6.4] },
    {
      name: "feed",
      shape: "tube",
      color: "dark",
      r: 1.5,
      ribs: 9,
      path: [
        [0, 12.4, 7],
        [0, 13, 12],
        [0, 10.4, 15.4],
        [0, 6, 15.6],
      ],
    },
    // barrel
    {
      name: "jacket",
      tuck: true,
      shape: "lathe",
      color: "shell",
      axis: "z",
      sides: 20,
      profile: [
        [0, 9],
        [8.4, 9],
        [8.4, 17],
        [7, 18.4],
        [0, 20],
      ],
      pos: [0, AXIS, 0],
    },
    {
      name: "nozzle",
      tuck: true,
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 24,
      profile: [
        [0, 16],
        [7, 16],
        [7, 19],
        [6, 20],
        [5, 24.6],
        [6, 27.4],
        [9, 30.6],
        [9, 32.8],
        [7.4, 32.8],
        [5.4, 29],
        [0, 29],
      ],
      pos: [0, AXIS, 0],
    },
    { name: "collar", tuck: true, shape: "ring", color: "signal", r: 6.6, thick: 2.2, axis: "z", pos: [0, AXIS, 20] },
    { name: "water", tuck: true, shape: "ball", color: "water", size: [10, 10, 3.6], pos: [0, AXIS, 29.4] },
    // the axe under the barrel
    { name: "axehead", tuck: true, shape: "free", color: "signal", mesh: free(DOWN(blade.body(0.8))) },
    { name: "axeedge", tuck: true, shape: "free", color: "steel", mesh: free(DOWN(blade.edge(0.76))) },
    // pressure gauge, on the outside
    { name: "gauge", shape: "cyl", color: "steel", r: 4, h: 3, axis: "x", sides: 20, pos: [7.6, AXIS + 1, 4], mirror: true },
    { name: "dialface", shape: "cyl", color: "dial", r: 3.1, h: 1, axis: "x", sides: 20, pos: [8.9, AXIS + 1, 4], mirror: true },
    { name: "needle", shape: "box", color: "signal", size: [1, 3.4, 0.9], chamfer: 0.2, pos: [9.3, AXIS + 1.8, 4.6], rot: [35, 0, 0], mirror: true },
  ],
});
