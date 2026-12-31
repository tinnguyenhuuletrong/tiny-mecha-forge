import { defineEffect } from "../src/forge.ts";

// Each round lives twice as long as the pause between two, and fades in and out in a straight line: so the sum of them is steady.
// Only a rim and a breath of light, no face: from behind it lies in front of him.
export default defineEffect({
  name: "full-moon",
  title: "Full moon",
  concept: "The old moon in the arms of the new one: a thin bright rim closes the crescent on his back to a whole moon round his ears. He is ready.",
  duration: 0.4,
  loop: true,
  layers: [
    {
      name: "glow",
      spawn: { count: 1 },
      life: 0.8,
      size: 1.3,
      color: "#ffb347",
      alpha: 0.3,
      alphaOverLife: [
        [0, 0],
        [0.5, 1],
        [1, 0],
      ],
      space: "local",
      draw: { as: "sprite", look: "soft", blend: "add", face: "axis" },
    },
    {
      name: "rim",
      spawn: { count: 1 },
      life: 0.8,
      size: 0.86,
      color: "#ffdf8c",
      glow: 1.8,
      alphaOverLife: [
        [0, 0],
        [0.5, 1],
        [1, 0],
      ],
      space: "local",
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "grains",
      spawn: { rate: 16 },
      life: [0.6, 1.1],
      from: { shape: "ring", radius: 0.72 },
      speed: [0, 0.15],
      move: { gravity: -0.4, wave: { size: 0.03, speed: 0.8 } },
      size: [0.014, 0.026],
      sizeOverLife: [
        [0, 0],
        [0.3, 1],
        [1, 0],
      ],
      color: ["#fff6dc", "#ffc93c"],
      glow: 2,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
