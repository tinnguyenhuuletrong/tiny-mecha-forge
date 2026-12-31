import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "summoning",
  title: "Summoning",
  concept: "The card circle opens on the floor under him, and pillars of gold light climb round him.",
  duration: 1,
  loop: true,
  layers: [
    // Points up. All of it stays round him, not on him.
    {
      name: "circle",
      spawn: { rate: 3 },
      life: 0.9,
      size: 1.05,
      sizeOverLife: [
        [0, 0.55],
        [1, 1],
      ],
      color: "#ffc000",
      alphaOverLife: [
        [0, 0],
        [0.25, 1],
        [1, 0],
      ],
      glow: 2.2,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "seal",
      spawn: { rate: 48 },
      life: 0.5,
      from: { shape: "ring", radius: 0.68 },
      move: { orbit: 120 },
      size: [0.025, 0.035],
      color: "#7ff5e6",
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "trail", long: 0.2, blend: "add" },
    },
    {
      name: "pillars",
      spawn: { rate: 40 },
      life: [0.7, 1.1],
      from: { shape: "ring", radius: 0.86 },
      move: { orbit: 70, gravity: -2.6 },
      size: [0.028, 0.045],
      color: ["#ffe000", "#ffb000"],
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "trail", long: 0.45, blend: "add" },
    },
  ],
});
