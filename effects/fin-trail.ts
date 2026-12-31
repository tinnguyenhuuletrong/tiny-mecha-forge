import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "fin-trail",
  title: "Fin trails",
  concept: "His pectoral fins draw two thin lines of water through the sky.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "line",
      spawn: { rate: 40 },
      life: [0.25, 0.4],
      from: { shape: "cone", angle: 1 },
      speed: [1.8, 2.2],
      move: { drag: 0.3 },
      size: [0.022, 0.03],
      color: ["#9fefff", "#3fbfff"],
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      glow: 1.8,
      draw: { as: "trail", long: 0.12, blend: "add" },
    },
    {
      name: "beads",
      spawn: { rate: 18 },
      life: [0.3, 0.6],
      from: { shape: "sphere", radius: 0.04 },
      speed: [0.3, 0.8],
      move: { gravity: 2, drag: 1 },
      size: [0.01, 0.02],
      color: ["#ffffff", "#7fe9ff"],
      glow: 1.6,
      draw: { as: "sprite", look: "disc", blend: "add" },
    },
  ],
});
