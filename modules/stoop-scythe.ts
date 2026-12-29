import { BoxGeometry } from "three";
import { defineModule, free, inlay, put } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";
import { feather, hawk, talon } from "../parts/stoop.ts";

const BACK: Vec2[] = [
  [12, 50],
  [4, 68],
  [-16, 66],
  [-17.8, 26],
];
const EDGE: Vec2[] = [
  [7, 35],
  [-1, 47],
  [-9, 48],
  [-17, 24.6],
];

const hood = hawk([
  { y: 5.4, z: 33, w: 4.6, h: 6, a: 25 },
  { y: 9.2, z: 41, w: 9.6, h: 13.4, a: 20 },
  { y: 10.8, z: 49, w: 9, h: 12.6, a: -10 },
  { y: 9, z: 55.5, w: 5.5, h: 9, a: -45 },
]);

export default defineModule({
  name: "stoop-scythe",
  title: "Stoop scythe",
  concept: "The falcon's back claw, grown as long as the mech: a hooded head on a bent pole, and one talon that does the rest.",
  fits: ["hand"],
  size: "L",
  hold: "blade",
  second: { at: [0, 0, 16] },
  palette: {
    hood: "@main",
    down: "@second",
    hook: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    steel: "#e9eef0",
    hot: { color: "#ffc247", finish: "glow" },
  },
  parts: [
    {
      name: "pole",
      shape: "tube",
      color: "ink",
      r: 1.6,
      path: [
        [0, 0, -20],
        [0, 0, 0],
        [0, 0, 20],
        [0, 2, 32],
        [0, 7, 43],
      ],
    },
    { name: "butt", shape: "free", color: "hook", mesh: free(put(feather(5, 6, 5.4), [0, 0, -18.9], [-90, 0, 0])) },
    { name: "ferrule", shape: "cyl", color: "steel", r: 2.4, h: 2.4, axis: "z", sides: 8, pos: [0, 0, 22.5] },
    { name: "blade", shape: "free", color: "ink", mesh: free(talon(BACK, EDGE, 4.4, 0, 0.6)) },
    { name: "edge", shape: "free", color: "steel", mesh: free(talon(BACK, EDGE, 4.4, 0.58, 1)) },
    { name: "vein", shape: "free", color: "hot", mesh: free(talon(BACK, EDGE, 4.4, 0.5, 0.6, 0.35)) },
    {
      name: "hood",
      shape: "free",
      color: "hood",
      mesh: free(hood),
    },
    { name: "stripe", shape: "free", color: "down", mesh: free(inlay(hood, put(new BoxGeometry(2.8, 10, 40), [0, 17.6, 45]))) },
    { name: "eye", shape: "free", color: "hot", mesh: free(inlay(hood, put(new BoxGeometry(30, 1.6, 9), [0, 11, 48], [-4, 0, 0]), 0.4)) },
    {
      name: "crest",
      shape: "free",
      color: "down",
      mesh: free([
        { geometry: put(feather(17, 5, 2.4), [0, 11, 47], [-66, 90, 0]) },
        { geometry: put(feather(14, 4.4, 2.2), [0, 9, 40], [-78, 90, 0]) },
      ]),
    },
  ],
});
