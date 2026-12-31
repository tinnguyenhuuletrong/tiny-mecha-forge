import { defineEffect } from "../src/forge.ts";

// The box is as long as the edge: put "at" in its middle. Sparks are born all along it, so the swing paints a sheet of light.
export default defineEffect({
  name: "streak",
  title: "Blade streak",
  concept: "A sheet of light that hangs in the air for a moment behind the edge.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "sheet",
      spawn: { rate: 2400 },
      life: [0.07, 0.2],
      from: { shape: "box", size: [0.01, 0.01, 0.7] },
      move: { inherit: 0.12 },
      size: [0.022, 0.04],
      color: "@accent",
      alpha: 0.5,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.03 },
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
