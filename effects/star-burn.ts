import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "star-burn",
  title: "Star burn",
  concept: "What pushes a ship that grew: two short tongues of pink fire, and a few sparks that they lose.",
  duration: 3,
  layers: [
    {
      name: "tongue",
      spawn: { rate: 26, long: 2.98 },
      life: [0.16, 0.26],
      from: { shape: "cone", radius: 0.02, angle: 5 },
      speed: [1.1, 1.7],
      size: [0.06, 0.085],
      sizeOverLife: [
        [0, 1],
        [0.4, 0.75],
        [1, 0.1],
      ],
      color: ["#ff8ad2", "#c03cff"],
      glow: 2.1,
      alphaOverLife: [
        [0, 1],
        [0.6, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
    {
      name: "sparks",
      spawn: { rate: 4, long: 2.9 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.03, angle: 16 },
      speed: [0.8, 1.6],
      move: { gravity: 1.5 },
      size: [0.008, 0.014],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#ffc2ea", "#ff5fd0"],
      glow: 2.6,
      draw: { as: "trail", long: 0.05, blend: "add" },
    },
  ],
});
