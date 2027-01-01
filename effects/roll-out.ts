import { defineEffect } from "../src/forge.ts";

// The moment he jumps to change his form. It stays on the floor and round him, so that his parts are seen while they turn.
export default defineEffect({
  name: "roll-out",
  title: "Roll out",
  concept: "He jumps to change: a ring of his own colour runs away over the floor, and lines of light shoot up round him.",
  duration: 0.5,
  layers: [
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.55,
      from: { shape: "cone", angle: 0 },
      speed: 0.04,
      size: 1.3,
      sizeOverLife: [
        [0, 0.25],
        [0.5, 0.85],
        [1, 1],
      ],
      color: "#39a8ff",
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [0.5, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "lines",
      spawn: { rate: 90, long: 0.3 },
      life: [0.3, 0.55],
      from: { shape: "ring", radius: 0.75 },
      speed: [-0.1, 0.2],
      move: { gravity: -9 },
      size: [0.014, 0.026],
      color: ["#39a8ff", "#d8f4ff"],
      glow: 5,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.14, blend: "add" },
    },
    {
      name: "puffs",
      spawn: { count: 12 },
      life: [0.4, 0.7],
      from: { shape: "ring", radius: 0.35 },
      speed: [1.4, 2.4],
      move: { drag: 3, gravity: -0.4, floor: 0.1 },
      size: [0.14, 0.24],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.6],
      ],
      color: ["#e6edf4", "#b4c2d0"],
      alphaOverLife: [
        [0, 0.6],
        [0.3, 0.4],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-50, 50],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
  ],
});
