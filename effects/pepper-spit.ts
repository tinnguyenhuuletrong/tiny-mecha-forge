import { defineEffect } from "../src/forge.ts";

// The little top gun grinds out peppercorns: dark round chips spat fast, and a small dry puff behind each one.
export default defineEffect({
  name: "pepper-spit",
  title: "Pepper spit",
  concept: "The pepper mill spits a quick handful of dark peppercorns, each with a small dry puff of dust behind it.",
  duration: 0.05,
  layers: [
    {
      name: "corns",
      spawn: { count: 5 },
      life: [0.3, 0.5],
      from: { shape: "cone", radius: 0.05, angle: 12 },
      speed: [6, 9],
      move: { gravity: 9.8, drag: 0.5, floor: 0.02 },
      size: [0.02, 0.03],
      color: ["#2a2018", "#5a4630"],
      draw: { as: "mesh", mesh: "rock", face: "velocity" },
    },
    {
      name: "puff",
      spawn: { count: 3 },
      life: [0.3, 0.5],
      from: { shape: "cone", radius: 0.05, angle: 12 },
      speed: [1, 2.5],
      move: { drag: 3 },
      size: [0.06, 0.1],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.5],
      ],
      color: ["#d6c7a0", "#a89878"],
      alphaOverLife: [
        [0, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
  ],
});
