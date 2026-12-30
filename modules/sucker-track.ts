import { defineModule, range } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";

// Room for size M on "tank-wheel" (tracks or wheels, on both sides): x -8 to 13, y 0 to 22, z -30 to 30.
// +x points away from the tank, +z is forward, y = 0 is the ground. The inner side is at x = 0.
// The belt runs round two half circles, 19u ahead of and behind the middle. Its middle line is 10.5u up.
const END = 19,
  MID = 10.5,
  R = 8.6;
const half = (at: number, from: number) =>
  range(9, (_, t): Vec2 => [at + Math.cos((from + 180 * t) * (Math.PI / 180)) * R, Math.sin((from + 180 * t) * (Math.PI / 180)) * R]);

export default defineModule({
  name: "sucker-track",
  title: "Sucker track",
  concept: "A belt of suckers instead of treads: each cup grips the ground in turn, and the whole track rolls like a tentacle.",
  fits: ["tank-wheel"],
  size: "M",
  palette: { side: "@main", hub: "@second", cup: "@accent", dark: { color: "#1d2027", finish: "matte" } },
  parts: [
    {
      name: "belt",
      shape: "plate",
      color: "dark",
      outline: [...half(END, -90), ...half(-END, 90)],
      depth: 9,
      bevel: 0.5,
      rot: [0, 90, 0],
      pos: [5, MID, 0],
    },
    {
      name: "cupTop",
      shape: "cyl",
      color: "cup",
      axis: "x",
      r: 1.8,
      h: 1.2,
      sides: 12,
      pos: [10.1, MID + 8.6, -18],
      copies: { n: 10, step: [0, 0, 4] },
    },
    {
      name: "cupBottom",
      shape: "cyl",
      color: "cup",
      axis: "x",
      r: 1.8,
      h: 1.2,
      sides: 12,
      pos: [10.1, MID - 8.6, -18],
      copies: { n: 10, step: [0, 0, 4] },
    },
    {
      name: "wheel",
      shape: "cyl",
      color: "side",
      axis: "x",
      r: 6,
      h: 3,
      pos: [9.4, MID, -END],
      sides: 20,
      bevel: 0.7,
      copies: { n: 3, step: [0, 0, END] },
    },
    {
      name: "hub",
      shape: "cyl",
      color: "hub",
      axis: "x",
      r: 2.4,
      h: 2.4,
      pos: [10.6, MID, -END],
      sides: 14,
      bevel: 0.5,
      copies: { n: 3, step: [0, 0, END] },
    },
  ],
});
