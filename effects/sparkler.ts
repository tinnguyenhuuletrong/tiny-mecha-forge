import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "sparkler",
  title: "Sparkler",
  concept: "The stick that children hold at New Year: gold sparks that crackle and fall.",
  duration: 0.4,
  loop: true,
  layers: [
    {
      name: "sparks",
      spawn: { rate: 90 },
      life: [0.2, 0.5],
      from: { shape: "cone", radius: 0.05, angle: 32 },
      speed: [2.5, 6],
      move: { gravity: 6, drag: 2.5, inherit: 0.3, floor: 0.02 },
      size: [0.012, 0.022],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#ffe9a8", "#ff9a2e"],
      glow: 6,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
    {
      name: "stars",
      spawn: { rate: 20 },
      life: [0.1, 0.25],
      from: { shape: "cone", radius: 0.08, angle: 40 },
      speed: [2, 5],
      move: { drag: 2 },
      size: [0.04, 0.09],
      sizeOverLife: [
        [0, 0],
        [0.3, 1],
        [1, 0],
      ],
      angle: [0, 360],
      color: ["#fff2cc", "#ff7fae"],
      glow: 3,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
  ],
});
