import { defineModule, free, range } from "../src/forge.ts";
import { talon } from "../parts/talon.ts";

// Pole along z, blade in the y-z plane, cutting edge towards the hand.
const blade = talon(
  [
    [43, 9],
    [52, 6.5],
    [55.5, -2],
    [50, -10.6],
    [38, -14.4],
    [25, -15.4],
  ],
  (t) => 6 * (1 - t) ** 0.6 + 0.3,
  (t) => (t < 0.35 ? 9 + 11 * t : 12.85 * (1 - (t - 0.35) / 0.65) ** 0.85) + 0.3,
);
const heel = talon(
  [
    [-15, 1],
    [-19, 0.6],
    [-21.4, -2],
    [-21, -6.6],
  ],
  (t) => 4.4 * (1 - t) + 0.3,
  (t) => 5 * (1 - t) ** 0.8 + 0.3,
);

export default defineModule({
  name: "talon-scythe",
  title: "Talon scythe",
  concept: "One falcon's claw as long as its owner, on a perch pole. An engine sits behind the knuckle, so the swing is a dive.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  second: { at: [0, 0, 16] },
  palette: {
    shell: "@main",
    pale: "@second",
    toe: "@accent",
    ink: { color: "#1b2731", finish: "armor" },
    grip: { color: "#22303b", finish: "matte" },
    steel: { color: "#77848f", finish: "metal" },
    ember: { color: "#ff9a2e", finish: "glow" },
  },
  parts: [
    { name: "pole", shape: "cyl", color: "grip", r: 1.6, h: 62, axis: "z", sides: 10, pos: [0, 0, 15] },
    { name: "perch-ring", shape: "cyl", color: "toe", r: 2.3, h: 2, axis: "z", sides: 10, pos: [0, 0, 7], copies: { n: 2, step: [0, 0, 18] } },
    { name: "sleeve", shape: "cyl", color: "pale", r: 2.7, r2: 3.6, h: 12, axis: "z", sides: 8, pos: [0, 0, 34] },
    {
      name: "blade",
      shape: "free",
      color: "shell",
      mesh: free([{ geometry: blade(0, 0.66, -0.5) }, { geometry: blade(0.65, 1, -0.5, 1, 0.18), color: "ink" }]),
    },
    { name: "edge", shape: "free", color: "ember", mesh: free(blade(0.2, 0.99, -1, -0.45, 0.3)) },
    // The toe the claw grows from: three scales, each over the next.
    {
      name: "toe",
      shape: "free",
      color: "toe",
      mesh: free(range(2, (i) => ({ geometry: blade(i * 0.09, i * 0.09 + 0.11, -0.7, 1, 1.5 - i * 0.35) }))),
    },
    { name: "ankle", shape: "box", color: "shell", size: [7, 14, 10], chamfer: 1.8, taper: [0.9, 0.8], pos: [0, 2.6, 42.5] },
    { name: "engine", shape: "cyl", color: "ink", r: 4, r2: 3.4, h: 6, sides: 12, pos: [0, 9, 44] },
    {
      name: "bell",
      shape: "lathe",
      color: "steel",
      sides: 16,
      profile: [
        [0, 0],
        [2.4, 0],
        [4.2, 6],
        [3.5, 6],
        [2, 2],
        [0, 2],
      ],
      pos: [0, 11.6, 44],
    },
    { name: "burn", shape: "cyl", color: "ember", r: 2.6, h: 1, sides: 14, pos: [0, 15.4, 44] },
    { name: "heel", shape: "free", color: "ink", mesh: free(heel()) },
    { name: "heel-cuff", shape: "cyl", color: "toe", r: 2.8, h: 4, axis: "z", sides: 8, pos: [0, 0.4, -14] },
  ],
});
