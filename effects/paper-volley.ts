import { defineEffect } from "../src/forge.ts";

// For the paper sword, when it is the gun of the ship.
export default defineEffect({
  name: "paper-volley",
  title: "Paper volley",
  concept: "The blade flicks, and the sheets on its edge fly off as darts, so flat and so fast that the air shows a white line where they were.",
  duration: 0.07,
  layers: [
    {
      name: "darts",
      spawn: { rate: 70, long: 0.06 },
      life: [0.24, 0.32],
      from: { shape: "cone", radius: 0.04, angle: 3.5 },
      speed: [10, 13],
      size: [0.09, 0.14],
      color: ["#efe8d8", "#f6f0e2"],
      draw: { as: "mesh", mesh: "shard", face: "velocity" },
    },
    {
      name: "cuts",
      spawn: { count: 3 },
      life: [0.18, 0.24],
      from: { shape: "cone", radius: 0.05, angle: 3 },
      speed: [13, 16],
      size: [0.014, 0.022],
      color: "#ffffff",
      glow: 2.2,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.16, blend: "add" },
    },
    {
      name: "flick",
      spawn: { count: 1 },
      life: 0.1,
      space: "local",
      size: 0.42,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0],
      ],
      color: "#f4fbff",
      glow: 2.6,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "scraps",
      spawn: { count: 9 },
      life: [0.6, 1.1],
      from: { shape: "cone", radius: 0.05, angle: 45 },
      speed: [1, 4],
      move: { gravity: 2.4, drag: 3, wave: { size: 0.05, speed: 2 }, floor: 0.01 },
      size: [0.03, 0.06],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#efe8d8", "@accent"],
      angle: [0, 360],
      spin: [-400, 400],
      draw: { as: "mesh", mesh: "card" },
    },
  ],
});
