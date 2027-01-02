import { defineModule, polygon } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";

// Room for size L on "ship-wing": x -12 to 12, y -2 to 50, z -32 to 32.
// +y points out to the side, +z ahead, -x is up.
const wingOutline: Vec2[] = [
  [18, 0],
  [2, 34],
  [-12, 47],
  [-24, 42],
  [-20, 14],
  [-24, 0],
];
const edgeOutline: Vec2[] = [
  [-12, 47],
  [-24, 42],
  [-22, 31],
  [-16, 36],
];

export default defineModule({
  name: "hex-wing",
  title: "Hex wing",
  concept: "A sorcerer dreadnought's delta wing: an iron rune nacelle with a swept emerald blade and glowing trailing edge.",
  fits: ["ship-wing"],
  size: "L",
  effects: [{ play: "hex-jet", on: ["ship", "ship-boost"], at: [0, 11, -30], toward: [0, 0, -1] }],
  palette: {
    cloak: "@main",
    iron: "@second",
    gold: "@accent",
    obsidian: { color: "#151a1f", finish: "matte" },
    magic: { color: "#3eff86", finish: "glow" },
  },
  parts: [
    // Heavy mounting root & nacelle along the inner wing
    { name: "root", shape: "box", color: "obsidian", size: [8, 7, 28], chamfer: 1.4, pos: [0, 2, -2] },
    {
      name: "nacelle",
      shape: "loft",
      color: "iron",
      corner: 0.35,
      pos: [0, 11, 0],
      rot: [90, 0, 0],
      rings: [
        { y: -23, w: 13, d: 13 },
        { y: -6, w: 17, d: 16 },
        { y: 12, w: 15, d: 14 },
        { y: 26, w: 8, d: 8, x: 1 },
        { y: 31, w: 2.4, d: 2.4, x: 2 },
      ],
    },
    { name: "nacelleband", shape: "plate", color: "gold", outline: polygon(6, 8.6), depth: 3.2, bevel: 0.5, pos: [0, 11, 6] },
    { name: "nacelleglow", shape: "box", color: "magic", size: [17.4, 3.2, 22], chamfer: 0.5, pos: [0, 11, -3] },
    { name: "nozzle", shape: "cyl", color: "obsidian", axis: "z", r: 4.8, r2: 6.4, h: 8, sides: 6, pos: [0, 11, -26] },
    { name: "jetcore", shape: "cyl", color: "magic", axis: "z", r: 3.6, h: 1.6, sides: 6, pos: [0, 11, -29.8] },

    // Swept emerald cloak-wing blade with gold leading spar and glowing trailing edge
    { name: "blade", shape: "plate", color: "cloak", outline: wingOutline, depth: 3.6, bevel: 0.8, rot: [0, -90, 0], pos: [2, 0, 0] },
    { name: "leading", shape: "box", color: "gold", size: [5, 34, 4], chamfer: 0.8, pos: [2, 22, 6], rot: [-27, 0, 0] },
    { name: "sigil", shape: "plate", color: "magic", outline: edgeOutline, depth: 4.8, bevel: 0.5, rot: [0, -90, 0], pos: [2, 0, 0] },
    { name: "fin", shape: "box", color: "iron", size: [7, 2.4, 18], taper: [0.5, 0.7], chamfer: 0.5, pos: [-9, 11, -8] },
  ],
});
