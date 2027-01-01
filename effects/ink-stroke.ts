import { defineEffect } from "../src/forge.ts";

// For the pens that are guns. "@accent" is the ink.
export default defineEffect({
  name: "ink-stroke",
  title: "Ink stroke",
  concept: "The nib is pressed and signs the air: one thick wet stroke with a gold glint at its root, and blots that fall off it.",
  duration: 0.06,
  layers: [
    {
      name: "stroke",
      spawn: { count: 4 },
      life: [0.2, 0.28],
      from: { shape: "cone", radius: 0.02, angle: 2 },
      speed: [10, 14],
      size: [0.06, 0.1],
      color: "@accent",
      alphaOverLife: [
        [0, 1],
        [0.7, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.1 },
    },
    {
      name: "head",
      spawn: { count: 1 },
      life: 0.1,
      space: "local",
      size: 0.3,
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "@accent",
      angle: [0, 360],
      draw: { as: "sprite", look: "disc" },
    },
    {
      name: "glint",
      spawn: { count: 1 },
      life: 0.1,
      space: "local",
      size: 0.42,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0],
      ],
      color: "#ffd777",
      glow: 3,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "blots",
      spawn: { count: 12 },
      life: [0.35, 0.7],
      from: { shape: "cone", radius: 0.03, angle: 22 },
      speed: [2, 7],
      move: { gravity: 9.8, drag: 1.5, floor: 0.01 },
      size: [0.025, 0.06],
      sizeOverLife: [
        [0, 1],
        [0.8, 0.9],
        [1, 0],
      ],
      color: "@accent",
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
