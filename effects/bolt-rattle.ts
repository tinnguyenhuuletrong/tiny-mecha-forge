import { defineEffect } from "../src/forge.ts";

// He takes a blow. In front of the chest and low, so that the face stays free.
export default defineEffect({
  name: "bolt-rattle",
  title: "Bolt rattle",
  concept: "A blow shakes the old machine: a few bolts jump, flakes of mud drop off, and a squirt of black oil.",
  duration: 0.05,
  layers: [
    {
      name: "mud",
      spawn: { count: 7 },
      life: [0.3, 0.55],
      from: { shape: "sphere", radius: 0.15 },
      speed: [0.8, 2],
      move: { drag: 3 },
      size: [0.1, 0.16],
      sizeOverLife: [[0, 0.4], [1, 1.5]], // prettier-ignore
      color: ["#a58a66", "#7a5f43"],
      alphaOverLife: [[0, 0.8], [1, 0]], // prettier-ignore
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "flakes",
      spawn: { count: 10 },
      life: [0.5, 0.8],
      from: { shape: "cone", radius: 0.12, angle: 60 },
      speed: [1.4, 3.2],
      move: { gravity: 9.8, drag: 0.6, floor: 0.02 },
      size: [0.02, 0.045],
      color: ["#6b4a2f", "#3d2a1c"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "bolts",
      spawn: { count: 6 },
      life: [0.6, 0.9],
      from: { shape: "cone", radius: 0.1, angle: 55 },
      speed: [2, 4],
      move: { gravity: 9.8, drag: 0.3, floor: 0.03 },
      size: [0.024, 0.034],
      color: ["#c3cad1", "#8a929a"],
      angle: [0, 360],
      spin: [-900, 900],
      draw: { as: "mesh", mesh: "box" },
    },
    {
      name: "oil",
      spawn: { count: 12 },
      life: [0.35, 0.6],
      from: { shape: "cone", radius: 0.04, angle: 28 },
      speed: [2, 4],
      move: { gravity: 9.8, drag: 0.6, floor: 0.02 },
      size: [0.018, 0.032],
      color: ["#1c1713", "#3a2a18"],
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.012 },
    },
  ],
});
