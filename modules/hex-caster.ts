import { defineModule, polygon } from "../src/forge.ts";

// Room for size M on "hand" (gun): x -9 to 9, y -15 to 20, z -18 to 38.
// +z muzzle, +y up, origin = grip.
export default defineModule({
  name: "hex-caster",
  title: "Hex caster",
  concept: "An armored sorcerer's scepter-cannon: three curved iron claws cradle a burning emerald hex-crystal that throws bolts of doom magic.",
  fits: ["hand"],
  size: "M",
  hold: "gun",
  muzzles: [[0, 6, 33.5]],
  effects: [
    { play: "hex-bolt", on: "shot" },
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
    // Grip and curved knuckle guard
    { name: "grip", shape: "box", color: "obsidian", size: [3, 8.5, 4], chamfer: 0.6, pos: [0, -1, 0], rot: [10, 0, 0] },
    { name: "pommel", shape: "cyl", color: "gold", r: 2.3, r2: 1.5, h: 3.4, axis: "y", sides: 6, pos: [0, -6.2, -0.8] },
    { name: "pommelgem", shape: "ball", color: "magic", size: [2.4, 2.4, 2.4], pos: [0, -8, -0.8] },
    { name: "guard", shape: "box", color: "iron", size: [5.4, 2.2, 8.8], chamfer: 0.6, pos: [0, 2.8, 1] },

    // Main faceted hexagonal scepter receiver
    {
      name: "body",
      shape: "loft",
      color: "iron",
      corner: 0.35,
      pos: [0, 6, 0],
      rot: [90, 0, 0],
      rings: [
        { y: -8.5, w: 6, d: 6 },
        { y: -4.5, w: 9, d: 8.6 },
        { y: 8, w: 9.6, d: 9 },
        { y: 17, w: 8.2, d: 8.2 },
        { y: 22, w: 6.8, d: 6.8 },
      ],
    },
    { name: "mantle", shape: "box", color: "cloak", size: [10.4, 4.4, 15], taper: [0.85, 0.9], chamfer: 0.9, pos: [0, 9.6, 1.5] },
    { name: "stockcap", shape: "plate", color: "gold", outline: polygon(6, 3.8), depth: 2.4, bevel: 0.4, pos: [0, 6, -8.5] },
    { name: "tailrune", shape: "ball", color: "magic", size: [3.6, 3.6, 2], pos: [0, 6, -9.6] },

    // Glowing arcane chamber along receiver sides
    { name: "ventbox", shape: "box", color: "magic", size: [9.8, 2.4, 11], chamfer: 0.4, pos: [0, 6, 2] },
    { name: "cagebar", shape: "box", color: "gold", size: [10.6, 1, 2], chamfer: 0.3, pos: [0, 6, -1.5], copies: { n: 3, step: [0, 0, 3.8] } },
    { name: "collar", shape: "ring", color: "gold", r: 4.5, thick: 1.1, axis: "z", pos: [0, 6, 14] },
    { name: "frontcollar", shape: "cyl", color: "gold", r: 4.8, r2: 4.2, h: 3.2, axis: "z", sides: 6, pos: [0, 6, 21.5] },

    // Three curved gothic iron claws framing the burning hex crystal
    {
      name: "claw",
      shape: "plate",
      color: "iron",
      outline: [
        [0, -1.6],
        [6.5, -2.1],
        [12, -0.4],
        [13.4, 1.8],
        [8, 1.3],
        [0, 1.4],
      ],
      depth: 1.6,
      bevel: 0.3,
      pos: [0, 9.8, 21.5],
      rot: [0, -90, 0],
      copies: { n: 3, orbit: [0, 0, 120], orbitAt: [0, 6, 21.5] },
    },
    {
      name: "clawgold",
      shape: "box",
      color: "gold",
      size: [1.8, 2, 4.5],
      chamfer: 0.4,
      pos: [0, 9.6, 23.5],
      copies: { n: 3, orbit: [0, 0, 120], orbitAt: [0, 6, 21.5] },
    },

    // Emitter throat and suspended hex crystal orb (seated into emitter throat so it is solidly held)
    { name: "throat", shape: "cyl", color: "obsidian", r: 3.2, r2: 2.2, h: 5.5, axis: "z", sides: 6, pos: [0, 6, 24] },
    { name: "crystal", shape: "cyl", color: "magic", r: 2.8, r2: 0.6, h: 7.4, axis: "z", sides: 6, pos: [0, 6, 29.2] },
    { name: "crystalback", shape: "cyl", color: "magic", r: 1.4, r2: 2.8, h: 3, axis: "z", sides: 6, pos: [0, 6, 24.8] },
  ],
});
