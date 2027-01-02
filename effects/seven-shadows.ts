import { defineEffect, each } from "../src/forge.ts";

// His own shape, drawn in points on his skin, flies at them as one body: "whole".
export default defineEffect({
  name: "seven-shadows",
  title: "Seven shadows",
  concept: "He calls the flock, and the flock is himself: shapes of light step out of his body one by one and stoop on them.",
  duration: 1.2,
  layers: [
    ...each([0, 0.24, 0.48, 0.72], (at, i) => ({
      name: `shadow-${i}`,
      spawn: { count: 1400, at },
      life: 0.5,
      size: [0.022, 0.036] as const,
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 0.8],
      ] as const,
      color: [i % 2 ? "#ffd27a" : "#7ff0ee", i % 2 ? "@accent" : "@main"] as const,
      glow: 1.5,
      alphaOverLife: [
        [0, 0],
        [0.15, 0.9],
        [0.9, 0.8],
        [1, 0],
      ] as const,
      draw: { as: "sprite" as const, look: "soft" as const, blend: "add" as const },
      extra: { from: "skin" as const, seek: { long: 4, whole: true }, only: true },
    })),
    ...each([0, 0.24, 0.48, 0.72], (at, i) => ({
      name: `feather-${i}`,
      spawn: { count: 5, at },
      life: 0.5,
      from: { shape: "sphere" as const, radius: 0.5 },
      size: 0.05,
      color: ["#fff0c8", "@accent"] as const,
      glow: 2.4,
      draw: { as: "trail" as const, long: 0.14, blend: "add" as const },
      extra: { seek: { long: 4, wide: 0.5 } },
    })),
    ...each([0, 1, 2, 3], (i) => ({
      name: `strike-${i}`,
      spawn: { count: 3, onDeathOf: `feather-${i}` },
      life: [0.3, 0.7] as const,
      from: { shape: "sphere" as const },
      speed: [1, 4] as const,
      move: { drag: 3, gravity: 2 },
      size: [0.03, 0.06] as const,
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ] as const,
      color: ["@second", "@accent"] as const,
      spin: [-600, 600] as const,
      draw: { as: "mesh" as const, mesh: "card" as const },
    })),
    {
      name: "glare",
      spawn: { count: 1 },
      life: 1,
      size: 2.5,
      color: "#8ff0ee",
      glow: 1.4,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
