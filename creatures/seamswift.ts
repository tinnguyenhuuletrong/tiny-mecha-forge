import { defineCreature } from "../src/body.ts";
import { TorusGeometry } from "three";
import { BIRD } from "../bodies/bird.ts";
import { free, put } from "../src/forge.ts";

// On top the wing has feathers. Below it lies a straight steel blade, ground thin to the back edge. In the shears that side looks up.
const COVER: [number, number][] = [[-2, -3.4], [16.5, -3], [16.5, 12.6], [13, 15.8], [10, 13], [6.4, 16.6], [3, 13.8], [-2, 16.4]]; // prettier-ignore
const FLIGHT: [number, number][] = [[-1, -3], [15.5, -2.2], [15.5, 10.8], [12, 13.4], [9, 11], [5.4, 14.6], [2.4, 11.8], [-1, 13.4]]; // prettier-ignore
const PRIMARY: [number, number][] = [[-1, -2], [10, -1.2], [26, 3.2], [17, 4.8], [18.6, 6.2], [11, 6.6], [12.6, 9.2], [4.5, 9.4], [5.6, 12], [-1, 11]]; // prettier-ignore
const BLADE_A: [number, number][] = [
  [-2, -3.4],
  [16.5, -3],
  [16.5, 10.6],
  [-2, 11.6],
];
const BLADE_B: [number, number][] = [
  [-1, -3],
  [15.5, -2.2],
  [15.5, 8.4],
  [-1, 10.4],
];
const BLADE_C: [number, number][] = [
  [-1, -2],
  [10, -1.2],
  [26, 3.2],
  [15.5, 4.4],
  [-1, 8.2],
];
/** One bow of the shears: a long oval ring that lies flat. */
const bow = (w: number, l: number, thick: number) => free(put(new TorusGeometry(1, thick / w, 10, 28), [0, 0, 0], [90, 0, 0], [w, l, w]));

