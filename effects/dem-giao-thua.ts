import { defineEffect, each } from "../src/forge.ts";

// The rocket throws out five seeds, each with a wind of its own, and each seed opens as a ball of sparks: five balls round a heart.
export default defineEffect({
  name: "dem-giao-thua",
  title: "Đêm giao thừa",
  concept: "Midnight. Rockets go up behind him, and each opens as a mai blossom, made of nothing but sparks.",
  duration: 0.75,
  layers: [
    {
      name: "rocket",
      spawn: { rate: 4 },
      life: [0.42, 0.6],
      from: { shape: "cone", radius: 0.4, angle: 17 },
      speed: [6.4, 7.6],
      move: { gravity: 4, drag: 0.4 },
      size: 0.03,
      color: "#ffd27a",
      glow: 3,
      draw: { as: "trail", long: 0.22 },
    },
    {
      name: "pop",
      spawn: { onDeathOf: "rocket", count: 1 },
      life: 0.12,
      size: 0.6,
      angle: [0, 360],
      color: "#ffe28a",
      glow: 4,
      draw: { as: "sprite", look: "star" },
    },
    ...each(
      [0, 1.2566, 2.5133, 3.7699, 5.0265],
      (a, i) =>
        ({
          name: `seed-${i}`,
          spawn: { onDeathOf: "rocket", count: 1 },
          life: 0.19,
          move: { drag: 30, wind: [90 * Math.sin(a), 90 * Math.cos(a), 0] },
          size: 0.05,
          color: "#ffc81c",
          glow: 2,
          draw: { as: "sprite", look: "disc" },
        }) as const,
    ),
    ...each(
      [0, 1.2566, 2.5133, 3.7699, 5.0265],
      (_, i) =>
        ({
          name: `light-${i}`,
          spawn: { onDeathOf: `seed-${i}`, count: 1 },
          life: 0.6,
          size: 0.4,
          sizeOverLife: [
            [0, 0.3],
            [0.2, 0.9],
            [1, 1],
          ],
          color: "#ffc400",
          alpha: 1,
          alphaOverLife: [
            [0, 1],
            [0.4, 0.7],
            [1, 0],
          ],
          glow: 1.3,
          draw: { as: "sprite", look: "soft", blend: "add" },
        }) as const,
    ),
    ...each(
      [0, 1.2566, 2.5133, 3.7699, 5.0265],
      (_, i) =>
        ({
          name: `petal-${i}`,
          spawn: { onDeathOf: `seed-${i}`, count: 24 },
          life: [0.6, 0.85],
          from: { shape: "sphere", fill: "surface" },
          speed: 2.3,
          move: { drag: 8, gravity: 0.5 },
          size: 0.036,
          color: ["#ffdc1c", "#ffb400"],
          glow: 2,
          sizeOverLife: [
            [0, 1],
            [0.6, 1],
            [1, 0],
          ],
          draw: { as: "trail", long: 0.12 },
        }) as const,
    ),
    {
      name: "heart",
      spawn: { onDeathOf: "rocket", count: 16 },
      life: [0.75, 1],
      from: { shape: "sphere" },
      speed: 1.3,
      move: { drag: 5 },
      size: 0.045,
      color: ["#ff2a18", "#ff5a2a"],
      glow: 1.6,
      sizeOverLife: [
        [0, 1],
        [0.6, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.1 },
    },
    {
      name: "lamp",
      spawn: { onDeathOf: "rocket", count: 1 },
      life: 0.5,
      size: 5,
      color: "#ffc060",
      glow: 4,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
