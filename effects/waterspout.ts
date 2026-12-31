import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "waterspout",
  title: "Waterspout",
  concept: "The salute calls up the sea: a spout winds round him while the fencer becomes the fish.",
  duration: 1.1,
  layers: [
    // Points up, from the ground. It winds round him and stays clear of him.
    {
      name: "strands",
      spawn: { rate: 40 },
      life: [0.6, 0.9],
      from: { shape: "ring", radius: 1.15 },
      move: { orbit: 330, gravity: -6 },
      size: [0.045, 0.085],
      color: ["#2f9fff", "#9fefff"],
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      glow: 1.6,
      draw: { as: "trail", long: 0.24, blend: "add" },
    },
    {
      name: "drops",
      spawn: { rate: 60 },
      life: [0.5, 0.9],
      from: { shape: "ring", radius: 1.2 },
      move: { orbit: 240, gravity: -5 },
      size: [0.014, 0.03],
      color: ["#ffffff", "#5fd4ff"],
      glow: 1.5,
      draw: { as: "sprite", look: "disc" },
    },
    {
      name: "base",
      spawn: { rate: 5 },
      life: 0.6,
      size: 1.35,
      sizeOverLife: [
        [0, 0.6],
        [1, 1],
      ],
      color: "#7fe9ff",
      alphaOverLife: [
        [0, 0],
        [0.3, 0.8],
        [1, 0],
      ],
      glow: 1.5,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
  ],
});
