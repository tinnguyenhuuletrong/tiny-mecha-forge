import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "barrier",
  title: "Barrier",
  concept: "The blow never reaches him: where it lands, cells of light wake up, and a wave of them runs round the whole ball.",
  duration: 1.1,
  layers: [
    {
      name: "ball",
      spawn: { count: 1 },
      life: 1.1,
      size: 1.35,
      sizeOverLife: [
        [0, 0.97],
        [0.1, 1],
        [1, 1],
      ],
      color: "#53c8ff",
      glow: 1.7,
      alphaOverLife: [
        [0, 1],
        [0.6, 0.9],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", blend: "add", soft: 0 },
      extra: { draw: { as: "shield", cells: 7 } },
    },
    {
      name: "air",
      spawn: { count: 1 },
      life: 0.45,
      size: 1.8,
      sizeOverLife: [
        [0, 0.5],
        [1, 1],
      ],
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring" },
      extra: { draw: { as: "bend", push: 0.05 }, only: true },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.6,
      size: 3,
      color: "#53c8ff",
      glow: 2.5,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
