import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "den-long",
  title: "Đèn lồng",
  concept: "The lantern on his pole is lit: it shows the ancestors the way home.",
  duration: 0.12,
  loop: true,
  layers: [
    {
      name: "halo",
      spawn: { count: 1 },
      life: 0.24,
      space: "local",
      size: 0.36,
      color: "#ff9a3a",
      alpha: 0.42,
      alphaOverLife: [
        [0, 0],
        [0.5, 1],
        [1, 0],
      ],
      glow: 1.2,
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.24,
      space: "local",
      size: 1.6,
      color: "#ff8a30",
      glow: 0.8,
      alphaOverLife: [
        [0, 0],
        [0.5, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
