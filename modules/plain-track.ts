import { defineModule, range } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";

// The belt runs round two half circles, 20u ahead of and behind the middle.
const END = 20,
  R = 7.6,
  turn = (at: number, from: number) =>
    range(7, (_, t): Vec2 => {
      const a = ((from + 180 * t) * Math.PI) / 180;
      return [at + Math.cos(a) * R, Math.sin(a) * R];
    });

export default defineModule({
  name: "plain-track",
  title: "Plain track",
  concept: "A bicycle chain made for giants: a plain dark belt round three big wheels.",
  fits: ["tank-wheel"],
  size: "M",
  palette: { dark: { color: "#20242e", finish: "matte" }, steel: { color: "#77808c", finish: "metal" } },
  parts: [
    {
      name: "belt",
      shape: "plate",
      color: "dark",
      outline: [...turn(END, -90), ...turn(-END, 90)],
      depth: 11,
      bevel: 0.8,
      rot: [0, 90, 0],
      pos: [4.6, 8.4, 0],
    },
    { name: "cleat", shape: "box", color: "steel", size: [11.6, 2, 3], chamfer: 0.4, pos: [4.6, 1.2, -END], copies: { n: 6, step: [0, 0, 8] } },
    {
      name: "wheel",
      shape: "cyl",
      color: "steel",
      axis: "x",
      r: 5,
      h: 2.4,
      sides: 8,
      pos: [10.4, 8.4, -END],
      bevel: 0.6,
      copies: { n: 3, step: [0, 0, END] },
    },
  ],
});
