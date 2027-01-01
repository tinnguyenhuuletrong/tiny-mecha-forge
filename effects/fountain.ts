import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "fountain",
  title: "Fountain",
  concept: "A ring of gold fire goes up round him and rains down on his shoulders: each spark lands on him, bounces and rolls off.",
  duration: 2.4,
  layers: [
    {
      name: "rain",
      spawn: { rate: 180 },
      life: [2, 2.8],
      from: { shape: "cone", radius: 1.05, fill: "surface", angle: 16 },
      speed: [4.5, 7],
      move: { gravity: 9.8, drag: 0.25, floor: 0.01 },
      size: [0.004, 0.009],
      color: ["#ffd98a", "#ff9a2e"],
      glow: 3.5,
      colorOverLife: [
        [0, "#ffffff"],
        [0.6, "#ffc890"],
        [1, "#ff5a30"],
      ],
      alphaOverLife: [
        [0, 0],
        [0.05, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "soft", blend: "add", soft: 0 },
      extra: { sim: { many: 100, bounce: 0.35, grip: 0.12, curl: { push: 2.5, wide: 1.2 } } },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 3,
      size: 4,
      color: "#ffb04a",
      glow: 2.5,
      alphaOverLife: [
        [0, 0],
        [0.1, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
