import { defineEffect } from "../src/forge.ts";

// Sekhem wears it on his back, round the sun disc.
export default defineEffect({
  name: "sun-corona",
  title: "Sun corona",
  concept: "The spell that called him is still burning: flames lick off the rim of the sun behind his head and gold motes circle it.",
  duration: 1,
  loop: true,
  layers: [
    // The ring lies flat across +z, which is the face of the sun disc. 0.45 m is its rim.
    {
      name: "flames",
      spawn: { rate: 46 },
      life: [0.35, 0.7],
      from: { shape: "ring", radius: 0.47 },
      speed: [0.12, 0.38],
      move: { drag: 1.5, orbit: 35 },
      space: "local",
      size: [0.04, 0.085],
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0],
      ],
      color: ["#ffb000", "#ff7a00"],
      colorOverLife: [
        [0, "#ffffff"],
        [1, "#c07000"],
      ],
      alphaOverLife: [
        [0, 0],
        [0.2, 0.75],
        [1, 0],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.3 },
    },
    {
      name: "motes",
      spawn: { rate: 11 },
      life: [1.2, 2],
      from: { shape: "ring", radius: 0.62 },
      speed: [0, 0.04],
      move: { orbit: 55 },
      space: "local",
      size: [0.03, 0.06],
      sizeOverLife: [
        [0, 0],
        [0.3, 1],
        [0.5, 0.4],
        [0.7, 1],
        [1, 0],
      ],
      angle: [0, 360],
      color: ["#ffd070", "#ffb347"],
      glow: 1.6,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
  ],
});
