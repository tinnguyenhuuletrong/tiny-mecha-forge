import { defineModule, polygon } from "../src/forge.ts";

// Room for size L on "ship-engine": x -16 to 16, y -2 to 28, z -14 to 14.
// +y points back out of the hull, +z is up, origin = plug.
export default defineModule({
  name: "hex-drive",
  title: "Hex drive",
  concept: "A gothic twin-chamber warp drive: two hexagonal iron bells glowing emerald, crowned by swept stabilizer fins.",
  fits: ["ship-engine"],
  size: "L",
  effects: [
    { play: "hex-jet", on: "always", at: [-7.2, 23, -1], toward: [0, 1, 0] },
    { play: "hex-jet", on: "always", at: [7.2, 23, -1], toward: [0, 1, 0] },
  ],
  palette: {
    cloak: "@main",
    iron: "@second",
    gold: "@accent",
    obsidian: { color: "#151a1f", finish: "matte" },
    magic: { color: "#3eff86", finish: "glow" },
  },
  parts: [
    // Core manifold
    { name: "root", shape: "box", color: "obsidian", size: [20, 10, 10], chamfer: 1.4, pos: [0, 3, -1] },
    { name: "hood", shape: "box", color: "cloak", size: [24, 16, 11], taper: [0.85, 0.9], chamfer: 1.8, pos: [0, 8, -0.5] },
    { name: "spine", shape: "plate", color: "gold", outline: polygon(6, 5.2), depth: 18, bevel: 0.5, pos: [0, 8, 2.6], rot: [90, 0, 0] },

    // Twin hexagonal thruster bells
    { name: "bell", shape: "cyl", color: "iron", axis: "y", r: 5.8, r2: 7, h: 11, sides: 6, pos: [7.2, 16.5, -1], bevel: 0.6, mirror: true },
    { name: "rim", shape: "ring", color: "gold", axis: "y", r: 6.4, thick: 1.1, pos: [7.2, 21.6, -1], mirror: true },
    { name: "throat", shape: "cyl", color: "obsidian", axis: "y", r: 5.2, h: 3, sides: 6, pos: [7.2, 21.2, -1], mirror: true },
    { name: "glow", shape: "cyl", color: "magic", axis: "y", r: 4.2, h: 1.4, sides: 6, pos: [7.2, 22.4, -1], mirror: true },

    // Swept dorsal stabilizer fins
    {
      name: "fin",
      shape: "plate",
      color: "iron",
      outline: [
        [-4, -2],
        [8, -2],
        [10.5, 5.5],
        [5.5, 6.2],
        [-2, 2.5],
      ],
      depth: 2.2,
      bevel: 0.4,
      pos: [11, 10, 0.4],
      rot: [0, -90, -18],
      mirror: true,
    },
    { name: "fintrim", shape: "box", color: "magic", size: [1.6, 8, 2], chamfer: 0.4, pos: [12, 13.8, 3.8], rot: [-34, 0, -18], mirror: true },
  ],
});
