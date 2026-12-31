import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "bow-voice",
  title: "Bow voice",
  concept:
    "What the stroke says: the stroke runs on through the air as a front of sound, the air behind it buckles, and rosin comes off the hair like flour.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "rosin",
      spawn: { rate: 90 },
      life: [0.35, 0.75],
      from: { shape: "sphere", radius: 0.22 },
      speed: [0.1, 0.5],
      move: { gravity: 0.7, drag: 3, inherit: 0.12 },
      size: [0.05, 0.12],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.6],
      ],
      color: ["#f6ecd4", "#d8c090"],
      alpha: 0.34,
      alphaOverLife: [
        [0, 0.9],
        [0.4, 0.6],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "buckle",
      spawn: { rate: 40 },
      life: 0.32,
      size: 0.5,
      sizeOverLife: [
        [0, 0.4],
        [1, 1],
      ],
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring" },
      extra: { draw: { as: "bend", push: 0.07 }, only: true },
    },
    // All that is born beside each other runs out at one speed: so the stroke itself goes on through the air, as a front that grows.
    {
      name: "front",
      spawn: { rate: 2400 },
      life: 0.42,
      from: { shape: "box", size: [0, 0, 0] },
      speed: 6,
      move: { drag: 3 },
      size: 0.05,
      sizeOverLife: [
        [0, 0.3],
        [1, 1.6],
      ],
      color: "@accent",
      alphaOverLife: [
        [0, 0],
        [0.25, 0.3],
        [1, 0],
      ],
      glow: 1.2,
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
  ],
});