export default defineCreature(BIRD, {
  name: "seamswift",
  title: "Seamswift",
  concept:
    "A tailor's shears that flew off the cutting table. A swift for fine work: its beak is the two blades, its forked tail the two handle rings, the screw of the shears sits on its back, and it wears a thimble. The long taper of a blade repeats in beak, wings and tail.",
  palette: {
    navy: { color: "#1f3157", finish: "gloss" },
    steel: { color: "#aeb9c4", finish: "metal" },
    lacquer: { color: "#c8342c", finish: "gloss" },
    brass: { color: "#c9a03f", finish: "metal" },
    chalk: "#ece4cf",
    spark: { color: "#ffd65a", finish: "glow" },
  },
  parts: [
    // A plump drop of a body, lying forward: loft y runs ahead, loft z is down.
    {
      name: "body",
      bone: "body",
      shape: "loft",
      rot: [90, 0, 0],
      corner: 0.32,
      color: "navy",
      rings: [
        { y: -14, w: 6, d: 6, z: 1.6 },
        { y: -8.5, w: 14, d: 12.4, z: 1 },
        { y: -1, w: 19.6, d: 16.6 },
        { y: 6.5, w: 17.4, d: 13.2, z: 1.5 },
        { y: 11.5, w: 12.4, d: 8.8, z: 2 },
        { y: 14.5, w: 6.4, d: 4.4, z: 1.8 },
      ],
    },
    { name: "bib", bone: "body", shape: "ball", size: [11.6, 9.2, 23], pos: [0, -4.4, 5], color: "chalk" },
    { name: "screw", bone: "body", shape: "cyl", r: 5.4, h: 4.6, sides: 16, bevel: 0.8, pos: [0, 8.1, 0], color: "brass" },
    { name: "screwslot", bone: "body", shape: "box", size: [9, 0.8, 1.6], pos: [0, 10.3, 0], rot: [0, 30, 0], color: "navy" },
    { name: "wingroot", bone: "wingA.L", shape: "ball", size: [8, 6.4, 7.4], pos: [-0.4, -0.4, 0], color: "navy" },
    // Neck and head, with the thimble.
    { name: "ruff", bone: "neck", shape: "ball", size: [9, 8.5, 10], pos: [0, 0.5, 1], color: "navy" },
    { name: "head", bone: "head", shape: "ball", size: [15.5, 14, 15], pos: [0, 2, 1], color: "navy" },
    { name: "cheek", bone: "head", shape: "ball", size: [16.2, 6, 10], pos: [0, -1.2, 2.6], color: "chalk" },
    { name: "eye", bone: "head", shape: "cyl", axis: "x", r: 2.7, h: 1.2, sides: 12, pos: [6.9, 2.8, 3.8], mirror: true, color: "spark" },
    { name: "eyerim", bone: "head", shape: "ring", axis: "x", r: 3.1, thick: 0.7, pos: [6.8, 2.8, 3.8], mirror: true, color: "brass" },
    {
      name: "thimble",
      bone: "head",
      shape: "cyl",
      r: 4.4,
      r2: 3.6,
      h: 5.4,
      sides: 12,
      bevel: 0.8,
      pos: [0, 10.4, -0.4],
      rot: [-12, 0, 0],
      color: "brass",
    },
    { name: "thimblerim", bone: "head", shape: "ring", r: 4.6, thick: 0.8, pos: [0, 8.2, 0.1], rot: [-12, 0, 0], color: "brass" },
    // The two blades. The upper one stays with the head; the lower one is the jaw.
    { name: "bladeroot", bone: "head", shape: "box", size: [4.4, 4.8, 6], chamfer: 1, pos: [0, -0.4, 7], color: "steel" },
    { name: "upperblade", bone: "head", shape: "plate", outline: [[0, 2.4], [15, 1.2], [21, -0.6], [0, -0.8]], depth: 1.5, bevel: 0.4, pos: [0.75, -0.4, 7.5], rot: [0, -90, 0], color: "steel" }, // prettier-ignore
    { name: "pivot", bone: "beak", shape: "cyl", axis: "x", r: 1.7, h: 4.2, sides: 10, pos: [0, 0.6, 0.4], color: "brass" },
    { name: "lowerblade", bone: "beak", shape: "plate", outline: [[-1, 1], [19, 0.6], [14, -1.2], [-1, -2.4]], depth: 1.5, bevel: 0.4, pos: [-0.75, 0, 0.5], rot: [0, -90, 0], color: "steel" }, // prettier-ignore
    // The tail: two shanks, two handle rings.
    { name: "tailcoat", bone: "tail", shape: "ball", size: [7, 5.4, 9], pos: [0, 0.4, -2.6], color: "navy" },
    { name: "shank", bone: "tail", shape: "tube", path: [[1.4, 0, 2], [3.4, 0, -4], [6.6, 0, -7.4]], r: [2.2, 2, 1.6], mirror: true, color: "steel" }, // prettier-ignore
    {
      name: "handle",
      bone: "tail",
      shape: "free",
      mesh: bow(6.6, 10, 1.8),
      pos: [8, 0, -16.5],
      rot: [0, -8, 0],
      mirror: true,
      color: "lacquer",
    },
    // Wings lie flat: the outline's x runs out to the tip, its y back to the trailing edge.
    { name: "cover", bone: "wingA.L", shape: "plate", outline: COVER, depth: 1.6, bevel: 0.4, pos: [0, 0.4, 0], rot: [-90, 0, 0], color: "navy" }, // prettier-ignore
    { name: "underblade", bone: "wingA.L", shape: "plate", outline: BLADE_A, depth: 2.2, bevel: 0.9, pos: [0, -1.4, 0], rot: [-82, 0, 0], color: "steel" }, // prettier-ignore
    { name: "spar", bone: "wingA.L", shape: "tube", path: [[-1, 0.6, 3], [16, 0.6, 2.6]], r: 1.6, straight: true, color: "steel" }, // prettier-ignore
    { name: "stripe", bone: "wingA.L", shape: "box", size: [16, 0.6, 2], pos: [7.5, 1.3, -3], color: "chalk" },
    { name: "flight", bone: "wingB.L", shape: "plate", outline: FLIGHT, depth: 1.4, bevel: 0.4, pos: [0, 0.3, 0], rot: [-90, 0, 0], color: "navy" }, // prettier-ignore
    { name: "underblade2", bone: "wingB.L", shape: "plate", outline: BLADE_B, depth: 2.2, bevel: 0.9, pos: [0, -1.4, 0], rot: [-82, 0, 0], color: "steel" }, // prettier-ignore
    { name: "spar2", bone: "wingB.L", shape: "tube", path: [[-0.5, 0.5, 2.5], [15, 0.5, 1.6]], r: 1.3, straight: true, color: "steel" }, // prettier-ignore
    { name: "stripe2", bone: "wingB.L", shape: "box", size: [14.5, 0.6, 1.8], pos: [7.4, 1.1, -2.6], color: "chalk" },
    { name: "primary", bone: "wingC.L", shape: "plate", outline: PRIMARY, depth: 1.2, bevel: 0.35, pos: [0, 0.2, 0], rot: [-90, 0, 0], color: "steel" }, // prettier-ignore
    { name: "underblade3", bone: "wingC.L", shape: "plate", outline: BLADE_C, depth: 2.2, bevel: 0.9, pos: [0, -1.4, 0], rot: [-82, 0, 0], color: "steel" }, // prettier-ignore
    { name: "wristcap", bone: "wingC.L", shape: "ball", size: [4.6, 3.4, 4.6], pos: [0, 0.4, -1], color: "brass" },
    // Small red feet.
    { name: "thigh", bone: "leg.L", shape: "ball", size: [5.4, 7, 6], pos: [0, 0.4, 0], color: "navy" },
    { name: "sock", bone: "foot.L", shape: "cyl", r: 1.9, r2: 1.5, h: 3, sides: 8, pos: [0, 1.6, 0], color: "lacquer" },
    { name: "claw", bone: "foot.L", shape: "cyl", axis: "z", r: 0.4, r2: 1.1, h: 5.4, sides: 6, pos: [0, -1, 2.6], rot: [-18, 0, 0], copies: { n: 3, orbit: [0, 32, 0], orbitAt: [0, 0, 0] }, color: "lacquer" }, // prettier-ignore
  ],
  effects: [
    // From both rings of the tail.
    { play: "running-stitch", on: ["fly"], bone: "tail", at: [8, 0, -26], toward: [0, 0, -1], mirror: true },
    // At the tips of the two blades. The big shears shut with the same snip, far out where the wings cross.
    { play: "clean-snip", on: ["snip@hit"], bone: "beak", at: [0, 0, 18] },
    { play: "clean-snip", on: ["to-shears@land", "shears-hop@land"], at: [0, 9, 46], toward: [0, 0, 1], size: 1.15 },
    { play: "spool-wind", on: ["to-shears"], at: [0, 58, 0], toward: [0, -1, 0] },
    { play: "spool-wind", on: ["from-shears"], at: [0, 10, 0], toward: [0, 1, 0] },
    { play: "shears-wink", on: ["shears"], at: [1, 9, 38], toward: [0, 1, 0] },
    { play: "burst-seam", on: "break" },
  ],
  forms: {
    shears: {
      what: "A pair of tailor's shears, closed, left lying on the cutting table.",
      mould: [
        // The closed blades, flat on the table.
        { shape: "plate", outline: [[-10, -8], [10, -8], [9, 8], [7, 23], [0, 49], [-7, 23], [-9, 8]], depth: 8, bevel: 0.6, pos: [0, 4, 0], rot: [90, 0, 0] }, // prettier-ignore
        // The painted stock behind them, with the screw on it.
        { shape: "loft", corner: 0.32, rot: [90, 0, 0], pos: [0, 8, -12], rings: [{ y: -15, w: 8, d: 7, z: 4 }, { y: -8, w: 15, d: 13, z: 1.5 }, { y: -1, w: 19, d: 16 }, { y: 13, w: 11, d: 7, z: 4 }] }, // prettier-ignore
        { shape: "cyl", r: 5.6, h: 6, pos: [0, 16.4, -12] },
        // Two bows for the fingers, bent up from the table: a tailor needs room for his hand.
        { shape: "free", mesh: bow(6.6, 10, 1.8), pos: [8, 8.7, -38.1], rot: [12, -8, 0], mirror: true },
      ],
      joints: {
        // Head and feet go into the body; the thimble ends inside the screw.
        "foot.L": { at: [3, 7, -14], turn: [60, 0, 0], when: 0 },
        "leg.L": { at: [3.4, 8, -16], when: 0 },
        neck: { at: [0, 8, -13.5], turn: [20, 0, 0], when: 0.1 },
        head: { at: [0, 5.6, -13], turn: [5, 0, 0], when: 0.1 },
        beak: { at: [0, 4.4, -6], when: 0.1 },
        body: { at: [0, 9, -12], when: 0.2 },
        tail: { at: [0, 5.2, -22], turn: [12, 0, 0], when: 0.2 },
        // The wings lie ahead, belly side up, the left blade on the right one.
        "wingA.L": { at: [6.6, 5.6, -8], turn: [180, 92, 0], via: [0, 7, 0], when: 0.24 },
        "wingB.L": { at: [6.1, 5.6, 8], turn: [180, 93, 0], when: 0.2 },
        "wingC.L": { at: [5.3, 5.6, 23], turn: [180, 96, 0], when: 0.16 },
        "wingA.R": { at: [-6.6, 2.4, -8], turn: [180, -92, 0], via: [0, -6, 0], when: 0.14 },
        "wingB.R": { at: [-6.1, 2.4, 8], turn: [180, -93, 0], when: 0.1 },
        "wingC.R": { at: [-5.3, 2.4, 23], turn: [180, -96, 0], when: 0.06 },
      },
      peek: { "wingA.L": [0, 7, 0] },
    },
  },
});
