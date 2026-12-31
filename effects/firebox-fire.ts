import { defineEffect } from "../src/forge.ts";

// Out of the firebox door (+z). A flame that flickers in the door, and embers that rise out of it.
export default defineEffect({
  name: "firebox-fire",
  title: "Firebox fire",
  concept: "The firebox is lit: a flicker of orange flame breathes out of the door, and a few embers rise from it and drift off.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "flame",
      spawn: { rate: 14 },
      life: [0.2, 0.4],
      from: { shape: "cone", radius: 0.07, angle: 12 },
      speed: [0.6, 1.4],
      move: { drag: 3, gravity: -1.4 },
      size: [0.1, 0.16],
      sizeOverLife: [
        [0, 0.5],
        [0.4, 1],
        [1, 0.3],
      ],
      color: ["#ffc04a", "#ff6a14"],
      colorOverLife: [
        [0, "#fff0b0"],
        [0.5, "#ffa040"],
        [1, "#c03010"],
      ],
      glow: 3,
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", blend: "add", soft: 0.2 },
    },
    {
      name: "embers",
      spawn: { rate: 6 },
      life: [0.9, 1.6],
      from: { shape: "cone", radius: 0.6, angle: 35 },
      speed: [0.8, 2.2],
      move: { drag: 1.4, gravity: -0.3 },
      size: [0.02, 0.035],
      color: ["#ffd04a", "#ff7a1e"],
      glow: 5,
      alphaOverLife: [
        [0, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "spark", blend: "add", face: "camera" },
    },
  ],
});
