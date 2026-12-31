import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "moondust",
  title: "Moon dust",
  concept:
    "Big soft paws come down on the moon: a flat pale ring runs away, and grains and pebbles jump and hang there, because up there they weigh next to nothing.",
  duration: 0.05,
  layers: [
    {
      name: "cloud",
      spawn: { count: 20 },
      life: [0.5, 0.9],
      from: { shape: "ring", radius: 0.35 },
      speed: [1.6, 3],
      move: { drag: 4, floor: 0.08 },
      size: [0.09, 0.16],
      sizeOverLife: [
        [0, 0.4],
        [0.3, 1],
        [1, 1.5],
      ],
      color: ["@main", "#cfcad6"],
      alphaOverLife: [
        [0, 0.8],
        [0.5, 0.5],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-40, 40],
      draw: { as: "sprite", look: "smoke", soft: 0.12 },
    },
    {
      name: "pebbles",
      spawn: { count: 14 },
      life: [0.7, 1.2],
      from: { shape: "cone", radius: 0.5, angle: 40 },
      speed: [0.6, 1.5],
      move: { gravity: 1.6, floor: 0.02 },
      size: [0.014, 0.035],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["@main", "#8f8c9c"],
      angle: [0, 360],
      spin: [-160, 160],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "grains",
      spawn: { count: 14 },
      life: [0.5, 1.1],
      from: { shape: "cone", radius: 0.5, angle: 55 },
      speed: [0.8, 2],
      move: { gravity: 1.6, drag: 1, floor: 0.03 },
      size: [0.012, 0.022],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#fff6dc", "#ffc93c"],
      glow: 1.6,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
