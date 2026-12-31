import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "clang",
  title: "Clang",
  concept: "Metal on metal: one white star, a ring, and a handful of sparks that fall.",
  duration: 0.05,
  layers: [
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.18,
      size: 0.5,
      sizeOverLife: [
        [0, 0.2],
        [1, 1],
      ],
      color: "#ffe9b8",
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "sprite", look: "ring", blend: "add" },
    },
    {
      name: "star",
      spawn: { count: 1 },
      life: 0.09,
      size: 0.42,
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 0],
      ],
      angle: [0, 360],
      color: "#fff2cc",
      glow: 4,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "sparks",
      spawn: { count: 26 },
      life: [0.25, 0.6],
      from: { shape: "cone", angle: 70 },
      speed: [2, 7],
      move: { gravity: 9.8, drag: 1.5, floor: 0.02 },
      size: [0.012, 0.024],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#fff0b8", "#ff8a2e"],
      glow: 6,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.12,
      size: 2,
      color: "#ffd9a0",
      glow: 4,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
