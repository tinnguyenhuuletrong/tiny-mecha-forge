import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "fuse-pop",
  title: "Fuse pop",
  concept: "A small bug full of fire is shot before it can go off: it pops, like a berry.",
  duration: 0.05,
  layers: [
    {
      name: "splash",
      spawn: { count: 10 },
      life: [0.3, 0.55],
      from: { shape: "cone", radius: 0.2, angle: 75 },
      speed: [2, 5],
      move: { gravity: 12, drag: 0.8, floor: 0.02 },
      size: [0.06, 0.13],
      sizeOverLife: [
        [0, 1],
        [0.6, 0.9],
        [1, 0],
      ],
      color: ["#ff9a3a", "#ff4a22"],
      glow: 1.9,
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "puff",
      spawn: { count: 5 },
      life: [0.35, 0.6],
      from: { shape: "ring", radius: 0.2 },
      speed: [0.8, 2],
      move: { drag: 3, gravity: -1 },
      size: [0.2, 0.36],
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 1.3],
      ],
      color: ["#6b3f96", "#3a1d57"],
      alphaOverLife: [
        [0, 0.9],
        [0.5, 0.5],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
  ],
});
