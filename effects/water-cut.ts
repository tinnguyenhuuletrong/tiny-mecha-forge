import { defineEffect } from "../src/forge.ts";

// The box lies along the outer half of the bill (+z), so the crescent is a band that leaves his face open. Every birth
// stays near where the blade was; a little of its speed lays each disc along the arc, so the band fades whole.
export default defineEffect({
  name: "water-cut",
  title: "Water cut",
  concept: "The bill cuts and the sea follows it: a crescent of water stands where the blade went, with a white lip, and drops fly off it.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "deep",
      spawn: { rate: 600 },
      life: [0.18, 0.22],
      from: { shape: "box", size: [0.01, 0.01, 0.3] },
      move: { inherit: 0.04 },
      size: 0.085,
      sizeOverLife: [
        [0, 1],
        [1, 0.65],
      ],
      color: "#1466e0",
      alphaOverLife: [
        [0, 0.85],
        [0.45, 0.85],
        [1, 0],
      ],
      glow: 1.3,
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.14 },
    },
    {
      name: "mid",
      spawn: { rate: 600 },
      life: [0.2, 0.25],
      from: { shape: "box", size: [0.01, 0.01, 0.16] },
      move: { inherit: 0.04 },
      size: 0.095,
      sizeOverLife: [
        [0, 1],
        [1, 0.65],
      ],
      color: "#19b4ff",
      alphaOverLife: [
        [0, 0.85],
        [0.45, 0.85],
        [1, 0],
      ],
      glow: 1.3,
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.14 },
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
