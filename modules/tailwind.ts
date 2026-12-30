import { defineModule, free } from "../src/forge.ts";
import { BLADE, talon } from "../parts/hood.ts";
import type { Vec3 } from "../src/forge.ts";

// Each booster is a claw that climbs beside the head and hooks forward over the shoulder. z is up the back, -y is ahead.
const booster = talon({
  path: [
    [-12, 13],
    [-3, 14.6],
    [6, 14],
    [12.4, 9],
    [6.2, 1.4],
  ],
  wide: [6.6, 8.4, 8, 6, 0.7],
  tall: [6, 8, 8, 5, 0.7],
  n: 14,
});
const quill = talon({
  path: [
    [6, 0],
    [-2, 3],
    [-11, 3],
    [-20, -1],
  ],
  wide: [1.2, 1.8, 1.5, 0.3],
  tall: [3, 4.4, 3.4, 0.3],
  half: BLADE,
});
const AT: Vec3 = [17, 0, 0];

export default defineModule({
  name: "tailwind",
  title: "Tailwind pack",
  concept: "Two hooded falcons as big as the pilot, looking over its shoulders: the wind goes in under the beak and leaves through the tail as fire.",
  fits: ["back"],
  size: "L",
  palette: {
    shell: "@main",
    claw: "@second",
    gold: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    steel: { color: "#8b98a3", finish: "metal" },
    hot: { color: "#ffe98a", finish: "glow" },
  },
  parts: [
    { name: "foot", shape: "box", color: "ink", size: [13, 8, 14], chamfer: 1.4, pos: [0, 2, -8] },
    { name: "core", shape: "box", color: "ink", size: [18, 12, 22], chamfer: 2, pos: [0, 11, -4] },
    { name: "strut", shape: "cyl", color: "steel", r: 3, h: 26, axis: "x", sides: 10, pos: [0, 13, 0], copies: { n: 2, step: [0, 0, -9] } },
    {
      name: "keel",
      shape: "loft",
      color: "claw",
      corner: 0.4,
      pos: [0, 16, -17],
      rot: [90, 0, 0],
      rings: [
        { y: 0, w: 3, d: 5 },
        { y: 8, w: 10, d: 9 },
        { y: 20, w: 9, d: 9 },
        { y: 27, w: 3, d: 4 },
      ],
    },
    { name: "heel", shape: "free", color: "ink", pos: AT, mirror: true, mesh: free(booster.slice(0, 0.2)) },
    { name: "cuff", shape: "free", color: "claw", pos: AT, mirror: true, mesh: free(booster.slice(0.08, 0.3, 1, -1, 0.2, 0.9)) },
    { name: "shell", shape: "free", color: "shell", pos: AT, mirror: true, mesh: free(booster.slice(0.24, 0.6, 1, -1, 0, 0.9)) },
    { name: "brow", shape: "free", color: "shell", pos: AT, mirror: true, mesh: free(booster.slice(0.52, 0.82, 1, -1, 0.3, 0.6)) },
    { name: "hook", shape: "free", color: "gold", pos: AT, mirror: true, mesh: free(booster.slice(0.8, 1, 1, -1, -0.2)) },
    { name: "gill", shape: "free", color: "ink", pos: AT, mirror: true, mesh: free(booster.slice(0.36, 0.42, 1, -0.2, 1.1)) },
    { name: "gill2", shape: "free", color: "ink", pos: AT, mirror: true, mesh: free(booster.slice(0.48, 0.54, 1, -0.2, 1.2)) },
    { name: "intake", shape: "box", color: "ink", size: [10.4, 6, 9], chamfer: 1.4, pos: [17, 6.4, 0.4], mirror: true },
    {
      name: "ember",
      shape: "box",
      color: "hot",
      size: [7.6, 2, 1.6],
      chamfer: 0.3,
      pos: [17, 3.4, -2.4],
      mirror: true,
      copies: { n: 2, step: [0, 0, 3.4] },
    },
    {
      name: "bell",
      shape: "lathe",
      color: "steel",
      axis: "z",
      sides: 16,
      profile: [
        [0, -4],
        [5.8, -13],
        [7.4, -13],
        [6.4, -7],
        [4.6, -2],
        [4.6, 3],
        [0, 3],
      ],
      pos: [17, 13, -12],
      mirror: true,
    },
    { name: "fire", shape: "cyl", color: "hot", r: 5, h: 1, axis: "z", sides: 16, pos: [17, 13, -22.6], mirror: true },
    { name: "quill", shape: "free", color: "claw", pos: [6, 17, -5], rot: [0, -10, 0], mirror: true, mesh: free(quill.body) },
  ],
});
