import { BoxGeometry } from "three";
import { defineModule, free, inlay, put } from "../src/forge.ts";
import { talon } from "../parts/heirloom.ts";
import type { Claw } from "../parts/heirloom.ts";

const beak: Claw = {
  line: [
    [-13, 9],
    [-5, 10.5],
    [5, 11.5],
    [15, 11.5],
    [24, 8],
    [27.5, -1],
  ],
  high: [9, 18, 20, 18, 13, 0.8],
  wide: [10, 16, 16.5, 13, 8, 0.6],
};

const skull = talon(beak, 0, 0.5);

export default defineModule({
  name: "elder-beak",
  title: "Elder beak",
  concept: "The skull of the giant eagle, worn on the shoulder like a helmet for the arm; it still screams, only now it is a gun.",
  fits: ["shoulder"],
  size: "L",
  muzzles: [[0, 3.5, 29.2]],
  effects: [{ play: "raptor-screech", on: "shot", size: 1.2 }],
  palette: {
    scale: "@main",
    horn: "@second",
    cere: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    hot: { color: "#ffb03a", finish: "glow" },
  },
  parts: [
    { name: "foot", shape: "cyl", color: "ink", r: 6, h: 6, pos: [0, 1, 0] },
    { name: "skull", shape: "free", color: "scale", mesh: free(skull) },
    { name: "cere", shape: "free", color: "cere", mesh: free(talon(beak, 0.47, 0.57, { grow: 0.6, low: -0.6, n: 6 })) },
    { name: "beak", shape: "free", color: "horn", mesh: free(talon(beak, 0.55, 0.88, { low: -0.6 })) },
    { name: "tip", shape: "free", color: "ink", mesh: free(talon(beak, 0.87, 1, { grow: 0.1 })) },
    { name: "socket", shape: "free", color: "ink", mesh: free(inlay(skull, put(new BoxGeometry(30, 5.4, 9), [0, 11, 2.6], [12, 0, 0]), 0.4)) },
    {
      name: "brow",
      shape: "box",
      color: "horn",
      size: [5, 3, 13],
      chamfer: 1,
      taper: [1, 0.8],
      pos: [6.6, 15.4, 2],
      rot: [14, 0, 0],
      mirror: true,
      weld: "skull",
    },
    {
      name: "crest",
      shape: "plate",
      color: "horn",
      outline: [
        [0, -3],
        [2, 3],
        [-7, 6],
        [-13, 5],
        [-7, -1],
      ],
      depth: 2,
      bevel: 0.5,
      pos: [5.6, 13, -4],
      rot: [0, -90, 0],
      mirror: true,
      inset: { color: "cere", margin: 1.4, face: "both" },
    },
    {
      name: "jaw",
      shape: "loft",
      color: "ink",
      corner: 0.4,
      pos: [0, 1.6, 2],
      rot: [90, 0, 0],
      rings: [
        { y: 0, w: 12, d: 6 },
        { y: 10, w: 9, d: 5 },
        { y: 19, w: 3, d: 2.4, z: -1 },
      ],
    },
    { name: "throat", shape: "cyl", color: "hot", r: 2.6, h: 14, axis: "z", sides: 14, pos: [0, 5.2, 12.5] },
  ],
});
