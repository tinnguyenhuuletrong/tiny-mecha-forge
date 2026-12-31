import { defineModule } from "../src/forge.ts";
import type { Vec2 } from "../src/forge.ts";

/** One slice of the wing, from `a` to `b` out along it. The front edge runs back a little, the rear edge is straight. */
const slice = (a: number, b: number): Vec2[] => [
  [14 - a * 0.22, a],
  [14 - b * 0.22, b],
  [-12 + b * 0.04, b],
  [-12 + a * 0.04, a],
];
const flat = { shape: "plate", rot: [0, -90, 0] } as const;

export default defineModule({
  name: "plain-wing",
  title: "Plain wing",
  concept: "The wing of a wooden toy plane: one flat board with a white stripe near the tip.",
  fits: ["ship-wing"],
  size: "L",
  palette: { board: "@main", stripe: "@accent", dark: { color: "#20242e", finish: "matte" } },
  parts: [
    { name: "root", shape: "box", color: "dark", size: [6, 6, 20], chamfer: 1.4, pos: [0, 1, 0] },
    { ...flat, name: "board", color: "board", outline: slice(0, 26), depth: 4.4, bevel: 0.8 },
    { ...flat, name: "stripe", color: "stripe", outline: slice(25.6, 32), depth: 4.8, bevel: 0.8 },
    { ...flat, name: "tip", color: "board", outline: slice(31.6, 42), depth: 4.4, bevel: 0.8 },
  ],
});
