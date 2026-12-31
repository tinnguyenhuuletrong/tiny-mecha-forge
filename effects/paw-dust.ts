import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "paw-dust",
  title: "Paw dust",
  concept: "Each long hind paw flicks up a little pale dust that hangs in the air behind him.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "puffs",
      spawn: { rate: 24 },
      life: [0.3, 0.55],
      from: { shape: "cone", radius: 0.08, angle: 30 },
      speed: [0.6, 1.4],
      move: { drag: 3, inherit: 0.1, floor: 0.06 },
      size: [0.06, 0.12],
      sizeOverLife: [
        [0, 0.4],
        [0.3, 1],
        [1, 1.5],
      ],
      color: ["@main", "#cfcad6"],
      alphaOverLife: [
        [0, 0.75],
        [0.5, 0.45],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke", soft: 0.08 },
    },
    {
      name: "grit",
      spawn: { rate: 24 },
      life: [0.4, 0.8],
      from: { shape: "cone", radius: 0.08, angle: 35 },
      speed: [0.6, 1.8],
      move: { gravity: 1.6, drag: 1, floor: 0.02 },
      size: [0.01, 0.022],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["@main", "#8f8c9c"],
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
