import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "soundboard-hum",
  title: "Soundboard hum",
  concept: "The shield hums while he waits behind it: soft rings lift off its belly, one after another, and the air before it is thick with sound.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "thick",
      spawn: { rate: 3 },
      life: 0.7,
      from: { shape: "box", size: [0, 0, 0] },
      speed: 1.1,
      size: 0.75,
      sizeOverLife: [
        [0, 0.3],
        [1, 1],
      ],
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring" },
      extra: { draw: { as: "bend", push: 0.07 }, only: true },
    },
    {
      name: "rings",
      spawn: { rate: 6 },
      life: 0.7,
      from: { shape: "box", size: [0, 0, 0] },
      speed: 1.1,
      size: 0.62,
      sizeOverLife: [
        [0, 0.35],
        [1, 1],
      ],
      color: "@accent",
      alpha: 0.55,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [1, 0],
      ],
      glow: 1.4,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
  ],
});
