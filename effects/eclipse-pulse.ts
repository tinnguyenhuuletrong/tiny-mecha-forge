import { defineEffect } from "../src/forge.ts";
export default defineEffect({
  name: "eclipse-pulse",
  title: "Eclipse laser pulse",
  concept: "A white-hot line with a cyan corona shoots straight from the focusing lens.",
  duration: 0.06,
  layers: [
    {
      name: "core",
      spawn: { count: 1 },
      life: 0.17,
      from: { shape: "cone", angle: 0 },
      speed: 14,
      size: 0.065,
      color: "#ecffff",
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.13, blend: "add" },
    },
    {
      name: "bloom",
      spawn: { count: 1 },
      life: 0.17,
      from: { shape: "cone", angle: 0 },
      speed: 14,
      size: 0.12,
      color: "#00c8f2",
      alphaOverLife: [
        [0, 0.45],
        [0.7, 0.4],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.12, blend: "add" },
    },
    {
      name: "lens",
      spawn: { count: 1 },
      life: 0.11,
      size: 0.27,
      color: "#53edff",
      glow: 3,
      space: "local",
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "star", blend: "add" },
    },
  ],
});
