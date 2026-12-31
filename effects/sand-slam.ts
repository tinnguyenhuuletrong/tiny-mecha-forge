import { defineEffect } from "../src/forge.ts";

// When he drops onto his track, or a blow lands on the sand: a flat ring of dust runs out over the ground, and shell chips jump.
export default defineEffect({
  name: "sand-slam",
  title: "Sand slam",
  concept: "A heavy drop onto the sand: a flat ring of dust runs out over the beach, and chips of olive shell jump and fall.",
  duration: 0.05,
  layers: [
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.5,
      size: 0.4,
      sizeOverLife: [
        [0, 0.4],
        [1, 2.2],
      ],
      color: "#d8c48e",
      alphaOverLife: [
        [0, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", face: "axis", soft: 0.1 },
    },
    {
      name: "cloud",
      spawn: { count: 14 },
      life: [0.5, 0.9],
      from: { shape: "ring", radius: 0.4 },
      speed: [1.6, 3.2],
      move: { drag: 4, gravity: -0.2, floor: 0.1 },
      size: [0.12, 0.2],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.4],
      ],
      color: ["#e6d6a4", "#b8a06a"],
      alphaOverLife: [
        [0, 0.8],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "chips",
      spawn: { count: 6 },
      life: [0.4, 0.7],
      from: { shape: "sphere", radius: 0.2 },
      speed: [2, 4.5],
      move: { gravity: 9.8, drag: 1, floor: 0.02 },
      size: [0.03, 0.05],
      color: ["#66713c", "#d9cfae"],
      draw: { as: "mesh", mesh: "shard", face: "velocity" },
    },
  ],
});
