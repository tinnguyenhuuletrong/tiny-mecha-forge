import { defineEffect } from "../src/forge.ts";

// The moment before the ray: the palm drinks the light round it.
export default defineEffect({
  name: "hex-gather",
  title: "Hex gather",
  concept: "Green light runs into the palm from all sides, and a seal closes round it: now he means it.",
  duration: 0.34,
  layers: [
    {
      name: "drawn",
      spawn: { rate: 110, long: 0.28 },
      life: [0.14, 0.24],
      from: { shape: "sphere", radius: 0.3, fill: "surface" },
      speed: [-1.9, -1.2],
      space: "local",
      size: [0.014, 0.026],
      color: ["#8dffb8", "#1ed760"],
      glow: 2.6,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.05 },
    },
    {
      name: "seal",
      spawn: { count: 1 },
      life: 0.36,
      space: "local",
      size: 0.5,
      sizeOverLife: [
        [0, 1],
        [0.85, 0.32],
        [1, 0.1],
      ],
      color: "#3cff88",
      alphaOverLife: [
        [0, 0],
        [0.3, 0.8],
        [1, 1],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "core",
      spawn: { count: 1 },
      life: 0.38,
      space: "local",
      size: 0.17,
      sizeOverLife: [
        [0, 0.1],
        [1, 1],
      ],
      color: "#9cffbf",
      glow: 2.2,
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
  ],
});
