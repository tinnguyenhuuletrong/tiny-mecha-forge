import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "solar-arc",
  title: "Solar arc",
  concept: "The sickle paints a crescent of noon light: a gold sheet, a white-hot edge and a few chips of sun.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "crescent",
      spawn: { rate: 900 },
      life: 0.24,
      move: { inherit: 0.03 },
      size: 0.24,
      sizeOverLife: [
        [0, 1],
        [1, 0.4],
      ],
      color: ["#fffbe0", "#ffab00"],
      alphaOverLife: [
        [0, 1],
        [0.5, 0.85],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "ribbon" },
    },
    {
      name: "chips",
      spawn: { rate: 45 },
      life: [0.25, 0.45],
      from: { shape: "box", size: [0.04, 0.04, 0.4] },
      speed: [0.3, 1.2],
      move: { inherit: 0.12, drag: 2, gravity: 5, floor: 0.02 },
      size: [0.025, 0.045],
      sizeOverLife: [
        [0, 1],
        [0.7, 1],
        [1, 0],
      ],
      color: ["#ffb000", "#ffdf70"],
      glow: 2,
      angle: [0, 360],
      spin: [-600, 600],
      draw: { as: "mesh", mesh: "shard" },
    },
    {
      name: "lamp",
      spawn: { rate: 20 },
      life: 0.14,
      size: 1.8,
      color: "#ffb347",
      glow: 2,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
