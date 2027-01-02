import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "heart-embers",
  title: "Heart embers",
  concept: "An open heart burns away: small embers rise from it, slowly, and say where to shoot.",
  duration: 1.2,
  layers: [
    {
      name: "embers",
      spawn: { rate: 16, long: 1.15 },
      life: [0.6, 1.1],
      from: { shape: "box", size: [0.34, 0.44, 0.05] },
      speed: [0.3, 0.9],
      move: { gravity: -0.8, drag: 0.6, wave: { size: 0.06, speed: 1.2 } },
      size: [0.02, 0.042],
      sizeOverLife: [
        [0, 0.5],
        [0.2, 1],
        [1, 0],
      ],
      color: ["#ffc46a", "#ff3a24"],
      glow: 2.6,
      draw: { as: "mesh", mesh: "shard" },
    },
  ],
});
