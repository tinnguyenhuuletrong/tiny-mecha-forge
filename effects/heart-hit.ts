import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "heart-hit",
  title: "Heart hit",
  concept: "A shot lands in something soft that glows: it splashes, and the light in it jumps.",
  duration: 0.05,
  layers: [
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.12,
      size: 0.55,
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 0.3],
      ],
      color: "#ffb47a",
      glow: 2.6,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "splash",
      spawn: { count: 12 },
      life: [0.35, 0.6],
      from: { shape: "cone", radius: 0.1, angle: 62 },
      speed: [1.6, 3.8],
      move: { gravity: 9, drag: 0.6, floor: 0.02 },
      size: [0.03, 0.07],
      sizeOverLife: [
        [0, 1],
        [0.6, 0.9],
        [1, 0],
      ],
      color: ["#ff8a5a", "#e0241c"],
      glow: 1.9,
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.22,
      size: 2,
      color: "#ff5a38",
      glow: 2.2,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
