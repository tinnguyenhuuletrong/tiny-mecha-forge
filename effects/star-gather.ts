import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "star-gather",
  title: "Star gather",
  concept: "An eye opens and drinks the light round it. The brighter it gets, the less time you have.",
  duration: 1,
  layers: [
    {
      name: "drops",
      spawn: { rate: 46, long: 0.85 },
      life: [0.22, 0.36],
      from: { shape: "sphere", radius: 0.62, fill: "surface" },
      speed: [-1.9, -1.5],
      size: [0.009, 0.016],
      color: ["#ffd0ee", "#ff3fa8"],
      glow: 3,
      alphaOverLife: [
        [0, 0],
        [0.3, 1],
        [1, 1],
      ],
      draw: { as: "trail", long: 0.07, blend: "add" },
    },
    {
      name: "glare",
      spawn: { count: 1 },
      life: 1,
      size: 0.42,
      sizeOverLife: [
        [0, 0.1],
        [0.5, 0.5],
        [0.9, 1],
        [1, 1.15],
      ],
      color: "#ff6abf",
      glow: 2,
      alphaOverLife: [
        [0, 0],
        [0.3, 0.45],
        [1, 1],
      ],
      space: "local",
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 1,
      size: 2.6,
      color: "#ff4fb4",
      glow: 2.4,
      alphaOverLife: [
        [0, 0],
        [0.5, 0.4],
        [1, 1],
      ],
      draw: { as: "light" },
    },
  ],
});
