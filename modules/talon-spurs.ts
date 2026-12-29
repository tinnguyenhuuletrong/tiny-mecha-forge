import { defineModule, free } from "../src/forge.ts";
import { talon } from "../parts/talon.ts";

// From the side: it leaves the leg at the front, lies along the shin and hooks away behind.
const spur = talon(
  [
    [7.5, 0],
    [5, 4.6],
    [-1, 6.6],
    [-9.4, 5.4],
  ],
  (t) => 7.6 * (1 - t ** 1.8) + 0.3,
  (t) => 5 * (1 - t ** 1.8) + 0.3,
);

export default defineModule({
  name: "talon-spurs",
  title: "Talon spurs",
  concept: "The falcon's back toe, worn on the shin so that a heavy bird can brake.",
  fits: ["shin"],
  size: "L",
  palette: { shell: "@main", pale: "@second", toe: "@accent", ink: { color: "#1b2731", finish: "armor" } },
  parts: [
    { name: "foot", shape: "box", color: "pale", size: [9, 4, 12], chamfer: 1.4, pos: [0, 0.6, 0] },
    {
      name: "spur",
      shape: "free",
      color: "shell",
      pos: [1, 0, 0],
      mesh: free([{ geometry: spur(0.1, 0.68) }, { geometry: spur(0.65, 1, -1, 1, 0.18), color: "ink" }]),
    },
    { name: "knuckle", shape: "free", color: "toe", pos: [1, 0, 0], mesh: free(spur(0, 0.2, -1, 1, 0.5)) },
  ],
});
