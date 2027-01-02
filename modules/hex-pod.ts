import { defineModule, polygon } from "../src/forge.ts";

// Room for size M on "ship-side-gun": x -6 to 6, y -2 to 12, z -12 to 26.
// +y points down out of the hull, +z ahead, origin = plug.
export default defineModule({
  name: "hex-pod",
  title: "Hex pod",
  concept: "An under-wing hexagonal rune cannon wrapped in emerald cowl armor with twin glowing barrels.",
  fits: ["ship-side-gun"],
  size: "M",
  muzzles: [[0, 6.2, 25]],
  effects: [{ play: "hex-bolt", on: "shot" }],
  palette: {
    cloak: "@main",
    iron: "@second",
    gold: "@accent",
    obsidian: { color: "#151a1f", finish: "matte" },
    magic: { color: "#3eff86", finish: "glow" },
  },
  parts: [
    { name: "pylon", shape: "box", color: "obsidian", size: [5, 5, 12], chamfer: 0.8, pos: [0, 1.5, -1] },
    {
      name: "cowl",
      shape: "loft",
      color: "cloak",
      corner: 0.35,
      pos: [0, 6.2, 0],
      rot: [90, 0, 0],
      rings: [
        { y: -10, w: 7.5, d: 6.5 },
        { y: -3, w: 10.6, d: 9 },
        { y: 7, w: 10.4, d: 8.6 },
        { y: 12, w: 7.4, d: 6.6 },
      ],
    },
    { name: "collar", shape: "plate", color: "gold", outline: polygon(6, 5.2), depth: 2.2, bevel: 0.4, pos: [0, 6.2, 10.5] },
    { name: "vent", shape: "box", color: "magic", size: [11, 2.2, 10], chamfer: 0.4, pos: [0, 6.2, 1] },
    { name: "barrel", shape: "cyl", color: "iron", axis: "z", r: 2.4, r2: 2.1, h: 14, sides: 6, pos: [0, 6.2, 16.5] },
    { name: "tip", shape: "cyl", color: "gold", axis: "z", r: 2.8, r2: 2.2, h: 3, sides: 6, pos: [0, 6.2, 23] },
    { name: "bore", shape: "cyl", color: "magic", axis: "z", r: 1.6, h: 1.2, sides: 6, pos: [0, 6.2, 24.4] },
  ],
});
