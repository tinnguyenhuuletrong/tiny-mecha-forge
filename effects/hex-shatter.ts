import { defineEffect } from "../src/forge.ts";

// Custom break-off effect when a piece of Ironhex's iron armor is torn away.
export default defineEffect({
  name: "hex-shatter",
  title: "Hex shatter",
  concept: "When iron plate breaks off, trapped sorcery spills out in green sparks, gold shards, and dark smoke.",
  duration: 0.45,
  layers: [
    {
      name: "burst",
      spawn: { count: 14 },
      life: [0.3, 0.6],
      from: { shape: "sphere", radius: 0.06 },
      speed: [1.5, 4],
      move: { gravity: 8, drag: 1.2 },
      size: [0.012, 0.024],
      color: ["#5aff98", "#e6c35c"],
      glow: 2.8,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.04 },
    },
    {
      name: "shards",
      spawn: { count: 10 },
      life: [0.45, 0.85],
      from: { shape: "sphere", radius: 0.05 },
      speed: [1.2, 3.2],
      move: { gravity: 9.8, drag: 0.8, floor: 0.02 },
      size: [0.02, 0.04],
      spin: [-240, 240],
      color: ["#7c8690", "#145c3c"],
      draw: { as: "mesh", mesh: "shard", face: "velocity" },
    },
    {
      name: "smoke",
      spawn: { rate: 16, long: 0.4 },
      life: [0.5, 0.9],
      from: { shape: "sphere", radius: 0.05 },
      speed: [0.15, 0.5],
      move: { gravity: -0.7, drag: 1.5 },
      size: [0.06, 0.12],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.8],
      ],
      color: ["#16221b", "#2a523c"],
      alpha: 0.45,
      alphaOverLife: [
        [0, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
  ],
});
