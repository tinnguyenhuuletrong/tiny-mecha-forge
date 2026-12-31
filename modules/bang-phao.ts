import { defineModule, each, range } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// Room for size L on "ship-side-gun" (guns 2 and 3, under each side): x -9 to 9, y -2 to 16, z -16 to 38.
// +y points out of the socket, +z is forward, the origin is the plug.
const Y = 7;
const onRing = (deg: number, r: number, z: number): Vec3 => [Math.cos((deg * Math.PI) / 180) * r, Y + Math.sin((deg * Math.PI) / 180) * r, z];
// Seven tubes: one in the middle, six round it.
const seven = (z: number): Vec3[] => [[0, Y, z + 1.4], ...range(6, (i) => onRing(i * 60, 5.2, z))];

export default defineModule({
  name: "bang-phao",
  title: "Băng pháo",
  concept:
    "A string of firecrackers that chases the bad luck away. Seven big ones are tied together in front and shoot; the small ones hang behind on the cord and wait for their turn.",
  fits: ["ship-side-gun"],
  size: "L",
  muzzles: [[0, Y, 35]],
  effects: [{ play: "phao-no", on: "shot" }],
  palette: {
    paper: { color: "#e0200f", finish: "gloss" },
    deep: { color: "#ee6d93", finish: "armor" },
    gold: "@accent",
    cord: "@second",
    dark: { color: "#1a0f12", finish: "matte" },
    spark: { color: "#fff0a8", finish: "glow" },
  },
  parts: [
    { name: "hook", shape: "box", color: "gold", size: [5, 7, 9], chamfer: 1.2, pos: [0, 1.6, 9] },
    // the seven big ones
    ...each(seven(22.4), (pos, i) => ({
      name: `big${i}`,
      shape: "cyl" as const,
      color: "paper" as const,
      r: 2.75,
      h: 22,
      axis: "z" as const,
      sides: 16,
      bevel: 0.4,
      pos,
    })),
    ...each(seven(33), (pos, i) => ({
      name: `mouth${i}`,
      shape: "ring" as const,
      color: "gold" as const,
      r: 2.2,
      thick: 1.1,
      axis: "z" as const,
      pos,
    })),
    ...each(seven(33.1), (pos, i) => ({
      name: `bore${i}`,
      shape: "cyl" as const,
      color: i ? ("dark" as const) : ("spark" as const),
      r: 1.9,
      h: 1,
      axis: "z" as const,
      sides: 14,
      pos,
    })),
    {
      name: "band",
      shape: "cyl",
      color: "gold",
      r: 8.3,
      h: 3,
      axis: "z",
      sides: 24,
      bevel: 0.5,
      pos: [0, Y, 15],
      copies: { n: 2, step: [0, 0, 12] },
    },
    // the string behind them
    { name: "cord", shape: "cyl", color: "cord", r: 1.4, h: 28, axis: "z", sides: 8, pos: [0, Y, -1.4] },
    ...range(20, (i) => {
      const row = Math.floor(i / 5),
        deg = (i % 5) * 72 + row * 36,
        a = (deg * Math.PI) / 180;
      return {
        name: `small${i}`,
        shape: "cyl" as const,
        color: row % 2 ? ("deep" as const) : ("paper" as const),
        r: 1.8,
        h: 9,
        axis: "z" as const,
        sides: 10,
        bevel: 0.3,
        pos: onRing(deg, 4, 7.6 - row * 5.8),
        rot: [Math.sin(a) * 26, -Math.cos(a) * 26, 0] as Vec3,
      };
    }),
  ],
});
