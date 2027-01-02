import { defineEffect } from "../src/forge.ts";
export default defineEffect({
  name: "umbra-field",
  title: "Umbra magnetic field",
  concept: "Concentric flux rings spread outward in front of the emitter while ion traces curve around the rim.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "flux",
      spawn: { rate: 3.6 },
      life: 0.82,
      space: "local",
      from: { shape: "cone", angle: 0 },
      speed: 0.2,
      size: 0.94,
      sizeOverLife: [
        [0, 0.38],
        [0.45, 0.85],
        [1, 1],
      ],
      alphaOverLife: [
        [0, 0],
        [0.15, 0.85],
        [0.65, 0.48],
        [1, 0],
      ],
      color: "#24e8ff",
      glow: 2,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "ion-traces",
      spawn: { rate: 32 },
      life: 0.55,
      space: "local",
      from: { shape: "ring", radius: 0.42 },
      move: { orbit: -210 },
      size: 0.026,
      color: "#8296ff",
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.19, blend: "add" },
    },
  ],
});
