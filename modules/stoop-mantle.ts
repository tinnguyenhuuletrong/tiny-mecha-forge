import { BoxGeometry } from "three";
import { defineModule, free, inlay, put } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { feather, hawk } from "../parts/stoop.ts";

const hood = hawk([
  { y: 6.6, z: -12, w: 4, h: 3.4, a: 20 },
  { y: 6.6, z: -7, w: 12, h: 10.6, a: 14 },
  { y: 7.6, z: 0, w: 16.8, h: 15, a: 4 },
  { y: 8.6, z: 10, w: 16.8, h: 15, a: -8 },
  { y: 7.4, z: 17, w: 14, h: 12, a: -25 },
]);

// A little ahead of the socket, so that the plumes stay clear of the wings when the arm goes up.
const FWD: Vec3 = [0, 0, 1.7];

export default defineModule({
  name: "stoop-mantle",
  title: "Stoop mantle",
  concept: "A hooded falcon riding on each shoulder: armour above, and in its throat a short gun that fires when it screams.",
  fits: ["shoulder"],
  size: "L",
  muzzles: [[0, 1.4, 31.7]],
  effects: [{ play: "raptor-screech", on: "shot" }],
  palette: {
    hood: "@main",
    down: "@second",
    hook: "@accent",
    ink: { color: "#22303b", finish: "matte" },
    hot: { color: "#ffc247", finish: "glow" },
  },
  parts: [
    { name: "foot", shape: "box", color: "ink", size: [12, 5, 14], taper: [1, 1.3], chamfer: 1.6, pos: [0, 0.6, 1] },
    { name: "hood", shape: "free", pos: FWD, color: "hood", mesh: free(hood) },
    { name: "stripe", shape: "free", pos: FWD, color: "down", mesh: free(inlay(hood, put(new BoxGeometry(5, 20, 60), [0, 18, 0]))) },
    { name: "eye", shape: "free", pos: FWD, color: "hot", mesh: free(inlay(hood, put(new BoxGeometry(40, 1.8, 9), [0, 8, 11], [14, 0, 0]), 0.4)) },
    {
      name: "beak",
      shape: "free",
      pos: FWD,
      color: "hook",
      mesh: free(
        hawk([
          { y: 7.6, z: 16, w: 12, h: 10.5, a: -25 },
          { y: 6.2, z: 22, w: 9, h: 9, a: -40 },
          { y: 3, z: 27.5, w: 5, h: 6, a: -65 },
          { y: -1.6, z: 29, w: 0.8, h: 1.6, a: -90 },
        ]),
      ),
    },
    { name: "throat", shape: "cyl", color: "ink", r: 2.8, h: 14, axis: "z", sides: 10, pos: [0, 1.4, 18] },
    { name: "spark", shape: "cyl", color: "hot", r: 1.8, h: 1, axis: "z", sides: 10, pos: [0, 1.4, 25.2] },
    {
      name: "plumes",
      shape: "free",
      pos: [0, -4, 1.7],
      color: "down",
      mesh: free([
        { geometry: put(feather(14.4, 7.4, 3), [0, 9, 3], [-26, 90, 0]) },
        { geometry: put(feather(11.6, 6.4, 2.8), [4.6, 8.4, 2], [-34, 66, 0]) },
        { geometry: put(feather(11.6, 6.4, 2.8), [-4.6, 8.4, 2], [-34, 114, 0]) },
      ]),
    },
  ],
});
