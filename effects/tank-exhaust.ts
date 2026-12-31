import { defineEffect } from "../src/forge.ts";

// Two stacks at his back blow diesel smoke while he sits as a tank: dark, heavy puffs that roll up and thin out.
export default defineEffect({
  name: "tank-exhaust",
  title: "Tank exhaust",
  concept: "The twin stacks on his back breathe out heavy diesel smoke: dark puffs that roll up slowly and thin out.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "smoke",
      spawn: { rate: 12 },
      life: [1.2, 1.9],
      from: { shape: "cone", radius: 0.2, angle: 10 },
      speed: [0.8, 1.6],
      move: { drag: 1.5, gravity: -0.6, inherit: 0.2 },
      size: [0.14, 0.2],
      sizeOverLife: [
        [0, 0.5],
        [1, 2],
      ],
      color: ["#4a4d55", "#2a2c32"],
      alphaOverLife: [
        [0, 0.7],
        [0.2, 0.55],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-25, 25],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
  ],
});
