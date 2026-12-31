import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "moon-wake",
  title: "Moon wake",
  concept: "He leaps ahead through the air and leaves a row of moons behind, each one wider and paler than the last: skips of a stone on a pond.",
  duration: 0.7,
  layers: [
    {
      name: "moons",
      spawn: { rate: 8 },
      life: 0.6,
      from: { shape: "cone", angle: 0 },
      speed: [3, 3.2],
      move: { drag: 1.5 },
      size: 0.75,
      sizeOverLife: [
        [0, 0.2],
        [0.4, 0.7],
        [1, 1],
      ],
      color: "#ffcf5a",
      glow: 1.8,
      alphaOverLife: [
        [0, 0],
        [0.1, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
  ],
});
