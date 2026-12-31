import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "gill-breath",
  title: "Gill breath",
  concept: "He breathes through his gill covers: now and then a string of bubbles rises from each.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "bubbles",
      spawn: { rate: 5 },
      life: [0.7, 1.2],
      from: { shape: "sphere", radius: 0.06 },
      speed: [0.05, 0.15],
      move: { gravity: -0.55, drag: 0.8, wave: { size: 0.035, speed: 1.4 } },
      size: [0.022, 0.048],
      sizeOverLife: [
        [0, 0.4],
        [0.3, 1],
        [0.92, 1.15],
        [1, 0],
      ],
      color: ["#dff8ff", "#8fe4ff"],
      glow: 1.3,
      draw: { as: "sprite", look: "ring" },
    },
  ],
});
