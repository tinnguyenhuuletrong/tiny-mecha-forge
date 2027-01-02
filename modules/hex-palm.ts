import { defineModule, polygon } from "../src/forge.ts";

// Room for size M on "hand" (palm): x -8 to 8, y -10 to 15, z -10 to 11.
// +z is the way the palm looks, +y is where the fingers point, the origin is the wrist.
export default defineModule({
  name: "hex-palm",
  title: "Hex palm",
  concept:
    "An iron gauntlet with an open hand: a gold hexagon sits in the palm, and the crystal in it burns a green ray through whoever stands before the throne.",
  fits: ["hand"],
  size: "M",
  hold: "palm",
  muzzles: [[0, 4, 7]],
  effects: [
    { play: "hex-ray", on: "shot" },
    { play: "hex-gather", on: ["palm-both"], at: [0, 4, 7] },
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
    { name: "glove", shape: "box", color: "obsidian", size: [8.6, 8.4, 9], chamfer: 1.4, pos: [0, 4, 0] },
    {
      name: "back",
      note: "the plate on the back of the hand: a pointed hexagon, like all his armour",
      shape: "plate",
      color: "iron",
      outline: [
        [-4.6, -2],
        [0, -4.4],
        [4.6, -2],
        [5.2, 5],
        [0, 9.4],
        [-5.2, 5],
      ],
      depth: 2.4,
      bevel: 0.5,
      pos: [0, 2.4, -5],
      inset: { color: "cloak", margin: 1.7, lift: 0.4, face: "back" },
    },
    // Four fingers, a little apart, each with a sharp iron nail.
    { name: "finger", shape: "box", color: "iron", size: [2, 5, 2.8], chamfer: 0.5, pos: [1.3, 9.6, -0.6], rot: [0, 0, -3], mirror: true },
    { name: "fingerout", shape: "box", color: "iron", size: [2, 4.4, 2.8], chamfer: 0.5, pos: [3.9, 9, -0.6], rot: [0, 0, -10], mirror: true },
    { name: "nail", shape: "cyl", color: "gold", r: 1.2, r2: 0.3, h: 3, sides: 6, pos: [1.5, 13, -0.6], rot: [0, 0, -3], mirror: true },
    { name: "nailout", shape: "cyl", color: "gold", r: 1.2, r2: 0.3, h: 3, sides: 6, pos: [4.5, 12.2, -0.6], rot: [0, 0, -10], mirror: true },
    // The seal in the palm.
    { name: "seal", shape: "plate", color: "gold", outline: polygon(6, 4.9), depth: 2, bevel: 0.5, pos: [0, 4, 4.6] },
    { name: "well", shape: "cyl", color: "obsidian", r: 3.5, h: 1.6, axis: "z", sides: 6, pos: [0, 4, 5.3] },
    { name: "crystal", shape: "cyl", color: "magic", r: 2.9, r2: 1.5, h: 2, axis: "z", sides: 6, pos: [0, 4, 6] },
  ],
});
