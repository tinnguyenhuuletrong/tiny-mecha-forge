import { defineModule, each, free, put } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { talon } from "../parts/talon.ts";

// One toe, from the side: up over the shoulder and down in front, [z, y].
const toe = talon(
  [
    [-10, 5],
    [-6, 12],
    [3, 15.4],
    [13, 13],
    [20, 7],
    [22.4, 0],
  ],
  (t) => 8.6 * (1 - t * 0.35) * (t > 0.6 ? 1 - ((t - 0.6) / 0.4) ** 1.4 : 1) + 0.3,
  (t) => 9 * (t > 0.5 ? 1 - ((t - 0.5) / 0.5) ** 1.3 : 1) + 0.3,
);
const TOES: { at: Vec3; turn: number; size: number }[] = [
  { at: [0, 1.4, 0], turn: 0, size: 1.02 },
  { at: [4.3, -1.4, -1], turn: 8, size: 0.78 },
  { at: [-4.3, -1.4, -1], turn: -8, size: 0.78 },
];
const each3 = (g: ReturnType<typeof toe>) => each(TOES, (o) => ({ geometry: put(g, o.at, [0, o.turn, 0], o.size) }));

export default defineModule({
  name: "talon-shoulders",
  title: "Talon shoulders",
  concept: "A falcon's foot perched on the shoulder and holding on: three toes over the front, an engine where the ankle was.",
  fits: ["shoulder"],
  size: "L",
  palette: {
    shell: "@main",
    pale: "@second",
    toe: "@accent",
    ink: { color: "#1b2731", finish: "armor" },
    steel: { color: "#77848f", finish: "metal" },
    ember: { color: "#ff9a2e", finish: "glow" },
  },
  parts: [
    {
      name: "foot",
      shape: "loft",
      color: "pale",
      corner: 0.32,
      rings: [
        { y: -2, w: 13, d: 19, z: 0 },
        { y: 2, w: 16.6, d: 26, z: 1 },
        { y: 7, w: 15, d: 24, z: 1 },
        { y: 12, w: 8, d: 14, z: 1 },
      ],
    },
    { name: "slot", shape: "box", color: "ink", size: [8, 4.4, 14], chamfer: 0.8, pos: [4.6, 3, -0.5] },
    { name: "slit", shape: "box", color: "ember", size: [8, 1.3, 10], pos: [4.95, 3, -0.5] },
    { name: "toes", shape: "free", color: "shell", mesh: free(each3(toe(0.1, 0.62))) },
    { name: "claws", shape: "free", color: "ink", mesh: free(each3(toe(0.66, 1))) },
    { name: "cuffs", shape: "free", color: "toe", mesh: free(each3(toe(0.55, 0.7, -0.9, 1, 0.55))) },
    {
      name: "bell",
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 16,
      profile: [
        [0, 0],
        [3.4, 0],
        [5.6, -7.4],
        [4.8, -7.4],
        [2.6, -3],
        [0, -3],
      ],
      pos: [0, 7.4, -7.4],
    },
    { name: "burn", shape: "cyl", color: "ember", r: 3.8, h: 1, axis: "z", sides: 16, pos: [0, 7.4, -12.8] },
  ],
});
