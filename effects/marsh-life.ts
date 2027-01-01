import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "marsh-life",
  title: "Marsh life",
  concept: "The marsh lives round him: fireflies that wink, drifting pollen and a low breath of mist at his feet.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "fireflies",
      spawn: {
        rate: 9,
      },
      life: [1, 1.8],
      from: {
        shape: "box",
        size: [2.6, 2.4, 1.8],
      },
      speed: [0, 0.15],
      move: {
        wave: {
          size: 0.22,
          speed: 0.7,
        },
      },
      size: [0.035, 0.055],
      color: ["#f4ff7a", "#8affb0"],
      glow: 4,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [0.4, 0.25],
        [0.65, 1],
        [1, 0],
      ],
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
  ],
});
