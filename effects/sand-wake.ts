import { defineEffect } from "../src/forge.ts";

// One on each foot.
export default defineEffect({
  name: "sand-wake",
  title: "Sand wake",
  concept: "Golden desert sand kicked from under his sandals, as if the tomb floor came with him.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "dust",
      spawn: { rate: 22 },
      life: [0.3, 0.55],
      from: { shape: "cone", radius: 0.06, angle: 35 },
      speed: [0.8, 1.6],
      move: { drag: 3, gravity: -0.3, floor: 0.07 },
      size: [0.06, 0.11],
      sizeOverLife: [
        [0, 0.4],
        [0.4, 1],
        [1, 1.5],
      ],
      color: ["#ffe8b0", "#f0c060"],
      alphaOverLife: [
        [0, 0],
        [0.15, 0.5],
        [1, 0],
      ],
      glow: 1.4,
      draw: { as: "sprite", look: "soft", soft: 0.12 },
    },
    {
      name: "grains",
      spawn: { rate: 90 },
      life: [0.25, 0.55],
      from: { shape: "cone", radius: 0.12, angle: 50 },
      speed: [1, 2.8],
      move: { gravity: 6, drag: 1, floor: 0.02 },
      size: [0.01, 0.022],
      color: ["#ffd860", "#ffb000"],
      glow: 2,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
