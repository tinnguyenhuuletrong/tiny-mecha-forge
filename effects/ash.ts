import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "ash",
  title: "To ash",
  concept: "He burns away from the top down, and what he was made of drifts off as flakes in his own colours.",
  duration: 1.8,
  extra: {
    sweep: {
      path: [
        [0, 1.15],
        [1, -0.1],
      ],
      wide: 0.2,
      color: "#ff3c06",
      glow: 3.2,
    },
  },
  layers: [
    {
      name: "flakes",
      spawn: { rate: 750 },
      life: [0.8, 1.7],
      from: { shape: "cone", angle: 60 },
      speed: [0.1, 0.6],
      move: { drag: 1, gravity: -0.5, wind: [0.9, 0.2, -0.3] },
      size: [0.012, 0.03],
      sizeOverLife: [
        [0, 1],
        [0.5, 0.8],
        [1, 0],
      ],
      colorOverLife: [
        [0, "#ffffff"],
        [0.5, "#8a8a8a"],
        [1, "#2a2a2a"],
      ],
      spin: [-300, 300],
      draw: { as: "mesh", mesh: "card" },
      extra: { from: "sweep", paint: true, swirl: { size: 0.22, wide: 1.3, drift: 0.3 } },
    },
    {
      name: "embers",
      spawn: { rate: 260 },
      life: [0.5, 1.3],
      from: { shape: "cone", angle: 60 },
      speed: [0.1, 0.8],
      move: { drag: 1, gravity: -0.9, wind: [0.7, 0, -0.2] },
      size: [0.007, 0.016],
      color: ["#ffb03a", "#ff4a10"],
      glow: 8,
      alphaOverLife: [
        [0, 1],
        [0.6, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "disc", blend: "add" },
      extra: { from: "sweep", swirl: { size: 0.25, wide: 0.9, drift: 0.6 } },
    },
    {
      name: "heat",
      spawn: { rate: 14 },
      life: [0.5, 0.8],
      move: { gravity: -0.8 },
      size: [0.3, 0.5],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "soft" },
      extra: { from: "sweep", draw: { as: "bend", push: 0.12 }, only: true },
    },
  ],
});
