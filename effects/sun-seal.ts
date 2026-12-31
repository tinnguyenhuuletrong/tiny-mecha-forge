import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "sun-seal",
  title: "Sun seal",
  concept: "He comes down and stamps his seal into the sand: a gold ring runs over the floor and sand leaps up.",
  duration: 0.05,
  layers: [
    // Points up, on the ground under him.
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.45,
      size: 1.3,
      sizeOverLife: [
        [0, 0.3],
        [0.4, 0.8],
        [1, 1],
      ],
      color: "#ffc000",
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 2.4,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "dust",
      spawn: { count: 22 },
      life: [0.4, 0.8],
      from: { shape: "ring", radius: 0.35 },
      speed: [1.4, 2.6],
      move: { drag: 4, gravity: -0.3, floor: 0.1 },
      size: [0.11, 0.2],
      sizeOverLife: [
        [0, 0.4],
        [0.3, 1],
        [1, 1.4],
      ],
      color: ["#ffe8b0", "#e8c070"],
      alphaOverLife: [
        [0, 0.7],
        [0.5, 0.45],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "sand",
      spawn: { count: 50 },
      life: [0.35, 0.65],
      from: { shape: "cone", radius: 0.55, angle: 45 },
      speed: [1.6, 3.4],
      move: { gravity: 9.8, floor: 0.02 },
      size: [0.014, 0.028],
      color: ["#ffd860", "#ffb000"],
      glow: 2,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
