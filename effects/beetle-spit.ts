import { defineEffect } from "../src/forge.ts";

// For the insects with a long snout. "@accent" is the colour of the shell.
export default defineEffect({
  name: "beetle-spit",
  title: "Beetle spit",
  concept:
    "A bombardier beetle does not shoot, it boils over: a hot crack, three glassy drops in the colour of its shell, and a hiss of steam to both sides.",
  duration: 0.08,
  layers: [
    {
      name: "drops",
      spawn: { rate: 50, long: 0.07 },
      life: [0.2, 0.28],
      from: { shape: "cone", radius: 0.01, angle: 2.5 },
      speed: [11, 14],
      size: [0.05, 0.08],
      color: "@accent",
      glow: 2.4,
      alphaOverLife: [
        [0, 1],
        [0.7, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.05 },
    },
    {
      name: "crack",
      spawn: { count: 1 },
      life: 0.09,
      space: "local",
      size: 0.4,
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 0],
      ],
      angle: [0, 360],
      color: "#fff0b8",
      glow: 3.5,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "shell",
      spawn: { count: 1 },
      life: 0.18,
      space: "local",
      size: 0.45,
      sizeOverLife: [
        [0, 0.3],
        [1, 1],
      ],
      color: "@accent",
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "hiss",
      spawn: { count: 10 },
      life: [0.25, 0.5],
      from: { shape: "cone", radius: 0.02, angle: 55 },
      speed: [1.5, 4],
      move: { drag: 5, gravity: -0.8 },
      size: [0.06, 0.11],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.7],
      ],
      color: ["#f4f1e4", "#d9dccb"],
      alpha: 0.7,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.16,
      size: 1.8,
      color: "@accent",
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
