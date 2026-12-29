import { defineModule, free, polygon } from "../src/forge.ts";
import { lay, nib, stroke } from "../parts/nib.ts";
import type { BufferGeometry } from "three";
import type { Vec3 } from "../src/forge.ts";

const LEN = 47.6;
const face = nib({ length: LEN, width: 30, curve: 6, thick: 2.2, tail: 0.74, belly: 0.4, sweep: -2 });
const page = nib({ length: LEN + 2.6, width: 33.4, curve: 6, thick: 1.8, tail: 0.76, belly: 0.4, sweep: -2 });
const down =
  (z: number, y = 23.2) =>
  (g: BufferGeometry) =>
    lay(g, [0, -1, 0], [0, 0, 1], [0, y, z] as Vec3);
const front = down(5),
  behind = down(2.9, 24.5);

/** A pen flourish on the nib: points [x, station]. */
const line = (points: [number, number][]) =>
  stroke(
    points.map(([x, t]): Vec3 => [x, t * LEN, face.mid(x, t) + 1.9]),
    0.75,
  );
/** The signature: loops from left to right, then a long line back under them. */
const signature = line([
  [9.6, 0.33],
  [7.4, 0.3],
  [8.6, 0.13],
  [5.6, 0.12],
  [6.2, 0.3],
  [2.6, 0.31],
  [3.8, 0.17],
  [1.2, 0.18],
  [1, 0.31],
  [-2.2, 0.31],
  [-0.8, 0.2],
  [-3.4, 0.21],
  [-4, 0.31],
  [-8.4, 0.27],
  [-9.4, 0.33],
  [-3, 0.37],
  [6, 0.38],
]);

export default defineModule({
  name: "broadnib",
  title: "Broadnib",
  concept: "The broad nib of a giant's pen, worn point down: the engraved gold side meets the blow, the ribbed ink feed is behind it.",
  fits: ["arm"],
  size: "L",
  palette: {
    ink: "@main",
    paper: "@second",
    gilt: "@accent",
    ebonite: { color: "#1a1a22", finish: "gloss" },
    dark: { color: "#24272e", finish: "matte" },
    wax: { color: "#c22a2a", finish: "gloss" },
  },
  parts: [
    { name: "page", shape: "free", color: "paper", mesh: free(behind(page.hull)) },
    { name: "face", shape: "free", color: "ink", mesh: free(front(face.hull)) },
    { name: "engraving", shape: "free", color: "ebonite", mesh: free(front(face.panel(2.8, 0.05, 0.62))) },
    { name: "tip", shape: "free", color: "gilt", mesh: free(front(face.tip(0.7))) },
    { name: "slit", shape: "free", color: "dark", mesh: free(front(face.slit(1, 0.55, 0.98))) },
    { name: "signature", shape: "free", color: "gilt", mesh: free(front(signature)) },
    { name: "seal", shape: "plate", color: "wax", outline: polygon(14, 5.2, 0.88), depth: 2.6, bevel: 0.7, pos: [0, 0.4, 12.4] },
    // back: the feed
    {
      name: "feed",
      shape: "loft",
      color: "ebonite",
      corner: 0.3,
      pos: [0, -15, 4.4],
      rings: [
        { y: 0, w: 4, d: 6 },
        { y: 12, w: 9, d: 8 },
        { y: 34, w: 10, d: 8 },
      ],
    },
    { name: "feedfin", shape: "box", color: "gilt", size: [13, 1.4, 5], chamfer: 0.3, pos: [0, 9.4, 1.6], copies: { n: 3, step: [0, 3.2, 0] } },
    {
      name: "feedfinlow",
      shape: "box",
      color: "gilt",
      size: [11, 1.4, 5],
      chamfer: 0.3,
      pos: [0, -5, 1.6],
      copies: { n: 3, step: [0, -3, 0], scale: 0.9 },
    },
    { name: "strap", shape: "box", color: "dark", size: [7, 9, 9], chamfer: 1.4, pos: [0, 0, 1] },
  ],
});
