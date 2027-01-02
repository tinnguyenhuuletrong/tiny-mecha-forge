import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "star-surge",
  title: "Star surge",
  concept: "More light than one eye can hold: it runs over the whole shell as red lightning, faster and faster, until the eye lets go.",
  duration: 1,
  layers: [
    {
      name: "first",
      spawn: { rate: 12 },
      life: [0.1, 0.18],
      size: [0.012, 0.018],
      color: ["#ff3a4a", "#ff8a96"],
      glow: 3.5,
      alphaOverLife: [
        [0, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.08, blend: "add" },
      extra: { from: "skin", draw: { as: "bolt", long: 0.5 }, only: true },
    },
    {
      name: "storm",
      spawn: { rate: 30, at: 0.5, long: 0.48 },
      life: [0.08, 0.14],
      size: [0.014, 0.024],
      color: ["#ff3a4a", "#ffc4cc"],
      glow: 3.2,
      alphaOverLife: [
        [0, 1],
        [1, 0.1],
      ],
      draw: { as: "trail", long: 0.08, blend: "add" },
      extra: { from: "skin", draw: { as: "bolt", long: 0.7 }, only: true },
    },
    {
      name: "chips",
      spawn: { rate: 16 },
      life: [0.3, 0.55],
      speed: [0.3, 0.9],
      from: { shape: "cone", angle: 40 },
      move: { gravity: -1.2, drag: 1 },
      size: [0.014, 0.026],
      sizeOverLife: [
        [0, 0.2],
        [0.25, 1],
        [1, 0],
      ],
      spin: [-420, 420],
      color: ["#ff3a4a", "#ffb0a0"],
      glow: 2.6,
      draw: { as: "mesh", mesh: "shard" },
      extra: { from: "skin" },
    },
  ],
});
