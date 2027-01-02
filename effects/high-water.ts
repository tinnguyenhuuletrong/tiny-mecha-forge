import { defineEffect, each } from "../src/forge.ts";

// The wave is one body of water: all of it is born at once across his way and goes ahead at one speed. The middle starts first, so the front is round.
// What stays on the floor behind it is born by a `run` of the same speed.
const FAST = 5.6,
  LONG = 4.5,
  TIME = LONG / FAST;
export default defineEffect({
  name: "high-water",
  title: "High water",
  concept:
    "He opens the lock and the canal comes out: one wide wave rolls over the floor, with the lanterns of the boats on its white top, and leaves the floor wet.",
  duration: TIME + 0.05,
  layers: [
    {
      name: "wet", // the floor behind it, dark and smooth
      spawn: { rate: 90, long: TIME },
      life: [0.9, 1.2],
      size: [0.6, 0.9],
      sizeOverLife: [
        [0, 0.6],
        [0.2, 1],
        [1, 1],
      ],
      color: ["#0d4a55", "#126a70"],
      alpha: 0.36,
      alphaOverLife: [
        [0, 0],
        [0.1, 1],
        [0.6, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "soft", face: "axis" },
      extra: { run: { long: LONG, wide: 3.6 }, over: 0.02, only: true },
    },
    {
      name: "lamps", // what the wet floor shows of them
      spawn: { rate: 26, long: TIME },
      life: [0.6, 1.1],
      size: [0.07, 0.16],
      color: ["#ffd76e", "#ff9ec0"],
      glow: 2,
      alphaOverLife: [
        [0, 0],
        [0.3, 1],
        [0.5, 0.4],
        [0.7, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "soft", blend: "add", face: "axis" },
      extra: { run: { long: LONG, wide: 3.2 }, over: 0.03, only: true },
    },
    {
      name: "foam", // it stays behind the wave, and dries
      spawn: { rate: 110, long: TIME },
      life: [0.35, 0.8],
      size: [0.07, 0.17],
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 0.5],
      ],
      color: ["#ffffff", "#bff0e6"],
      alpha: 0.85,
      alphaOverLife: [
        [0, 1],
        [0.5, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke", face: "axis" },
      extra: { run: { long: LONG, wide: 3.9 }, over: 0.05, only: true },
    },
    ...each([1.7, 3, 4], (wide, i) => ({
      name: `water-${i}`,
      spawn: { count: 70 + i * 35, at: i * 0.05 },
      life: [TIME * 0.9, TIME] as const,
      from: { shape: "box" as const, size: [wide, 0.75, 0.3] as const },
      speed: FAST,
      move: { gravity: 2.4, floor: 0.05 },
      size: [0.09, 0.17] as const,
      sizeOverLife: [
        [0, 0],
        [0.12, 1],
        [1, 1],
      ] as const,
      color: ["#0a5566", "#23a892"] as const,
      alphaOverLife: [
        [0, 1],
        [0.84, 1],
        [1, 0],
      ] as const,
      draw: { as: "trail" as const, long: 0.2 },
    })),
    {
      name: "lanterns", // of all the boats that it took along
      spawn: { count: 7, at: 0.05 },
      life: TIME + 0.1,
      from: { shape: "box", size: [3.2, 0.1, 0.3] },
      speed: FAST - 0.3,
      move: { gravity: 2, floor: 0.12, wave: { size: 0.05, speed: 2 } },
      size: [0.12, 0.17],
      color: ["#ffc94e", "#ff4f93"],
      glow: 1.8,
      draw: { as: "mesh", mesh: "rock" },
      extra: { over: 1 },
    },
    {
      name: "spray",
      spawn: { rate: 220, long: TIME * 0.5 },
      life: [0.4, 0.7],
      from: { shape: "box", size: [2.6, 0.2, 0.2] },
      speed: [FAST, FAST + 2.5],
      move: { gravity: 6, floor: 0.03 },
      size: [0.02, 0.045],
      color: ["#ffffff", "#8fe6da"],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "mesh", mesh: "rock" },
      extra: { over: 0.85 },
    },
    // Its white top, as high as his chest. Without `over` it is a white line in the middle of the wave.
    ...each([1.7, 3, 4], (wide, i) => ({
      name: `crest-${i}`,
      spawn: { count: 26 + i * 16, at: i * 0.05 },
      life: TIME,
      from: { shape: "box" as const, size: [wide + 0.1, 0.1, 0.1] as const },
      speed: FAST + 0.3,
      move: { gravity: 2.4, floor: 0.08 },
      size: [0.1, 0.18] as const,
      sizeOverLife: [
        [0, 0],
        [0.12, 1],
        [0.8, 1.1],
        [1, 0.6],
      ] as const,
      color: ["#ffffff", "#d3f6ee"] as const,
      alphaOverLife: [
        [0, 1],
        [0.85, 1],
        [1, 0],
      ] as const,
      angle: [0, 360] as const,
      spin: [-200, -60] as const,
      draw: { as: "sprite" as const, look: "smoke" as const },
      extra: { over: 0.85 },
    })),
    {
      name: "glow",
      spawn: { count: 1 },
      life: TIME,
      speed: FAST,
      size: 2.6,
      color: "#ffc07a",
      glow: 1.2,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
