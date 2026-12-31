import { defineEffect } from "../src/forge.ts";

// A tortoise on a beach: each step kicks up a puff of sand and a few grains that patter down again.
export default defineEffect({
  name: "sand-step",
  title: "Sand step",
  concept: "Each heavy step on the beach throws up a puff of dry sand and a few grains that patter back down.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "puff",
      spawn: { rate: 12 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.3, angle: 40 },
      speed: [0.6, 1.8],
      move: { drag: 3, gravity: -0.2, floor: 0.05 },
      size: [0.16, 0.24],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.6],
      ],
      color: ["#e6d6a4", "#c9b478"],
      alphaOverLife: [
        [0, 0.7],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-40, 40],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "grains",
      spawn: { rate: 22 },
      life: [0.35, 0.7],
      from: { shape: "cone", radius: 0.2, angle: 50 },
      speed: [1.5, 3.2],
      move: { gravity: 9.8, drag: 0.8, floor: 0.02 },
      size: [0.015, 0.025],
      color: ["#f0e2b4", "#b89f64"],
      draw: { as: "mesh", mesh: "rock", face: "velocity" },
    },
  ],
});
