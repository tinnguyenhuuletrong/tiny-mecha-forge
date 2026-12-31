import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "needle",
  title: "Riposte",
  concept: "The thrust that gives him his name: the air breaks in rings round the bill and a thin white line goes on past it.",
  duration: 0.14,
  loop: true,
  layers: [
    // +z is along the bill, at its tip.
    {
      name: "line",
      spawn: { rate: 260 },
      life: [0.09, 0.15],
      from: { shape: "cone", radius: 0.015, angle: 2 },
      speed: [5, 8],
      move: { drag: 7, inherit: 0.15 },
      size: [0.028, 0.042],
      color: ["#ffffff", "#9fefff"],
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 2.6,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.16 },
    },
    {
      name: "cone",
      spawn: { rate: 22 },
      life: 0.22,
      space: "world",
      size: 0.3,
      sizeOverLife: [
        [0, 0.25],
        [1, 1],
      ],
      color: "#9fefff",
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      glow: 1.6,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
  ],
});
