import { defineEffect } from "../src/forge.ts";

// Arcane emerald thruster plume for Ironhex's sabatons, calf jets, wing blades, and warp drive.
export default defineEffect({
  name: "hex-jet",
  title: "Hex jet",
  concept: "No fuel, only sorcery: a sharp lime-emerald flame jet shedding small rune sparks.",
  duration: 0.6,
  loop: true,
  layers: [
    {
      name: "flame",
      spawn: { rate: 55 },
      life: [0.14, 0.24],
      from: { shape: "cone", radius: 0.035, angle: 7 },
      speed: [3.2, 5.2],
      move: { drag: 2.8 },
      space: "local",
      size: [0.06, 0.11],
      sizeOverLife: [
        [0, 0.85],
        [0.25, 1.05],
        [1, 0.05],
      ],
      color: ["#c2ffd6", "#20f074"],
      colorOverLife: [
        [0, "#e6fff0"],
        [0.45, "#2eff7d"],
        [1, "#0d7536"],
      ],
      glow: 2.5,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.06 },
    },
    {
      name: "sparks",
      spawn: { rate: 18 },
      life: [0.22, 0.42],
      from: { shape: "cone", radius: 0.03, angle: 16 },
      speed: [3.5, 6.2],
      move: { drag: 1.5 },
      size: [0.01, 0.018],
      color: ["#6dff9f", "#e6c35c"],
      glow: 3,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.04 },
    },
  ],
});
