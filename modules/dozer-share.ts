import { defineModule, each, free, sheet } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/** The front blade: u from side to side, v from the edge up. +y is ahead, +z up. The hot edge goes first, the two ends sweep back. */
const board = (u: number, v: number, out = 0): Vec3 => {
  const s = u * 2 - 1;
  const hollow = 4.4 * Math.sin(Math.PI * Math.min(1, v * 1.05)) + 3.4 * v;
  return [s * (21.6 + 1.2 * v), 12.6 - hollow - 7.4 * Math.abs(s) ** 1.8 + out, -14 + (25 - 3 * s * s) * v];
};
const patch = (v: [number, number], thick: number, out = 0, u: [number, number] = [0, 1]) =>
  free(
    sheet((a, b) => board(u[0] + (u[1] - u[0]) * a, v[0] + (v[1] - v[0]) * b, out), u[1] - u[0] > 0.5 ? 16 : 4, v[1] - v[0] > 0.5 ? 7 : 3),
    { thick },
  );

/** Earth that sticks to the board, just over the edge, with a ragged top. */
const lumps = (s: number) => Math.sin(Math.PI * s) ** 0.6 * (0.75 + 0.3 * Math.sin(s * 9) + 0.15 * Math.sin(s * 17 + 1));
const splash = (from: number, to: number, high: number) =>
  free(
    sheet((s, t) => board(from + (to - from) * s, 0.15 + t * (0.02 + 0.24 * high * lumps(s)), 1.1), 18, 2),
    { thick: 1.2 },
  );

export default defineModule({
  name: "dozer-share",
  title: "Dozer share",
  concept: "The night plough goes in front: a broad hollow blade on two arms, polished by the earth it threw aside, with a hot edge.",
  fits: ["tank-plate"],
  size: "L",
  // +y is ahead here, +z is up
  effects: [{ play: "plow-wave", on: ["tank-ram@hit"], at: [0, 14, -13], toward: [0, 0.35, 1] }],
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
    { name: "bracket", shape: "box", color: "iron", size: [20, 4, 6], pos: [0, 0.2, 0], chamfer: 0.8 },
    { name: "arm", shape: "box", color: "iron", size: [3.4, 5, 4], pos: [8, 2.4, 0], chamfer: 0.6, mirror: true },
    { name: "knuckle", shape: "cyl", color: "rust", axis: "x", r: 2.6, h: 4.6, sides: 12, pos: [8, 1.4, 0], mirror: true },
    {
      name: "ram",
      shape: "tube",
      color: "steel",
      r: 1,
      straight: true,
      path: [
        [3, 0.6, 2],
        [3, 4.8, 6.4],
      ],
      mirror: true,
    },
    { name: "face", shape: "free", color: "steel", mesh: patch([0.14, 0.92], 1.4, 0.5) },
    { name: "back", shape: "free", color: "back", mesh: patch([0.18, 0.92], 1.5, -0.8) },
    { name: "rim", shape: "free", color: "rim", mesh: patch([0.88, 1], 3) },
    { name: "edge", shape: "free", color: "hot", mesh: patch([0, 0.17], 2.2) },
    ...each([0.1, 0.3, 0.5, 0.7, 0.9], (u, i) => ({ name: `bolt-${i}`, shape: "cyl", color: "iron", r: 1.2, h: 4.6, sides: 6, pos: board(u, 0.25) })),
    { name: "splash", shape: "free", color: "mud", mesh: splash(0.06, 0.4, 1) },
    { name: "splash-far", shape: "free", color: "mud", mesh: splash(0.58, 0.9, 0.7) },
  ],
});
