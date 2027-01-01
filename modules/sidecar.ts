import { defineModule } from "../src/forge.ts";

export default defineModule({
  name: "sidecar",
  title: "Sidecar",
  concept: "The sidecar of a motorcycle, with a double gun where the passenger would sit.",
  fits: ["ship-side-gun"],
  size: "M",
  muzzles: [
    [-1.9, 6, 25],
    [1.9, 6, 25],
  ],
  effects: [{ play: "muzzle", on: "shot", size: 0.6 }],
  palette: { tub: "@main", trim: "@accent", steel: { color: "#8d949e", finish: "metal" }, dark: { color: "#1d2027", finish: "matte" } },
  parts: [
    { name: "pylon", shape: "box", color: "dark", size: [4, 5, 10], pos: [0, 0.6, -2], chamfer: 0.8 },
    {
      name: "tub",
      shape: "loft",
      color: "tub",
      rings: [
        { y: -10, w: 6, d: 5 },
        { y: -5, w: 9, d: 8 },
        { y: 3, w: 9, d: 8 },
        { y: 10, w: 5, d: 4.4 },
      ],
      corner: 0.8,
      rot: [90, 0, 0],
      pos: [0, 6, 0],
    },
    { name: "barrel", shape: "cyl", color: "steel", axis: "z", r: 1.4, h: 18, pos: [1.9, 6, 15.4], sides: 12, mirror: true },
    { name: "muzzle", shape: "cyl", color: "dark", axis: "z", r: 1.9, h: 3, pos: [1.9, 6, 23.2], sides: 12, mirror: true, bevel: 0.3 },
    { name: "stripe", shape: "box", color: "trim", size: [10, 1.6, 9], pos: [0, 6.4, -1], chamfer: 0.4 },
    { name: "tail", shape: "ball", color: "trim", size: [4, 4, 4], pos: [0, 6, -10] },
  ],
});
