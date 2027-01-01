import { defineEffect } from "../src/forge.ts";

// Out of the cylinder cock, sideways (+z). Two small puffs every half second, as the piston strokes.
export default defineEffect({
  name: "cylinder-chuff",
  title: "Cylinder chuff",
  concept: "Steam leaks from the cylinder cock at every stroke: two small puffs that puff out sideways and are gone before the next.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "puff",
      spawn: { count: 2 },
      life: [0.5, 0.8],
      from: { shape: "cone", radius: 0.2, angle: 14 },
      speed: [1.2, 2],
      move: { drag: 2.4, gravity: -0.6 },
      size: [0.1, 0.16],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.8],
      ],
      color: ["#f4f2ec", "#cfd5da"],
      alphaOverLife: [
        [0, 0.85],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
  ],
});
