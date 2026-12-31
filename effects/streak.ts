import { defineEffect } from "../src/forge.ts";

// The edge is 0.7 m long, along z: put "at" in its middle. The sheet goes through all places where it was.
export default defineEffect({
  name: "streak",
  title: "Blade streak",
  concept: "A sheet of light that hangs in the air for a moment behind the edge.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "sheet",
      spawn: { rate: 900 },
      life: 0.22,
      move: { inherit: 0.03 },
      size: 0.35,
      sizeOverLife: [
        [0, 1],
        [1, 0.45],
      ],
      color: ["#fff6dc", "@accent"],
      alpha: 0.85,
      alphaOverLife: [
        [0, 1],
        [0.5, 0.8],
        [1, 0],
      ],
      glow: 1.6,
      draw: { as: "ribbon" },
    },
    {
      name: "sparks",
      spawn: { rate: 110 },
      life: [0.15, 0.35],
      from: { shape: "box", size: [0.02, 0.02, 0.6] },
      speed: [0.2, 1],
      move: { inherit: 0.08, drag: 2, gravity: 4 },
      size: [0.01, 0.018],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#fff6dc", "@accent"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
  ],
});
