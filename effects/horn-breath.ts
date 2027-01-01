import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "horn-breath",
  title: "Horn breath",
  concept: "His engines are two brass horns: no fire comes out, only one long low note, ring after ring, and it pushes.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "push",
      spawn: { rate: 14 },
      life: 0.3,
      from: { shape: "box", size: [0, 0, 0] },
      speed: 3,
      size: 0.4,
      sizeOverLife: [
        [0, 0.3],
        [1, 1],
      ],
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring" },
      extra: { draw: { as: "bend", push: 0.08 }, only: true },
    },
    {
      name: "rings",
      spawn: { rate: 20 },
      life: 0.34,
      from: { shape: "box", size: [0, 0, 0] },
      speed: 3.4,
      move: { drag: 1 },
      size: 0.3,
      sizeOverLife: [
        [0, 0.3],
        [1, 1],
      ],
      color: "#ffdf9a",
      alpha: 0.75,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 1.5,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
  ],
});
