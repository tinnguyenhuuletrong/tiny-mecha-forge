import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "card-ward",
  title: "Card ward",
  concept: "His card is set face up: the sun on it opens in rings and a wheel of light turns in front of the shield.",
  duration: 1,
  loop: true,
  layers: [
    // +z is out of the face of the card.
    {
      name: "rings",
      spawn: { rate: 2.5 },
      life: 0.7,
      space: "local",
      speed: 0.12,
      from: { shape: "box", size: [0, 0, 0] },
      size: 0.6,
      sizeOverLife: [
        [0, 0.25],
        [1, 1],
      ],
      color: "#ffc000",
      alphaOverLife: [
        [0, 0],
        [0.2, 0.8],
        [1, 0],
      ],
      glow: 3,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "wheel",
      spawn: { rate: 36 },
      life: [0.5, 0.8],
      from: { shape: "ring", radius: 0.55 },
      move: { orbit: 150 },
      space: "local",
      size: [0.028, 0.042],
      color: ["#ffe000", "#ffb000"],
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "trail", long: 0.22, blend: "add" },
    },
  ],
});
