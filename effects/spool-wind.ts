import { defineEffect } from "../src/forge.ts";

// They run the way it points: down when it folds up, up when it wakes.
export default defineEffect({
  name: "spool-wind",
  title: "Spool wind",
  concept: "Red thread runs round the swift as round a spool while it folds, and pulls the parts together; it unwinds when the shears wake.",
  duration: 0.55,
  layers: [
    {
      name: "thread",
      spawn: { rate: 26 },
      life: [0.5, 0.6],
      from: { shape: "cone", radius: 0.55, angle: 0, fill: "surface" },
      speed: [1.4, 1.8],
      move: { orbit: 420 },
      size: 0.015,
      color: "@accent",
      alphaOverLife: [
        [0, 0],
        [0.1, 1],
        [0.7, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.28 },
    },
    {
      name: "pins",
      spawn: { rate: 16 },
      life: [0.45, 0.55],
      from: { shape: "cone", radius: 0.5, angle: 0, fill: "surface" },
      speed: [1.4, 1.8],
      move: { orbit: 300 },
      size: [0.012, 0.018],
      sizeOverLife: [
        [0, 0],
        [0.15, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: "#f2d489",
      glow: 1.5,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.025 },
    },
  ],
});
