import { BoxGeometry } from "three";
import { defineModule, free, inlay, put } from "../src/forge.ts";
import { feather, hawk } from "../parts/stoop.ts";

const hood = hawk([
  { y: 3, z: -6, w: 8, h: 6, a: 14 },
  { y: 3.6, z: -1, w: 13, h: 9.6, a: 4 },
  { y: 3.4, z: 4, w: 11, h: 8.6, a: -20 },
]);

export default defineModule({
  name: "stoop-spur",
  title: "Stoop spur",
  concept: "The smallest falcon of the set, perched on the shin: its beak guards the front, its tail feather catches whoever stands behind.",
  fits: ["shin"],
  size: "L",
  palette: { hood: "@main", down: "@second", hook: "@accent", ink: { color: "#22303b", finish: "matte" }, hot: { color: "#ffc247", finish: "glow" } },
  parts: [
    { name: "foot", shape: "box", color: "ink", size: [9, 4, 9], chamfer: 1, pos: [0, 0.4, -1] },
    { name: "hood", shape: "free", color: "hood", mesh: free(hood) },
    { name: "stripe", shape: "free", color: "down", mesh: free(inlay(hood, put(new BoxGeometry(3.6, 20, 40), [0, 13, 0]))) },
    {
      name: "beak",
      shape: "free",
      color: "hook",
      mesh: free(
        hawk([
          { y: 3.4, z: 3.4, w: 9.4, h: 7.4, a: -20 },
          { y: 2, z: 7.4, w: 6, h: 5.4, a: -45 },
          { y: -1.4, z: 9.6, w: 0.8, h: 1.2, a: -75 },
        ]),
      ),
    },
    { name: "plume", shape: "free", color: "down", mesh: free(put(feather(8, 5, 2.4), [0, 5, -2], [-56, 90, 0])) },
  ],
});
