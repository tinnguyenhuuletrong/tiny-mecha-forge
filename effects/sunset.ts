import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "sunset",
  title: "Sunset",
  concept: "His power fails: the sun behind him gutters, and its last embers fall like sand from an hourglass.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "embers",
      spawn: { rate: 45 },
      life: [0.8, 1.4],
      from: { shape: "ring", radius: 0.46 },
      speed: [0, 0.15],
      move: { gravity: 1.6, drag: 1.2, floor: 0.02, wave: { size: 0.03, speed: 1.5 } },
      size: [0.03, 0.055],
      sizeOverLife: [
        [0, 1],
        [1, 0.3],
      ],
      color: ["#ffd000", "#ffa000"],
      colorOverLife: [
        [0, "#ffffff"],
        [1, "#a07000"],
      ],
      glow: 2,
      draw: { as: "sprite", look: "disc", blend: "add" },
    },
  ],
});
