import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "ink",
  title: "Ink burst",
  concept: "A black cloud and fat drops: it blinds, it does not burn.",
  duration: 0.08,
  layers: [
    {
      name: "drops",
      spawn: { count: 34 },
      life: [0.6, 1.2],
      from: { shape: "cone", radius: 0.04, angle: 34 },
      speed: [2, 7],
      move: { gravity: 9.8, drag: 1, floor: 0.03 },
      size: [0.03, 0.1],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      color: ["#1b1830", "#4a2f7a"],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "cloud",
      spawn: { count: 14 },
      life: [0.7, 1.4],
      from: { shape: "cone", radius: 0.05, angle: 30 },
      speed: [0.8, 3],
      move: { drag: 4 },
      size: [0.2, 0.36],
      sizeOverLife: [
        [0, 0.3],
        [0.3, 1],
        [1, 1.3],
      ],
      color: ["#2a2148", "#5a3c94"],
      alphaOverLife: [
        [0, 0.95],
        [0.6, 0.8],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-30, 30],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
  ],
});
