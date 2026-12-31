import { defineModule } from "../src/forge.ts";

// Room for size M on "hand" (guns and blades): x -9 to 9, y -15 to 20, z -18 to 35.
// +z is the muzzle, +y up, the origin is the grip.
export default defineModule({
  name: "ink-cannon",
  title: "Ink cannon",
  concept: "An octopus's ink sac, wrapped in suckers and fitted with a barrel: it squirts a black cloud that blinds the target.",
  fits: ["hand", "ship-gun", "tank-gun"],
  size: "M",
  hold: "gun",
  muzzles: [[0, 5, 35]],
  effects: [{ play: "ink", on: "shot" }],
  palette: { sac: "@main", sucker: "@second", ink: { color: "#1f1830", finish: "matte" }, tip: "@accent" },
  parts: [
    { name: "grip", shape: "box", color: "ink", size: [2.8, 7, 3.6], pos: [0, -0.5, 0] },
    { name: "sac", shape: "ball", color: "sac", size: [15, 16, 16], pos: [0, 5, 2] },
    { name: "wrap", shape: "ring", color: "sucker", axis: "z", r: 7.6, thick: 1.4, pos: [0, 5, 2] },
    {
      name: "sucker",
      shape: "cyl",
      color: "sucker",
      axis: "z",
      r: 1.4,
      h: 1.2,
      sides: 12,
      pos: [0, 5, 9.2],
      copies: { n: 6, orbit: [0, 0, 60], orbitAt: [0, 5, 2] },
    },
    { name: "neck", shape: "cyl", color: "ink", axis: "z", r: 3.2, h: 18, sides: 14, pos: [0, 5, 15] },
    { name: "barrel", shape: "cyl", color: "ink", axis: "z", r: 3.4, r2: 4.2, h: 9, sides: 16, pos: [0, 5, 27] },
    { name: "mouth", shape: "ring", color: "tip", axis: "z", r: 4.4, thick: 1, pos: [0, 5, 31.6] },
  ],
});
