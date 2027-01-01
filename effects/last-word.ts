import { defineEffect } from "../src/forge.ts";

// Two ways one after the other: the nibs write a ring round him, and when that is done, others take their places and go for somebody.
// They wait with `at`, not with `onDeathOf`: so the arena knows when they land. For that the ring has to end where the next ones start.
// The full stop is an effect of its own, full-stop.ts: it falls, so it needs to know where up is.
const WRITE = 0.44,
  GO = 0.42,
  TURN = 180 / WRITE, // half a turn: then the twelve places are the same again
  FAR = 0.25 + (9.5 / 8) * (1 - Math.exp(-8 * WRITE));
export default defineEffect({
  name: "last-word",
  title: "The last word",
  concept: "A dozen gold nibs fly out of his chest and write a ring of ink round him in the air. Then each one turns, and signs.",
  duration: WRITE + 0.05,
  layers: [
    {
      name: "writing",
      spawn: { count: 12 },
      life: WRITE,
      from: { shape: "ring", radius: 0.25, even: true },
      speed: 9.5,
      move: { drag: 8, orbit: TURN },
      size: 0.14,
      color: ["#2c4fe0", "@main"],
      glow: 1.15,
      draw: { as: "trail", long: 0.22 },
    },
    {
      name: "nibs",
      spawn: { count: 12 },
      life: WRITE,
      from: { shape: "ring", radius: 0.25, even: true },
      speed: 9.5,
      move: { drag: 8, orbit: TURN },
      size: 0.36,
      sizeOverLife: [
        [0, 0.3],
        [0.3, 1],
      ],
      color: "@accent",
      glow: 1.4,
      draw: { as: "mesh", mesh: "shard", face: "velocity" },
    },
    {
      name: "strokes",
      spawn: { count: 12, at: WRITE },
      life: GO,
      from: { shape: "ring", radius: FAR, even: true },
      speed: 1.2,
      move: { orbit: TURN * 0.35 },
      size: 0.14,
      color: ["#2c4fe0", "@main"],
      glow: 1.15,
      draw: { as: "trail", long: 0.24 },
      extra: { seek: { long: 3, wide: 0.15 } },
    },
    {
      name: "signing",
      spawn: { count: 12, at: WRITE },
      life: GO,
      from: { shape: "ring", radius: FAR, even: true },
      speed: 1.2,
      move: { orbit: TURN * 0.35 },
      size: 0.36,
      color: "@accent",
      glow: 1.4,
      draw: { as: "mesh", mesh: "shard", face: "velocity" },
      extra: { seek: { long: 3, wide: 0.15 } },
    },
    {
      name: "drips",
      spawn: { count: 5, onDeathOf: "nibs" },
      life: [0.4, 0.7],
      from: { shape: "sphere" },
      speed: [0.3, 1.4],
      move: { gravity: 7, floor: 0.02 },
      size: [0.02, 0.05],
      sizeOverLife: [
        [0, 1],
        [0.7, 1],
        [1, 0],
      ],
      color: ["@main", "#17171f"],
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
