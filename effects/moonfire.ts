import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "moonfire",
  title: "Moonfire",
  concept: "The flame of his jets: a short gold tongue with a white root, and grains of moon dust that it blows out and leaves behind.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "tongue",
      spawn: { rate: 80 },
      life: [0.1, 0.18],
      from: { shape: "cone", radius: 0.035, angle: 3 },
      speed: [2.2, 3.4],
      space: "local",
      size: [0.07, 0.09],
      sizeOverLife: [
        [0, 1],
        [1, 0.15],
      ],
      color: ["#ffc21a", "#ffb000"],
      colorOverLife: [
        [0, "#ffffff"],
        [0.4, "#fff0b0"],
        [1, "#ffc850"],
      ],
      alpha: 0.75,
      glow: 2,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.04 },
    },
    {
      name: "grains",
      spawn: { rate: 34 },
      life: [0.35, 0.8],
      from: { shape: "cone", radius: 0.04, angle: 14 },
      speed: [1.6, 3.4],
      move: { drag: 3, gravity: 1.6, inherit: 0.3, floor: 0.03 },
      size: [0.014, 0.03],
      sizeOverLife: [
        [0, 1],
        [0.6, 0.8],
        [1, 0],
      ],
      color: ["#fff6dc", "#ffc93c"],
      glow: 1.6,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
