import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "bog-mist",
  title: "Bog mist",
  concept: "Low green mist that lies on his ground: it parts before his legs, curls behind him and closes again.",
  duration: 4,
  loop: true,
  layers: [
    {
      name: "low",
      spawn: {
        rate: 11,
      },
      life: [3.5, 5],
      from: {
        shape: "box",
        size: [3.6, 3.6, 0.04],
      },
      speed: 0,
      move: {
        drag: 0.5,
        gravity: 0.04,
        floor: 0.11,
      },
      size: [0.14, 0.24],
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 1.2],
      ],
      color: ["#7fa872", "#a9c896"],
      alpha: 0.065,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [0.7, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-12, 12],
      draw: {
        as: "sprite",
        look: "soft",
        soft: 0.3,
      },
      extra: {
        sim: {
          many: 16,
          air: 5,
          curl: {
            push: 0.12,
            wide: 1.6,
            drift: 0.1,
          },
        },
      },
    },
    {
      name: "bubbles",
      spawn: {
        rate: 5,
      },
      life: [0.4, 0.8],
      from: {
        shape: "ring",
        radius: 0.85,
      },
      speed: [0, 0.1],
      move: {
        gravity: -0.4,
      },
      size: [0.035, 0.07],
      color: ["#d6ff6a", "#5ff0d0"],
      glow: 1.5,
      sizeOverLife: [
        [0, 0.3],
        [0.9, 1],
        [1, 1.5],
      ],
      draw: {
        as: "sprite",
        look: "ring",
        blend: "add",
      },
    },
  ],
});
