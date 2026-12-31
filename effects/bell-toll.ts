import { defineEffect } from "../src/forge.ts";

// The bell on his helmet swings on every stride: a small brass ring pulses off its lip and sparks flick from the clapper. Small, so it never covers his face.
export default defineEffect({
  name: "bell-toll",
  title: "Bell toll",
  concept: "The alarm bell on his helmet swings with each stride: a brass ring of light off its lip, and sparks flicking from the clapper.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "ring",
      spawn: { rate: 4 },
      life: [0.22, 0.3],
      size: [0.1, 0.12],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.6],
      ],
      color: "#f0c060",
      alphaOverLife: [
        [0, 0.6],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "sprite", look: "ring", blend: "add", face: "camera" },
    },
    {
      name: "flick",
      spawn: { rate: 30 },
      life: [0.15, 0.3],
      from: { shape: "cone", radius: 0.1, angle: 60 },
      speed: [1, 3],
      move: { gravity: 9.8, drag: 1.5, floor: 0.02 },
      size: [0.01, 0.018],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#fff0c0", "#e0a53a"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
  ],
});
