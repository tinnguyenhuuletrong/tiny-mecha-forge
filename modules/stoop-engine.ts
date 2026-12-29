import { BoxGeometry } from "three";
import { defineModule, free, inlay, put } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { feather, hawk } from "../parts/stoop.ts";

const cowl = hawk([
  { y: 11, z: -13, w: 12, h: 12 },
  { y: 12, z: -5, w: 18, h: 18 },
  { y: 12, z: 5, w: 17.6, h: 17.6, a: -6 },
  { y: 10.4, z: 11, w: 14, h: 13.6, a: -28 },
]);
const LEAN: Vec3 = [0, -8, 0];
const side = { pos: [15.4, 0, 0], rot: LEAN, mirror: true } as const;

export default defineModule({
  name: "stoop-engine",
  title: "Stoop engine",
  concept: "Two hooded falcons in a dive with a third fire between them: they only know one direction, and it is fast.",
  fits: ["back"],
  size: "L",
  palette: {
    hood: "@main",
    down: "@second",
    hook: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    steel: { color: "#8b98a3", finish: "metal" },
    hot: { color: "#ffc247", finish: "glow" },
  },
  parts: [
    { name: "foot", shape: "box", color: "ink", size: [14, 8, 16], chamfer: 1.5, pos: [0, 2, 0] },
    { name: "yoke", shape: "box", color: "ink", size: [26, 9, 13.4], chamfer: 2, pos: [0, 9, -1.7] },
    {
      name: "keel",
      shape: "free",
      color: "down",
      mesh: free(
        hawk([
          { y: 13, z: -9, w: 9, h: 9 },
          { y: 14, z: -3, w: 11.6, h: 13 },
          { y: 13, z: 6, w: 10, h: 12, a: -10 },
          { y: 9, z: 14, w: 3, h: 6, a: -40 },
        ]),
      ),
    },
    { name: "keelfin", shape: "free", color: "hook", mesh: free(put(feather(17, 8, 3), [0, 17, 11], [-88, 90, 0])) },
    { name: "cowl", shape: "free", color: "hood", ...side, mesh: free(cowl) },
    { name: "stripe", shape: "free", color: "down", ...side, mesh: free(inlay(cowl, put(new BoxGeometry(5, 20, 60), [0, 21, 0]))) },
    { name: "eye", shape: "free", color: "hot", ...side, mesh: free(inlay(cowl, put(new BoxGeometry(40, 1.8, 10), [0, 12, 5], [14, 0, 0]), 0.4)) },
    {
      name: "beak",
      shape: "free",
      color: "hook",
      ...side,
      mesh: free(
        hawk([
          { y: 10.6, z: 10, w: 12, h: 11.6, a: -28 },
          { y: 7.4, z: 14, w: 8.4, h: 8, a: -50 },
          { y: 3, z: 15.6, w: 4.4, h: 4.6, a: -85 },
          { y: -1.4, z: 13.6, w: 0.8, h: 1.4, a: -115 },
        ]),
      ),
    },
    { name: "collar", shape: "cyl", color: "hot", r: 5.4, h: 3, axis: "z", sides: 16, pos: [17.3, 11.4, -14], rot: LEAN, mirror: true },
    {
      name: "bell",
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 16,
      profile: [
        [0, 0],
        [5.8, 0],
        [6.4, -4],
        [8, -9.6],
        [6.8, -9.6],
        [4.6, -3],
        [0, -3],
      ],
      pos: [17.4, 11.4, -15],
      rot: LEAN,
      mirror: true,
    },
    { name: "flame", shape: "cyl", color: "hot", r: 5.2, h: 1, axis: "z", sides: 16, pos: [18, 11.4, -20], rot: LEAN, mirror: true },
    { name: "collar-mid", shape: "cyl", color: "hot", r: 3.8, h: 3, axis: "z", sides: 16, pos: [0, 13, -10] },
    {
      name: "bell-mid",
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 16,
      profile: [
        [0, 0],
        [4.2, 0],
        [4.6, -3],
        [6, -8.4],
        [5, -8.4],
        [3.4, -3],
        [0, -3],
      ],
      pos: [0, 13, -11],
    },
    { name: "flame-mid", shape: "cyl", color: "hot", r: 3.9, h: 1, axis: "z", sides: 16, pos: [0, 13, -15.5] },
  ],
});
