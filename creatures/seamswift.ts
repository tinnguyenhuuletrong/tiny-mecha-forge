import { defineCreature } from "../src/body.ts";
import { BIRD } from "../bodies/bird.ts";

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
        { y: -13, w: 4, d: 4, z: -2 },
        { y: -8, w: 11, d: 10, z: -1 },
        { y: 0, w: 16, d: 14 },
        { y: 7, w: 14, d: 12, z: -1 },
        { y: 12, w: 8, d: 8, z: -3 },
      ],
    },
    { name: "bib", bone: "body", shape: "ball", size: [11, 6, 16], pos: [0, -4.6, 1.5], color: "chalk" },
    { name: "screw", bone: "body", shape: "cyl", r: 4, h: 2.4, sides: 12, bevel: 0.6, pos: [0, 7, 1], color: "brass" },
    { name: "screwslot", bone: "body", shape: "box", size: [6.4, 0.8, 1.1], pos: [0, 8.1, 1], rot: [0, 30, 0], color: "navy" },
    { name: "wingroot", bone: "body", shape: "ball", size: [7, 6, 9], pos: [6.5, 4.6, 2], mirror: true, color: "navy" },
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
    { name: "tailcoat", bone: "tail", shape: "ball", size: [7, 6, 9], pos: [0, 0, 1], color: "navy" },
    { name: "shank", bone: "tail", shape: "tube", path: [[1, 0, -1], [3, 0.6, -6], [4.2, 1.6, -10]], r: [1.7, 1.4, 1.2], mirror: true, color: "steel" }, // prettier-ignore
    {
      name: "handle",
      bone: "tail",
      shape: "ring",
      axis: "y",
      r: 4.8,
      thick: 1.6,
      pos: [5.6, 2, -14.6],
      rot: [-16, 0, 22],
      mirror: true,
      color: "lacquer",
    },
    // Wings lie flat: the outline's x runs out to the tip, its y back to the trailing edge.
    { name: "cover", bone: "wingA.L", shape: "plate", outline: [[-2, -3.4], [16.5, -2.8], [16.5, 15.4], [12.5, 19.6], [9.5, 16.2], [5.5, 20.3], [2.5, 16.8], [-2, 17.5]], depth: 1.6, bevel: 0.4, pos: [0, 0.4, 0], rot: [-90, 0, 0], color: "navy" }, // prettier-ignore
    { name: "spar", bone: "wingA.L", shape: "tube", path: [[-1, 0.6, 3], [16, 0.6, 2.6]], r: 1.6, straight: true, color: "steel" }, // prettier-ignore
    { name: "stripe", bone: "wingA.L", shape: "box", size: [16, 0.6, 2], pos: [7.5, 1.3, -3], color: "chalk" },
    { name: "flight", bone: "wingB.L", shape: "plate", outline: [[-1, -2.8], [15.5, -1.8], [15.5, 12.6], [12, 17.4], [8.6, 14], [5, 18.2], [2, 14.8], [-1, 16.2]], depth: 1.4, bevel: 0.4, pos: [0, 0.3, 0], rot: [-90, 0, 0], color: "navy" }, // prettier-ignore
    { name: "spar2", bone: "wingB.L", shape: "tube", path: [[-0.5, 0.5, 2.5], [15, 0.5, 1.6]], r: 1.3, straight: true, color: "steel" }, // prettier-ignore
    { name: "stripe2", bone: "wingB.L", shape: "box", size: [14.5, 0.6, 1.8], pos: [7.4, 1.1, -2.6], color: "chalk" },
    { name: "primary", bone: "wingC.L", shape: "plate", outline: [[-1, -1.8], [11, -0.6], [22, 5.6], [11.5, 7], [17, 11.8], [7, 11.2], [10, 16.8], [-1, 14]], depth: 1.2, bevel: 0.35, pos: [0, 0.2, 0], rot: [-90, 0, 0], color: "steel" }, // prettier-ignore
    { name: "wristcap", bone: "wingC.L", shape: "ball", size: [4.6, 3.4, 4.6], pos: [0, 0.4, -1], color: "brass" },
    // Small red feet.
    { name: "thigh", bone: "leg.L", shape: "ball", size: [5.4, 7, 6], pos: [0, 0.4, 0], color: "navy" },
    { name: "sock", bone: "foot.L", shape: "cyl", r: 1.9, r2: 1.5, h: 3, sides: 8, pos: [0, 1.6, 0], color: "lacquer" },
    { name: "claw", bone: "foot.L", shape: "cyl", axis: "z", r: 0.4, r2: 1.1, h: 5.4, sides: 6, pos: [0, -1, 2.6], rot: [-18, 0, 0], copies: { n: 3, orbit: [0, 32, 0], orbitAt: [0, 0, 0] }, color: "lacquer" }, // prettier-ignore
  ],
});
