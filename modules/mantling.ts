import { defineModule, free } from "../src/forge.ts";
import { talon } from "../parts/hood.ts";

// z runs out to the side, y is up, x is front and back.
const hood = talon({
  path: [
    [-7, 5],
    [2, 10],
    [14, 13.4],
    [25, 12.6],
    [30.4, 2],
  ],
  wide: [5, 7.4, 8, 6.6, 0.6],
  tall: [4, 7, 7.6, 6.2, 0.6],
  n: 14,
});
// A second, shorter claw shows under the first, as the lower row of feathers does on a wing.
const under = talon({
  path: [
    [-4, 4],
    [6, 5.6],
    [15, 5],
    [23.5, -1.4],
  ],
  wide: [5, 6.8, 5.8, 0.5],
  tall: [3, 4.6, 4.2, 0.5],
  n: 10,
});

export default defineModule({
  name: "mantling",
  title: "Mantling pauldron",
  concept: "A falcon mantles when it arches its wings over what it has caught: two hooked claws, one above the other, arched over each arm.",
  fits: ["shoulder"],
  size: "L",
  palette: {
    shell: "@main",
    claw: "@second",
    gold: "@accent",
    ink: { color: "#22303b", finish: "matte" },
  },
  parts: [
    { name: "foot", shape: "box", color: "ink", size: [9, 9, 14], pos: [0, 3, 0] },
    { name: "root", shape: "free", color: "ink", mesh: free(hood.slice(0, 0.24, 1, -1, 0, 1)) },
    { name: "hood", shape: "free", color: "shell", mesh: free(hood.slice(0.14, 0.44, 1, -1, 0, 1.1)) },
    { name: "hook", shape: "free", color: "gold", mesh: free(hood.slice(0.64, 1)) },
    { name: "hood2", shape: "free", color: "shell", mesh: free(hood.slice(0.38, 0.72, 1, -1, 0, 1)) },
    { name: "gill", shape: "free", color: "ink", mesh: free(hood.slice(0.5, 0.55, 0.5, -0.6, 1)) },
    { name: "gill2", shape: "free", color: "ink", mesh: free(hood.slice(0.6, 0.65, 0.5, -0.6, 1.2)) },
    { name: "under", shape: "free", color: "claw", mesh: free(under.slice(0, 0.62, 1, -1, 0, 0.7)) },
    { name: "undertip", shape: "free", color: "claw", mesh: free(under.slice(0.54, 1)) },
  ],
});
