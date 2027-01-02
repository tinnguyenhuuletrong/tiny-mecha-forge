import { defineEffect, each } from "../src/forge.ts";

// The horn is drawn by scouts that hardly anybody sees. Each flies the same bow for a longer time, and where it stops, a piece of
// the horn breaks out that points the same way. At the top two more rows of scouts go on, left and right: the fork.
const TRUNK = each([0, 1, 2, 3, 4, 5, 6], (i) => ({ i, at: 0.015 + 0.027 * i })),
  FORK = each([0, 1, 2, 3], (i) => ({ i, at: 0.015 + 0.03 * i })),
  scout = { size: 0.01, alpha: 0.03, draw: { as: "sprite", look: "soft" } } as const,
  solid = { as: "mesh", mesh: "shard", face: "velocity" } as const,
  /** Breaks out a little too far, stands, and is pulled back down, the tip first. */
  breaks = (u: number) =>
    [
      [0, 0],
      [0.07, 1.2],
      [0.13, 1],
      [0.86 - 0.12 * u, 1],
      [0.98 - 0.12 * u, 0],
      [1, 0],
    ] as const;
export default defineEffect({
  name: "golden-horn",
  title: "Golden horn",
  concept:
    "The beetle king opens his shell, and the floor obeys: his own forked horn, taller than any of them, breaks out in gold under everybody he means, and bows over them.",
  duration: 0.1,
  layers: [
    { ...scout, name: "foot", spawn: { count: 3 }, life: 0.01, speed: 0, extra: { from: "target", over: 0.03 } }, // one for each of three
    { ...scout, name: "side", spawn: { count: 1, onDeathOf: "foot" }, life: 0.01, from: { shape: "ring", radius: 0.55, even: true }, speed: -2.6 }, // the horn stands beside him and bows over him
    {
      name: "crack",
      spawn: { count: 3, at: 0.01 },
      life: 1.7,
      size: 0.9,
      color: ["#2a1d10", "#ffb21f"],
      alpha: 0.55,
      alphaOverLife: [
        [0, 1],
        [0.7, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke", face: "axis" },
      extra: { from: "target", over: 0.03, draw: { as: "mark", heat: 1 }, only: true },
    },
    ...each(TRUNK, ({ i, at }) => ({
      ...scout,
      name: `way-${i}`,
      spawn: { count: 1, onDeathOf: "side" },
      life: at,
      from: { shape: "cone" as const, angle: 0 },
      speed: 13,
      move: { gravity: 40, inherit: 1 },
    })),
    ...each(TRUNK, ({ i }) => ({
      name: `trunk-${i}`,
      spawn: { count: 4, onDeathOf: `way-${i}` },
      life: 1.45 - 0.025 * i,
      from: { shape: "ring" as const, radius: 0.13 - 0.009 * i, even: true },
      speed: 0,
      move: { inherit: 0.001 }, // it stays, but it knows which way the scout went
      size: [1, 0.92, 0.82, 0.68, 0.52, 0.42, 0.36][i]!,
      sizeOverLife: breaks(i / 10),
      color: (["#a8701c", "#c4902b", "#e6b64a"] as const)[i % 3]!,
      draw: solid,
    })),
    {
      name: "knob", // where the horn splits
      spawn: { count: 1, onDeathOf: "way-6" },
      life: 1.28,
      size: 0.17,
      sizeOverLife: breaks(0.6),
      color: "#c4902b",
      draw: { as: "mesh", mesh: "rock" },
    },
    ...each(FORK, ({ i, at }) => ({
      ...scout,
      name: `fork-${i}`,
      spawn: { count: 2, onDeathOf: "way-6" },
      life: at,
      from: { shape: "ring" as const, radius: 0.02, even: true },
      speed: 5.4,
      move: { gravity: -75, inherit: 0.55 },
    })),
    ...each(FORK, ({ i }) => ({
      name: `tip-${i}`,
      spawn: { count: 3, onDeathOf: `fork-${i}` },
      life: 1.25 - 0.025 * i,
      from: { shape: "ring" as const, radius: 0.05 - 0.014 * i, even: true },
      speed: 0,
      move: { inherit: 0.001 },
      size: [0.36, 0.48, 0.55, 0.52][i]!,
      sizeOverLife: breaks(0.7 + i / 10),
      color: (["#c4902b", "#e6b64a", "#ffd778", "#ffe7a6"] as const)[i]!,
      draw: solid,
    })),
    {
      name: "ring",
      spawn: { count: 1, onDeathOf: "foot" },
      life: 0.4,
      size: 1.05,
      sizeOverLife: [
        [0, 0.2],
        [0.4, 0.8],
        [1, 1],
      ],
      color: "#ffc247",
      alpha: 0.3,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 1.6,
      draw: { as: "sprite", look: "ring", face: "axis", blend: "add" },
    },
    {
      name: "dust",
      spawn: { count: 3, onDeathOf: "side" },
      life: [0.6, 1.1],
      from: { shape: "ring", radius: 0.25 },
      speed: [0.8, 2.2],
      move: { drag: 3, gravity: -0.4, floor: 0.08 },
      size: [0.18, 0.36],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.3],
      ],
      color: ["#e9c878", "#a87a35"],
      alpha: 0.7,
      alphaOverLife: [
        [0, 0],
        [0.1, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
    {
      name: "stones",
      spawn: { count: 7, onDeathOf: "side" },
      life: [0.6, 1],
      from: { shape: "cone", radius: 0.2, angle: 48 },
      speed: [2.5, 6],
      move: { gravity: 9.8, drag: 0.5, floor: 0.03 },
      size: [0.03, 0.09],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#4b4038", "#c4902b"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: { as: "mesh", mesh: "rock" },
    },
    { ...scout, name: "wait", spawn: { count: 1, onDeathOf: "foot" }, life: 1.15 },
    {
      name: "glints", // what is left of the horn
      spawn: { count: 12, onDeathOf: "wait" },
      life: [0.3, 0.65],
      from: { shape: "box", size: [1, 0.3, 4] },
      speed: [0.2, 1],
      move: { gravity: -0.6, floor: 0.05 },
      size: [0.02, 0.05],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#fff0c0", "#ffb21f"],
      glow: 3,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
  ],
});
