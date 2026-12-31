import { defineEffect } from "../src/forge.ts";

// When a blow lands, the hot water in his coat flashes into steam, and a few sparks jump. He takes it, and goes on.
export default defineEffect({
  name: "steam-burst",
  title: "Steam burst",
  concept: "A blow lands and the water in his coat flashes to steam: a white puff that bursts out and thins away, with a few hot sparks.",
  duration: 0.05,
  layers: [
    {
      name: "steam",
      spawn: { count: 12 },
      life: [0.5, 0.9],
      from: { shape: "sphere", radius: 0.2 },
      speed: [1, 3],
      move: { drag: 3, gravity: -0.6 },
      size: [0.14, 0.24],
      sizeOverLife: [
        [0, 0.4],
        [0.3, 1],
        [1, 1.6],
      ],
      color: ["#ffffff", "#d6eef8"],
      alphaOverLife: [
        [0, 0.9],
        [0.5, 0.6],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-40, 40],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "sparks",
      spawn: { count: 12 },
      life: [0.3, 0.5],
      from: { shape: "sphere", radius: 0.2 },
      speed: [2, 5],
      move: { gravity: 9.8, drag: 1.5, floor: 0.02 },
      size: [0.012, 0.02],
      color: ["#fff0c0", "#ff8a2e"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
  ],
});
