import { defineModule } from "../src/forge.ts";

// Room for size M on "ship-wing" (wings, sails, fins): x -6 to 6, y -2 to 32, z -24 to 24.
// +y points out of the socket, +z is forward, the origin is the plug.
export default defineModule({
  name: "tentacle-fin",
  title: "Tentacle fin",
  concept: "A tentacle that lifts off the hull and curls at the tip: the fin steers, and its suckers grip the air.",
  fits: ["ship-wing"],
  size: "M",
  palette: { arm: "@main", sucker: "@second", tip: "@accent" },
  parts: [
    {
      name: "arm",
      shape: "tube",
      color: "arm",
      path: [
        [0, 3, 0],
        [0, 10, -2],
        [0, 20, -8],
        [0, 25, -16],
        [0, 20, -21],
        [0, 14, -19],
      ],
      r: [3.6, 2.6, 1],
    },
    {
      name: "sucker",
      shape: "ball",
      color: "sucker",
      size: [2, 2, 1.2],
      pos: [0, 4, 3.4],
      copies: { n: 4, step: [0, 5, -3] },
    },
    { name: "tip", shape: "ball", color: "tip", size: [3, 3, 3], pos: [0, 14, -19] },
  ],
});
