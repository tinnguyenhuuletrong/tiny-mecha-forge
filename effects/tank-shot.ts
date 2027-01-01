import { defineEffect } from "../src/forge.ts";

// The cannon of the tank. A ring of smoke leaves the muzzle, soot comes behind it, and the air is pushed out in a hot wave.
export default defineEffect({
  name: "tank-shot",
  title: "Tank shot",
  concept:
    "A heavy cannon: a smoke ring rolls out of the muzzle and grows, sooty black puffs follow it, and the hot air shoves everything near it back.",
  duration: 0.2,
  layers: [
    {
      name: "ring",
      spawn: { count: 14 },
      life: [1.2, 1.6],
      from: { shape: "ring", radius: 0.7, even: true },
      speed: [1.2, 1.6],
      move: { drag: 2.2, gravity: -0.3 },
      size: [0.3, 0.4],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.6],
      ],
      color: ["#5a5d65", "#3a3d44"],
      alphaOverLife: [
        [0, 0.7],
        [0.6, 0.45],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
    {
      name: "soot",
      spawn: { count: 14 },
      life: [0.6, 1],
      from: { shape: "cone", radius: 0.2, angle: 16 },
      speed: [2, 4],
      move: { drag: 2.5, gravity: 1.5 },
      size: [0.07, 0.12],
      sizeOverLife: [
        [0, 0.6],
        [1, 1.3],
      ],
      color: ["#17181b", "#2f3238"],
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.1,
      size: 1.4,
      color: "#ffd27a",
      glow: 4,
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
    {
      name: "hot-air",
      spawn: { count: 1 },
      life: 0.5,
      size: 2.4,
      sizeOverLife: [
        [0, 0.2],
        [1, 1],
      ],
      draw: { as: "sprite", look: "ring" },
      extra: { draw: { as: "bend", push: 0.07 }, blow: 8, only: true },
    },
  ],
});
