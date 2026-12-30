import { defineModule, range } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

// The belt runs round two half circles, 19u ahead of and behind the middle. Its middle line is 10.5u up.
const END = 19,
  MID = 10.5,
  R = 8.6;
const half = (at: number, from: number) =>
  range(9, (_, t): Vec2 => [at + Math.cos((from + 180 * t) * (Math.PI / 180)) * R, Math.sin((from + 180 * t) * (Math.PI / 180)) * R]);
const tooth: Vec3 = [10.4, 3.4, 3.6];

export default defineModule({
  name: "zip-track",
  title: "Zip track",
  concept: "A zip fastener sewn into a ring: every tooth is a link of the track, and the slider hangs on the outside.",
  fits: ["tank-wheel"],
  size: "M",
  palette: { side: "@main", hub: "@accent", tooth: { color: "#7f868f", finish: "metal" }, dark: { color: "#1d2027", finish: "matte" } },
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
    { name: "tooth", shape: "box", color: "tooth", size: tooth, pos: [5, 1.7, -END], chamfer: 0.5, copies: { n: 8, step: [0, 0, 5.43] } },
    { name: "toothtop", shape: "box", color: "tooth", size: tooth, pos: [5, 19.3, -END], chamfer: 0.5, copies: { n: 8, step: [0, 0, 5.43] } },
    ...[1, -1].map((s) => ({
      name: s > 0 ? "toothfront" : "toothrear",
      shape: "box" as const,
      color: "tooth" as const,
      size: tooth,
      pos: [5, MID + 8.8 * Math.cos(Math.PI / 6), s * (END + 8.8 * Math.sin(Math.PI / 6))] as Vec3,
      rot: [s * 30, 0, 0] as Vec3,
      chamfer: 0.5,
      copies: { n: 5, orbit: [s * 30, 0, 0] as Vec3, orbitAt: [5, MID, s * END] as Vec3 },
    })),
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
