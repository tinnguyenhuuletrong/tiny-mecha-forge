import { defineEffect } from "../src/forge.ts";

// The sheet is as wide as the club at the club, and shrinks to its outer edge: a thin horn at the far end.
export default defineEffect({
  name: "moonsweep",
  title: "Moon sweep",
  concept:
    "The pestle draws a new moon in the air: gold with a pale outer edge, thick at the club, a sharp horn at the end, and grains of it fall out slowly.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "crescent",
      spawn: { rate: 900 },
      life: 0.26,
      move: { inherit: 0.03 },
      size: 0.2,
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#fff6d8", "#f2ae2e"],
      alphaOverLife: [
        [0, 1],
        [0.5, 0.85],
        [1, 0],
      ],
      glow: 1.6,
      draw: { as: "ribbon" },
    },
    {
      name: "grains",
      spawn: { rate: 60 },
      life: [0.4, 0.8],
      from: { shape: "box", size: [0.12, 0.12, 0.3] },
      speed: [0, 0.2],
      move: { inherit: 0.15, drag: 3, gravity: 1.6 },
      size: [0.012, 0.026],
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
