import { SphereGeometry } from "three";
import { defineModule, free, group, put, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { petals, tuft } from "../parts/tet.ts";

// Room for size L on "ship-engine" (a booster above the legs, at the back of the deck): x -16 to 16, y -2 to 28, z -14 to 14.
// +y points out of the socket, to the back, +z is up, the origin is the plug.
const HEART: Vec3 = [0, 13, 0];
// Rays spread evenly over a little more than half a ball, the open side to the back.
const N = 34;
const rays = range(N, (i): Vec3 => {
  const y = 1 - (i / (N - 1)) * 1.05,
    r = Math.sqrt(Math.max(0, 1 - y * y)),
    a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});
const tip = (d: Vec3, long: number): Vec3 => [HEART[0] + d[0] * long, HEART[1] + d[1] * long, HEART[2] + d[2] * long];
const long = (i: number) => (i % 2 ? 12.4 : 9.4);

export default defineModule({
  name: "phao-hoa",
  title: "Pháo hoa",
  concept: "The firework of midnight on New Year's Eve, caught in the moment it opens. It leaves the tube to the back, so the boat goes forward.",
  fits: ["ship-engine"],
  size: "L",
  effects: [
    { play: "sparkler", on: "always", at: [0, 20, 0], toward: [0, 1, 0] },
    { play: "phun-hoa", on: ["ship-boost"], at: [0, 20, 0], toward: [0, 1, 0] },
    { play: "hoa-troi", on: "always", at: [0, 20, 0], toward: [0, 1, 0] },
  ],
  palette: {
    tube: { color: "#b80f0a", finish: "gloss" },
    gold: "@accent",
    petal: { color: "#ee6d93", finish: "armor" },
    fire: { color: "#ffc93c", finish: "glow" },
    star: { color: "#ff7fae", finish: "glow" },
    core: { color: "#fff0a8", finish: "glow" },
  },
  parts: [
    {
      name: "tube",
      shape: "lathe",
      color: "tube",
      sides: 24,
      profile: [
        [0, -2],
        [5.4, -2],
        [6.4, 0],
        [6.4, 8],
        [5.6, 10],
        [0, 10],
      ],
    },
    { name: "band", shape: "ring", color: "gold", r: 6.3, thick: 1.6, axis: "y", pos: [0, 1, 0], copies: { n: 2, step: [0, 6.6, 0] } },
    { name: "petals", shape: "free", color: "petal", pos: [0, 8, 0], rot: [-90, 0, 0], mesh: free(petals(12, 0.4)) },
    { name: "core", shape: "ball", color: "core", size: [8, 8, 8], pos: HEART },
    {
      name: "rays",
      shape: "free",
      color: "fire",
      mesh: free(group(...rays.map((d, i) => tuft(HEART, d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], long(i), 1.7, 1.7)))),
    },
    {
      name: "stars",
      shape: "free",
      color: "star",
      mesh: free(group(...rays.map((d, i) => put(new SphereGeometry(i % 2 ? 1.25 : 0.95, 8, 6), tip(d, long(i)))))),
    },
  ],
});
