import { defineEffect } from "../src/forge.ts";

// Ironhex wears this looping arcane aura on his hex halo ring behind his head and shoulders.
export default defineEffect({
  name: "hex-halo",
  title: "Hex halo",
  concept: "Emerald magic hums round the hexagonal rune ring: six gold sparks pulse at the corners while green wisps orbit the rim.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "wisps",
      spawn: { rate: 36 },
      life: [0.4, 0.85],
      from: { shape: "ring", radius: 0.44 },
      speed: [0.1, 0.28],
      move: { drag: 1.5, orbit: 42 },
      space: "local",
      size: [0.045, 0.085],
      sizeOverLife: [
        [0, 0.4],
        [0.35, 1],
        [1, 0],
      ],
      color: ["#24e870", "#7affad"],
      colorOverLife: [
        [0, "#c8ffe0"],
        [1, "#0f8a42"],
      ],
      alphaOverLife: [
        [0, 0],
        [0.25, 0.85],
        [1, 0],
      ],
      glow: 1.9,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.25 },
    },
    {
      name: "sigils",
      spawn: { rate: 10 },
      life: [1.1, 1.8],
      from: { shape: "ring", radius: 0.56 },
      speed: [0, 0.03],
      move: { orbit: -50 },
      space: "local",
      size: [0.04, 0.075],
      sizeOverLife: [
        [0, 0],
        [0.3, 1],
        [0.55, 0.45],
        [0.75, 1],
        [1, 0],
      ],
      angle: [0, 360],
      color: ["#66ff9e", "#e4c158"],
      glow: 1.7,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
  ],
});
