import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "stardust",
  title: "Stardust",
  concept: "The two horns of his moon shed a grain of light now and then. When he moves, they draw a thin line of them.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "grains",
      spawn: { rate: 9 },
      life: [0.7, 1.4],
      from: { shape: "sphere", radius: 0.04 },
      speed: [0, 0.12],
      move: { gravity: 0.35, wave: { size: 0.04, speed: 0.7 } },
      size: [0.014, 0.028],
      sizeOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      color: ["#fff6dc", "#ffc93c"],
      glow: 2,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
