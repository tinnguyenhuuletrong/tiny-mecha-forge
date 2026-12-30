import { defineModule } from "../src/forge.ts";

// Room for size M on "tank-plate" (a front plate, a plow, a bumper): x -16 to 16, y -2 to 9, z -12 to 12.
// +y points out of the socket, to the front, +z is up, the origin is the plug.
export default defineModule({
  name: "tentacle-plow",
  title: "Tentacle plow",
  concept: "Three tentacles spread across the front, curled at the tips to scoop up whatever is in the way.",
  fits: ["tank-plate"],
  size: "M",
  palette: { bar: "@main", arm: "@second", tip: "@accent", dark: { color: "#24272e", finish: "matte" } },
  parts: [
    { name: "bar", shape: "box", color: "bar", size: [28, 3, 5], pos: [0, 1, 0], chamfer: 1 },
    {
      name: "arm",
      shape: "tube",
      color: "arm",
      path: [
        [0, 0, 0],
        [0, 3, 0],
        [0, 7, 1],
        [0, 8, 4],
        [0, 5, 6],
        [0, 3, 4],
      ],
      r: [2.4, 2, 0.9],
      pos: [-9, 0, 0],
      copies: { n: 3, step: [9, 0, 0] },
    },
    { name: "tip", shape: "ball", color: "tip", size: [2.6, 2.6, 2.6], pos: [-9, 3, 4], copies: { n: 3, step: [9, 0, 0] } },
  ],
});
