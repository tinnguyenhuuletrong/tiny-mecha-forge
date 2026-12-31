import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "nhip-trong",
  title: "Nhịp trống",
  concept: "The beat of the drum in his chest, as rings in the air: tùng, and a small cắc after it.",
  duration: 0.6,
  loop: true,
  layers: [
    {
      name: "tung",
      spawn: { count: 1 },
      life: 0.5,
      size: 0.8,
      sizeOverLife: [
        [0, 0.2],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#ffbe3a",
      glow: 1.3,
      alphaOverLife: [
        [0, 1],
        [0.4, 0.7],
        [1, 0],
      ],
      speed: 0.8,
      from: { shape: "cone", angle: 0 },
      draw: { as: "sprite", look: "ring", face: "axis", soft: 0.2 },
    },
    {
      name: "cac",
      spawn: { at: 0.2, count: 1 },
      life: 0.35,
      size: 0.5,
      sizeOverLife: [
        [0, 0.3],
        [1, 1],
      ],
      color: "#ff6a4a",
      glow: 1.2,
      alphaOverLife: [
        [0, 1],
        [0.5, 0.8],
        [1, 0],
      ],
      speed: 0.8,
      from: { shape: "cone", angle: 0 },
      draw: { as: "sprite", look: "ring", face: "axis", soft: 0.2 },
    },
  ],
});
