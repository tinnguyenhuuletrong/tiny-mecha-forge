import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "ink-trail",
  title: "Ink trail",
  concept: "The squid's own way to flee: a dark cloud pushed out in puffs, with drops in it.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "cloud",
      spawn: { rate: 34 },
      life: [0.35, 0.7],
      from: { shape: "cone", radius: 0.03, angle: 10 },
      speed: [2.4, 4],
      move: { drag: 3, inherit: 0.3 },
      size: [0.07, 0.13],
      sizeOverLife: [
        [0, 0.5],
        [1, 2],
      ],
      color: ["#2a2148", "#5a3c94"],
      alphaOverLife: [
        [0, 0.9],
        [0.5, 0.6],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "drops",
      spawn: { rate: 26 },
      life: [0.3, 0.6],
      from: { shape: "cone", radius: 0.02, angle: 14 },
      speed: [2.5, 5],
      move: { gravity: 9.8, drag: 1, floor: 0.02 },
      size: [0.012, 0.035],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#1b1830", "#4a2f7a"],
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
