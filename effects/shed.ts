import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "shed",
  title: "Shed water",
  concept: "The change is done: he shakes the sea off in one bright ring of spray.",
  duration: 0.05,
  layers: [
    // In the middle of the body, pointing up.
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.45,
      space: "local",
      size: 1.9,
      sizeOverLife: [
        [0, 0.3],
        [0.4, 0.8],
        [1, 1],
      ],
      color: "#9fefff",
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis", soft: 0.2 },
    },
    {
      name: "spray",
      spawn: { count: 80 },
      life: [0.3, 0.7],
      from: { shape: "ring", radius: 0.7 },
      speed: [1.6, 3.8],
      move: { gravity: 7, drag: 2 },
      size: [0.018, 0.036],
      color: ["#ffffff", "#3fbfff"],
      glow: 1.5,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.06 },
    },
  ],
});
