import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "star-glare",
  title: "Star glare",
  concept: "The eye lets go of all its light at once.",
  duration: 0.1,
  layers: [
    {
      name: "star",
      spawn: { count: 1 },
      life: 0.18,
      size: 0.62,
      sizeOverLife: [
        [0, 0.5],
        [0.25, 1],
        [1, 0.2],
      ],
      color: "#ff9ad6",
      glow: 2.2,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.35,
      size: 0.9,
      sizeOverLife: [
        [0, 0.2],
        [0.3, 0.7],
        [1, 1],
      ],
      color: "#ff5fc0",
      glow: 1.7,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "rays",
      spawn: { count: 16 },
      life: [0.2, 0.4],
      from: { shape: "cone", radius: 0.1, angle: 50 },
      speed: [3, 6.5],
      move: { drag: 3 },
      size: [0.012, 0.022],
      color: ["#ffd0ee", "#ff3fa8"],
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [0.5, 0.8],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.07, blend: "add" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.35,
      size: 3,
      color: "#ff6ac4",
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
