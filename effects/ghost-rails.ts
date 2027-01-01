import { defineEffect, each } from "../src/forge.ts";

// Played while he curls up: the line is there before the train. A rail is one trail: its head is at the end almost at once, its foot stays.
// A sleeper is a splinter that lies across, born where a guide dies that nobody sees.
const GAP = 0.5,
  STAY = 1.45;
export default defineEffect({
  name: "ghost-rails",
  title: "Ghost rails",
  concept: "Two lines of firelight shoot out over the floor, sleepers light up between them one by one: whoever stands on it knows what comes.",
  duration: 0.05,
  layers: [
    {
      name: "rails",
      spawn: { count: 2 },
      life: STAY + 0.15,
      from: { shape: "cone", radius: 0.3, angle: 0, fill: "surface", even: true },
      speed: 50,
      move: { drag: 10 },
      size: 0.06,
      color: "#ffb54a",
      glow: 2.4,
      alphaOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 4 },
      extra: { over: 0.04 },
    },
    ...each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], (i) => ({
      name: `guide-${i}`,
      spawn: { count: 1 },
      life: (0.35 + i * GAP) / 14,
      from: { shape: "cone" as const, angle: 0 },
      speed: 14,
      size: 0.01,
      alpha: 0.04,
      draw: { as: "sprite" as const, look: "soft" as const },
    })),
    ...each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], (i) => ({
      name: `sleeper-${i}`,
      spawn: { count: 1, onDeathOf: `guide-${i}` },
      life: STAY - 0.1 + i * 0.02,
      from: { shape: "ring" as const, even: true },
      speed: 0.05,
      size: 0.44,
      sizeOverLife: [
        [0, 0],
        [0.12, 1.1],
        [0.18, 1],
        [0.8, 1],
        [1, 0],
      ] as const,
      color: "#c9651f",
      glow: 1.5,
      draw: { as: "mesh" as const, mesh: "shard" as const, face: "velocity" as const },
    })),
  ],
});
