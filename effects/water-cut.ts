import { defineEffect } from "../src/forge.ts";

// The edge is the outer half of the bill, so the crescent leaves his face open.
export default defineEffect({
  name: "water-cut",
  title: "Water cut",
  concept: "The bill cuts and the sea follows it: a crescent of water stands where the blade went, with a white lip, and drops fly off it.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "water",
      spawn: { rate: 900 },
      life: 0.24,
      move: { inherit: 0.03 },
      size: 0.2,
      sizeOverLife: [
        [0, 1],
        [1, 0.5],
      ],
      color: ["#f2feff", "#0f86f5"],
      alphaOverLife: [
        [0, 1],
        [0.5, 0.85],
        [1, 0],
      ],
      glow: 1.5,
      draw: { as: "ribbon" },
    },
    {
      name: "drops",
      spawn: { rate: 140 },
      life: [0.3, 0.6],
      from: { shape: "box", size: [0.05, 0.05, 0.3] },
      speed: [0.3, 1.4],
      move: { inherit: 0.16, drag: 1.5, gravity: 7, floor: 0.02 },
      size: [0.022, 0.045],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#ffffff", "#40d8ff"],
      glow: 1.5,
      draw: { as: "sprite", look: "disc" },
    },
    {
      name: "glints",
      spawn: { rate: 30 },
      life: [0.1, 0.18],
      from: { shape: "box", size: [0.02, 0.02, 0.3] },
      size: [0.08, 0.14],
      sizeOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0],
      ],
      color: "#e8fcff",
      glow: 2.6,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
  ],
});
