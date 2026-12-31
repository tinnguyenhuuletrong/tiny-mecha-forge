import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "bow-wave",
  title: "Bow wave",
  concept: "When he leaps ahead the air parts like water at his bill: cones of spray fly back past him.",
  duration: 0.9,
  loop: true,
  layers: [
    // At the nose, pointing ahead: speeds are negative, so all of it goes back.
    {
      name: "cone",
      spawn: { rate: 9 },
      life: 0.3,
      from: { shape: "box", size: [0, 0, 0] },
      speed: -3.5,
      size: 0.85,
      sizeOverLife: [
        [0, 0.15],
        [1, 1],
      ],
      color: "#9fefff",
      alphaOverLife: [
        [0, 0.8],
        [1, 0],
      ],
      glow: 1.4,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "streaks",
      spawn: { rate: 70 },
      life: [0.18, 0.3],
      from: { shape: "ring", radius: 0.55 },
      speed: 0.5,
      move: { wind: [0, 0, -40], drag: 2 },
      size: [0.02, 0.032],
      color: ["#ffffff", "#5fd4ff"],
      alphaOverLife: [
        [0, 0],
        [0.3, 1],
        [1, 0],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.12 },
    },
  ],
});
