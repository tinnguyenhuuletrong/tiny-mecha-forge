import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "brood-spit",
  title: "Brood spit",
  concept: "A swarm comes into the world: hot drops and a violet breath are thrown out of an open back.",
  duration: 0.4,
  layers: [
    {
      name: "breath",
      spawn: { rate: 14, long: 0.35 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.12, angle: 26 },
      speed: [0.7, 1.5],
      move: { drag: 2.5, gravity: -0.5 },
      size: [0.12, 0.2],
      sizeOverLife: [
        [0, 0.4],
        [0.4, 1],
        [1, 1.3],
      ],
      color: ["#6b3f96", "#3a1d57"],
      alphaOverLife: [
        [0, 0.9],
        [0.5, 0.6],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "drops",
      spawn: { rate: 36, long: 0.3 },
      life: [0.4, 0.75],
      from: { shape: "cone", radius: 0.08, angle: 38 },
      speed: [1.4, 3],
      move: { gravity: 7, floor: 0.02 },
      size: [0.03, 0.065],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#ff9a3a", "#ff4a22"],
      glow: 2,
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.4,
      size: 2.2,
      color: "#ff7a3a",
      glow: 1.6,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
