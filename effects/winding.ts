import { defineEffect } from "../src/forge.ts";

// They run the way it points: up when he becomes a ship, down when he becomes a hare again.
export default defineEffect({
  name: "winding",
  title: "Winding",
  concept: "Threads of moonlight wind round him while he folds, like silk round a spool: up into the ship, down into the hare.",
  duration: 0.8,
  layers: [
    {
      name: "threads",
      spawn: { rate: 36 },
      life: [0.7, 0.95],
      from: { shape: "cone", radius: 1, angle: 0, fill: "surface" },
      speed: [2, 3],
      move: { orbit: 300 },
      size: [0.018, 0.036],
      color: ["#ffc93c", "#fff0c4"],
      glow: 2,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [0.7, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.2, blend: "add" },
    },
  ],
});
