import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "canh-dao",
  title: "Cánh đào",
  concept: "The peach blossom of the North loses a petal now and then.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "petals",
      spawn: { rate: 2.6 },
      life: [1.5, 2.3],
      from: { shape: "sphere", radius: 0.2 },
      speed: [0, 0.15],
      move: { gravity: 0.5, drag: 0.8, wave: { size: 0.07, speed: 0.5 }, floor: 0.02 },
      size: [0.032, 0.046],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-160, 160],
      color: ["#ff8fb0", "#f2608c"],
      glow: 1.25,
      draw: { as: "sprite", look: "spark" },
    },
  ],
});
