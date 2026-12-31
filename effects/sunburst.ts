import { defineEffect } from "../src/forge.ts";

// Worn on the back, at the sun disc.
export default defineEffect({
  name: "sunburst",
  title: "Sunburst",
  concept: "The duel is won and the sun behind him opens: twelve long rays and a wide ring of light.",
  duration: 10,
  loop: true,
  layers: [
    // "loop" with a long duration, and only "count" layers: it still plays once in the move, but it follows the node it sits on.
    // Without "loop" it would stay where the node was when the move began.
    // All of it lies in the plane of the disc, behind his head.
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.6,
      space: "local",
      size: 1.25,
      sizeOverLife: [
        [0, 0.35],
        [0.4, 0.8],
        [1, 1],
      ],
      color: "#ffc000",
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "rays",
      spawn: { count: 48 },
      life: [0.35, 0.7],
      from: { shape: "ring", radius: 0.5 },
      speed: [1, 3.2],
      move: { drag: 4 },
      space: "local",
      size: [0.03, 0.055],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#ffd000", "#fff0a0"],
      glow: 2.5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.14 },
    },
  ],
});
