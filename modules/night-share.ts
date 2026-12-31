import { defineModule, each, free, hull, sheet } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/** The board of a plough: u runs from the heel to the point, v from the edge up to the rim. It opens to the right (-x) and curls over.
 * It starts well ahead of the fist and stays low: a wide board near the hand cuts into his shoulder when he lifts it. */
const board = (u: number, v: number, out = 0): Vec3 => {
  const low = -17.4 + 7.5 * u * u;
  const high = 3.5 - 9 * u ** 1.8;
  const wide = 1 - u * 0.8;
  const x = wide * (5.6 * Math.sin(Math.PI * v) + 3 * v - 16.5 * v * v) + out;
  return [x, low + (high - low) * v, 23 + 34 * u - 8 * v * (1 - u) - 6 * u * v];
};
/** How high the mud went, from the heel to the point: lumps that die away. */
const mud = (s: number) => (1 - s) * (0.8 + 0.3 * Math.sin(s * 9) + 0.15 * Math.sin(s * 19));
type Patch = { u?: [number, number]; v: [number, number]; out?: number; thick: number };
const patch = ({ u: [a, b] = [0, 1], v: [from, to], out = 0, thick }: Patch) =>
  free(
    sheet((s, t) => board(a + (b - a) * s, from + (to - from) * t, out), b - a > 0.5 ? 14 : 5, to - from > 0.5 ? 8 : 3),
    { thick },
  );

export default defineModule({
  name: "night-share",
  title: "Night share",
  concept: "The curved board of a plough, pulled off its frame: it rolls the enemy over like earth, and its edge still glows from the last furrow.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  effects: [
    { play: "share-glow", on: "swing", at: [0, -13, 44], toward: [0, 0.18, 1], size: 1.4, color: "hot" },
    { play: "furrow-burst", on: "hit" },
  ],
  palette: {
    back: "@main",
    rim: "@second",
    hot: "@accent",
    steel: { color: "#9aa3ab", finish: "metal" },
    iron: { color: "#2b2f36", finish: "metal" },
    rust: { color: "#a8502a", finish: "matte" },
    mud: { color: "#6b4a2f", finish: "matte" },
  },
  parts: [
    { name: "grip", shape: "cyl", color: "mud", r: 1.8, h: 22, axis: "z", sides: 12, pos: [0, 0, -3] },
    { name: "wrap", shape: "ring", color: "iron", r: 1.7, thick: 0.8, pos: [0, 0, -12], copies: { n: 4, step: [0, 0, 3] } },
    { name: "eye", shape: "ring", color: "rust", axis: "x", r: 2.6, thick: 1.7, pos: [0, 0, -16.4], note: "the hitch: here the tractor pulls" },
    { name: "beam", shape: "box", color: "iron", size: [4, 4.4, 32], chamfer: 0.9, pos: [3.4, -3, 19.4] },
    { name: "clamp", shape: "box", color: "rust", size: [6, 7.4, 3.4], chamfer: 0.8, pos: [2.8, 0, 5.4] },
    { name: "pin", shape: "cyl", color: "steel", axis: "x", r: 1.3, h: 1.6, sides: 6, pos: [5.6, -3, 11], copies: { n: 3, step: [0, 0, 8] } },
    { name: "face", shape: "free", color: "steel", mesh: patch({ u: [0, 0.94], v: [0.14, 0.9], out: -0.8, thick: 1.8 }) },
    { name: "back", shape: "free", color: "back", mesh: patch({ u: [0, 0.94], v: [0.2, 0.9], out: 0.9, thick: 1.9 }) },
    { name: "rim", shape: "free", color: "rim", mesh: patch({ v: [0.88, 1], thick: 3.8 }) },
    { name: "edge", shape: "free", color: "hot", mesh: patch({ v: [0, 0.17], thick: 2.6 }) },
    {
      name: "point",
      shape: "free",
      color: "hot",
      mesh: free(
        hull([
          [-2.4, -12.3, 50],
          [2.6, -12.3, 50],
          [-2.6, -5.1, 48],
          [3, -5.1, 48],
          [-0.6, -10.5, 61.4],
          [0.6, -10.5, 61.4],
        ]),
      ),
    },
    ...each([0.16, 0.42, 0.68], (u, i) => ({
      name: `bolt-${i}`,
      shape: "cyl",
      color: "iron",
      axis: "x",
      r: 1.2,
      h: 5,
      sides: 6,
      pos: board(u, 0.27),
    })),
    {
      name: "splash",
      shape: "free",
      color: "mud",
      mesh: free(
        sheet((s, t) => board(0.02 + 0.5 * s, 0.17 + t * (0.02 + 0.26 * mud(s)), 1.7), 18, 2),
        { thick: 1.5 },
      ),
    },
  ],
});
