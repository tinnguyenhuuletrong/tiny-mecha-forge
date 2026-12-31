import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "bog-wade",
  title: "Wading",
  concept: "He wades: the air round his legs is pushed aside, so the mist opens where he goes.",
  duration: 4,
  loop: true,
  layers: [
    {
      name: "push",
      spawn: {
        rate: 12,
      },
      life: 0.25,
      size: 1.4,
      alpha: 0,
      draw: {
        as: "sprite",
        look: "soft",
      },
      extra: {
        blow: 3,
        only: true,
      },
    },
    {
      name: "ripples",
      spawn: {
        rate: 1.5,
      },
      life: 0.9,
      size: 0.7,
      sizeOverLife: [
        [0, 0.3],
        [1, 1],
      ],
      color: "#6fb89a",
      alphaOverLife: [
        [0, 0.5],
        [1, 0],
      ],
      draw: {
        as: "sprite",
        look: "ring",
        face: "axis",
        soft: 0.05,
      },
    },
  ],
});
