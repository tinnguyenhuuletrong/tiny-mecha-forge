import { defineModule, free } from "../src/forge.ts";
import { talon } from "../parts/heirloom.ts";
import type { Claw } from "../parts/heirloom.ts";

// Drawn from the side ([z, y]) and turned, so that the tip points up the leg and away from it.
const claw: Claw = {
  line: [
    [-6.5, 1],
    [-2, 3.5],
    [3, 5.5],
    [6.6, 11.5],
  ],
  high: [5, 9, 7, 0.4],
  wide: [11, 13, 8.5, 0.6],
};
const UP = { rot: [0, -90, 0] } as const;

export default defineModule({
  name: "nestling-claw",
  title: "Nestling claw",
  concept: "The smallest claw of the giant eagle, strapped to the shin: it kicks, and it holds the ground while the great claw swings.",
  fits: ["shin"],
  size: "L",
  palette: { scale: "@main", horn: "@second", cere: "@accent", ink: { color: "#22303b", finish: "matte" } },
  parts: [
    { name: "foot", shape: "box", color: "ink", size: [9, 4, 8], pos: [1, 0, 0] },
    { name: "scale", shape: "free", color: "scale", ...UP, mesh: free(talon(claw, 0, 0.5, { n: 8 })) },
    { name: "cere", shape: "free", color: "cere", ...UP, mesh: free(talon(claw, 0.44, 0.56, { grow: 0.6, n: 4 })) },
    { name: "horn", shape: "free", color: "horn", ...UP, mesh: free(talon(claw, 0.54, 0.84, { n: 6 })) },
    { name: "tip", shape: "free", color: "ink", ...UP, mesh: free(talon(claw, 0.82, 1, { grow: 0.1, n: 5 })) },
  ],
});
