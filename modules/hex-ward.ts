import { defineModule, polygon } from "../src/forge.ts";

// Room for size L on "arm": x -17 to 17, y -26 to 26, z -5 to 14.
// +z shield face, +y up, origin = strap.
export default defineModule({
  name: "hex-ward",
  title: "Hex ward",
  concept: "A gothic hexagonal arcane shield: dark iron claws and gold sigils frame a burning sheet of emerald doom magic.",
  fits: ["arm"],
  size: "L",
  hp: 150,
  palette: {
    cloak: "@main",
    iron: "@second",
    gold: "@accent",
    obsidian: { color: "#151a1f", finish: "matte" },
    magic: { color: "#3eff86", finish: "glow" },
  },
  parts: [
    // Arm strap and dark armored mounting spine on back (always finished for rear camera!)
    { name: "strap", shape: "box", color: "obsidian", size: [7.5, 11, 5.5], chamfer: 1, pos: [0, 0, -0.5] },
    { name: "backplate", shape: "plate", color: "iron", outline: polygon(6, 15.5, 1, 0), depth: 2.6, bevel: 0.6, pos: [0, 0, 2.2] },
    { name: "backtrim", shape: "plate", color: "cloak", outline: polygon(6, 11.8, 1, 0), depth: 2.4, bevel: 0.4, pos: [0, 0, 1.4] },

    // Tall outer emerald-and-iron hexagonal shield frame (elongated vertically for heroic stance)
    {
      name: "outer",
      shape: "plate",
      color: "iron",
      outline: [
        [0, 23],
        [14.5, 11.5],
        [14.5, -11.5],
        [0, -23],
        [-14.5, -11.5],
        [-14.5, 11.5],
      ],
      depth: 3.4,
      bevel: 0.8,
      pos: [0, 0, 3.8],
    },
    {
      name: "cloakrim",
      shape: "plate",
      color: "cloak",
      outline: [
        [0, 20],
        [12.2, 9.8],
        [12.2, -9.8],
        [0, -20],
        [-12.2, -9.8],
        [-12.2, 9.8],
      ],
      depth: 3.2,
      bevel: 0.6,
      pos: [0, 0, 4.6],
    },

    // Burning emerald hex energy barrier face
    {
      name: "field",
      shape: "plate",
      color: "magic",
      outline: [
        [0, 16.5],
        [9.8, 8],
        [9.8, -8],
        [0, -16.5],
        [-9.8, -8],
        [-9.8, 8],
      ],
      depth: 2,
      bevel: 0.6,
      pos: [0, 0, 6],
    },

    // Central dark-gold sovereign hex sigil boss floating across the glowing face (held by horizontal & vertical bars)
    { name: "barv", shape: "box", color: "gold", size: [2.2, 37, 2.2], chamfer: 0.4, pos: [0, 0, 7] },
    { name: "barh", shape: "box", color: "gold", size: [24, 2.2, 2.2], chamfer: 0.4, pos: [0, 0, 7] },
    { name: "boss", shape: "plate", color: "gold", outline: polygon(6, 7.2), depth: 2.8, bevel: 0.6, pos: [0, 0, 7.4] },
    { name: "bossdark", shape: "plate", color: "obsidian", outline: polygon(6, 4.8), depth: 2.2, bevel: 0.3, pos: [0, 0, 8.2] },
    { name: "bossgem", shape: "ball", color: "magic", size: [5.4, 5.4, 3.6], pos: [0, 0, 9.4] },

    // Six sharp gothic iron corner clasps/spikes pointing outward
    { name: "crown", shape: "cyl", color: "gold", r: 3.2, r2: 0.7, h: 6.5, axis: "y", sides: 4, pos: [0, 21.5, 4.4] },
    { name: "point", shape: "cyl", color: "gold", r: 3.2, r2: 0.7, h: 6.5, axis: "y", sides: 4, pos: [0, -21.5, 4.4], rot: [180, 0, 0] },
    { name: "sideclasp", shape: "box", color: "gold", size: [4.2, 3.4, 4.8], chamfer: 0.6, pos: [14.2, 10.6, 4.4], rot: [0, 0, -40], mirror: true },
    { name: "lowclasp", shape: "box", color: "gold", size: [4.2, 3.4, 4.8], chamfer: 0.6, pos: [14.2, -10.6, 4.4], rot: [0, 0, 40], mirror: true },
  ],
});
