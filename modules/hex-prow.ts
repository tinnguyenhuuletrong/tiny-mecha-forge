import { defineModule, polygon } from "../src/forge.ts";

// Room for size L on "ship-gun": x -13 to 13, y -2 to 20, z -18 to 56.
// +y points down out of the hull, +z ahead, origin = plug.
export default defineModule({
  name: "hex-prow",
  title: "Hex prow",
  concept: "The dreadnought's prow arcane cannon: two gothic gold-rimmed iron mandibles clamp an exposed emerald doom-core.",
  fits: ["ship-gun"],
  size: "L",
  muzzles: [[0, 6.2, 52]],
  effects: [
    { play: "hex-lance", on: "shot" },
    { play: "hex-hit", on: "hit" },
  ],
  palette: {
    cloak: "@main",
    iron: "@second",
    gold: "@accent",
    obsidian: { color: "#151a1f", finish: "matte" },
    magic: { color: "#3eff86", finish: "glow" },
  },
  parts: [
    // Hull mounting spine tucked high against the ship's prow underside
    { name: "mount", shape: "box", color: "obsidian", size: [12, 8, 28], chamfer: 1.4, pos: [0, 1.8, -2.5] },
    {
      name: "keel",
      shape: "loft",
      color: "iron",
      corner: 0.35,
      pos: [0, 6.2, 0],
      rot: [90, 0, 0],
      rings: [
        { y: -15, w: 12, d: 9.5 },
        { y: -4, w: 18, d: 12 },
        { y: 18, w: 16, d: 11 },
        { y: 36, w: 11, d: 8.5 },
        { y: 42, w: 8, d: 6.5 },
      ],
    },
    { name: "hood", shape: "box", color: "cloak", size: [17, 5, 34], taper: [0.65, 0.85], chamfer: 1.2, pos: [0, 2.6, 9] },

    // Side glowing hex conduits
    { name: "conduit", shape: "box", color: "magic", size: [18.2, 3, 26], chamfer: 0.6, pos: [0, 6.2, 11] },
    { name: "rib", shape: "box", color: "gold", size: [19.4, 4.2, 2.6], chamfer: 0.6, pos: [0, 6.2, 0], copies: { n: 4, step: [0, 0, 8.5] } },

    // Twin protruding gothic mandibles framing the core
    {
      name: "mandible",
      shape: "plate",
      color: "iron",
      outline: [
        [-4, -3],
        [18, -2.5],
        [25, 0.5],
        [16, 4],
        [-4, 4],
      ],
      depth: 4,
      bevel: 0.8,
      pos: [6.8, 6.2, 29],
      rot: [0, -90, 0],
      mirror: true,
    },
    {
      name: "mandibletrim",
      shape: "box",
      color: "gold",
      size: [2.2, 2.2, 18],
      chamfer: 0.5,
      pos: [7.8, 9.8, 36],
      mirror: true,
    },

    // Emitter ring and pulsing emerald hex crystal lance tip
    { name: "ring", shape: "plate", color: "gold", outline: polygon(6, 6.2), depth: 2.8, bevel: 0.5, pos: [0, 6.2, 41.5] },
    { name: "throat", shape: "cyl", color: "obsidian", r: 4, r2: 2.8, h: 6, axis: "z", sides: 6, pos: [0, 6.2, 43] },
    { name: "core", shape: "cyl", color: "magic", r: 3.2, r2: 0.8, h: 8, axis: "z", sides: 6, pos: [0, 6.2, 47.5] },
  ],
});
