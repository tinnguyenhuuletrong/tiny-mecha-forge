import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "undertow",
  title: "Undertow",
  concept: "Two torpedo tubes in one harness, slung under the keel like the saddlebags of a mule.",
  fits: ["ship-gun"],
  size: "M",
  muzzles: [
    [-4, 6, 33],
    [4, 6, 33],
  ],
  effects: [{ play: "torpedo-run", on: "shot" }],
  palette: {
    case: "@main",
    trim: "@accent",
    tube: { color: "#59606b", finish: "metal" },
    dark: { color: "#1d2027", finish: "matte" },
    tip: { color: "#ffb347", finish: "glow" },
  },
  parts: [
    { name: "yoke", shape: "box", color: "dark", size: [7, 7, 20], pos: [0, 1.6, 0], chamfer: 1 },
    { name: "tube", shape: "cyl", color: "tube", axis: "z", r: 2.9, h: 38, pos: [4, 6, 13], sides: 18, mirror: true, bevel: 0.4 },
    { name: "jacket", shape: "cyl", color: "case", axis: "z", r: 3.7, h: 19, pos: [4, 6, 2.5], sides: 18, mirror: true, bevel: 1 },
    { name: "strap", shape: "ring", color: "trim", axis: "z", r: 3.6, thick: 0.7, pos: [4, 6, -2], mirror: true, copies: { n: 2, step: [0, 0, 9] } },
    { name: "lip", shape: "cyl", color: "trim", axis: "z", r: 3.5, h: 3, pos: [4, 6, 30.6], sides: 18, mirror: true, bevel: 0.5 },
    { name: "bore", shape: "cyl", color: "dark", axis: "z", r: 2.2, h: 1, pos: [4, 6, 32], sides: 16, mirror: true },
    { name: "nose", shape: "ball", color: "tip", size: [3, 3, 2.4], pos: [4, 6, 32.4], mirror: true },
    { name: "tail", shape: "cyl", color: "dark", axis: "z", r: 3, r2: 2, h: 4, pos: [4, 6, -9], sides: 18, mirror: true },
    { name: "spine", shape: "box", color: "case", size: [3.4, 3, 26], pos: [0, 8.6, 5], chamfer: 0.8 },
  ],
});
