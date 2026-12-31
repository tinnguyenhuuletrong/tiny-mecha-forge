import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "sea-wake",
  title: "Skim",
  concept: "He runs as if the floor were water: spray and little rings fly from his flukes.",
  duration: 1,
  loop: true,
  layers: [
    // One on each foot. +z points back and a little up.
    {
      name: "spray",
      spawn: { rate: 70 },
      life: [0.22, 0.45],
      from: { shape: "cone", radius: 0.12, angle: 30 },
      speed: [1.6, 3.4],
      move: { gravity: 8, drag: 1, floor: 0.02 },
      size: [0.016, 0.03],
      color: ["#7fe9ff", "#2f9fff"],
      glow: 1.4,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.05 },
    },
    {
      name: "foam",
      spawn: { rate: 20 },
      life: [0.25, 0.45],
      from: { shape: "sphere", radius: 0.08 },
      speed: [0.2, 0.6],
      move: { drag: 3, floor: 0.06 },
      size: [0.06, 0.09],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.3],
      ],
      color: ["#ffffff", "#c8efff"],
      alphaOverLife: [
        [0, 0],
        [0.2, 0.7],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "soft" },
    },
  ],
});
