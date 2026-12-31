import { defineEffect } from "../src/forge.ts";

// In the middle of the body, pointing up, when he leaves the ground. The steam goes out flat to all sides, so the robot stays free.
export default defineEffect({
  name: "ram-hiss",
  title: "Hydraulic hiss",
  concept: "Every ram lets go at once: flat jets of white steam shoot out on all sides, and warm drops of hydraulic oil fall in a ring.",
  duration: 0.12,
  layers: [
    {
      name: "jets",
      spawn: { count: 32 },
      life: [0.3, 0.6],
      from: { shape: "ring", radius: 0.45, even: true },
      speed: [2.4, 4.6],
      move: { drag: 3.4, gravity: -0.3 },
      size: [0.09, 0.16],
      sizeOverLife: [[0, 0.4], [1, 1.8]], // prettier-ignore
      color: ["#ffffff", "#ece8e0"],
      alphaOverLife: [[0, 0.95], [0.5, 0.65], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "oil",
      spawn: { count: 26 },
      life: [0.45, 0.8],
      from: { shape: "ring", radius: 0.4 },
      speed: [1.4, 3.6],
      move: { gravity: 9.8, drag: 0.8, floor: 0.02 },
      size: [0.018, 0.034],
      color: ["#c98a2a", "#2a2018"],
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.012 },
    },
  ],
});
