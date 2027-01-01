import { defineModule } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";

// +y points out to the side, +z ahead, and -x is up. The engine lies along the hull, the wing is behind it.
const ENGINE = 9;
/** The wing is swept back: x of the outline is ahead, y is out. */
const swept: Vec2[] = [
  [6, 16],
  [-18, 44],
  [-26, 46],
  [-23, 16],
];
const panel: Vec2[] = [
  [-5, 21],
  [-19, 38],
  [-22.6, 38],
  [-20, 21],
];

export default defineModule({
  name: "star-wing",
  title: "Star wing",
  concept: "The side of a starfighter: a long engine with a nose like a pencil, and a wing swept back from it.",
  fits: ["ship-wing"],
  size: "L",
  effects: [{ play: "jet", on: ["to-ship", "ship", "ship-boost", "ship-roll", "ship-fire", "from-ship"], at: [0, ENGINE, -31], toward: [0, 0, -1] }],
  palette: {
    hull: "@main",
    stripe: "@accent",
    dark: { color: "#20242e", finish: "matte" },
    steel: { color: "#77808c", finish: "metal" },
    fire: { color: "#8fd8ff", finish: "glow" },
  },
  parts: [
    { name: "root", shape: "box", color: "dark", size: [7, 6, 24], chamfer: 1.4, pos: [0, 1, -4] },
    {
      name: "engine",
      shape: "loft",
      color: "hull",
      corner: 0.28,
      pos: [0, ENGINE, 0],
      rot: [90, 0, 0],
      rings: [
        { y: -23, w: 15, d: 15 },
        { y: -8, w: 18, d: 18 },
        { y: 8, w: 16, d: 16.6 },
        { y: 22, w: 9.6, d: 10, x: 1.6 },
        { y: 31.6, w: 2, d: 2, x: 3.4 },
      ],
    },
    { name: "nozzle", shape: "cyl", color: "steel", axis: "z", r: 5, r2: 7, h: 9, sides: 8, pos: [0, ENGINE, -26.4], bevel: 0.5 },
    { name: "fire", shape: "cyl", color: "fire", axis: "z", r: 3.4, h: 1.4, sides: 8, pos: [0, ENGINE, -30.9] },
    { name: "line", shape: "box", color: "stripe", size: [2, 3.6, 18], chamfer: 0.5, pos: [-8.6, ENGINE, -6] },
    { name: "wing", shape: "plate", color: "hull", outline: swept, depth: 4, bevel: 0.8, rot: [0, -90, 0], pos: [3, 0, 0] },
    { name: "panel", shape: "plate", color: "stripe", outline: panel, depth: 5, bevel: 0.4, rot: [0, -90, 0], pos: [3, 0, 0] },
  ],
});
