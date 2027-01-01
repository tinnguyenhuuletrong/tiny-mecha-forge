import { defineEffect, each } from "../src/forge.ts";

// A plate that is bowed at its edge shows its note: the sand jumps away from where the plate shakes, and lies down where it is still.
// Ernst Chladni showed it in 1787, with a violin bow. The figure here is a round plate: straight lines through the middle, circles, and
// loops round them.
//
//   seed (nobody sees it)  --dies-->  8 grains, evenly round the middle   = eight straight lines
//   heart of a loop        --dies-->  a small circle of grains            = a loop. It turns half a gap in its short life, so it lies between two lines
const SAND = ["#e6c68a", "#a87f45"] as const,
  /** It lies there from here on. */
  STILL = 0.62,
  /** A seed and a heart live so long. */
  WINK = 0.02,
  WAYS = 8,
  lies = {
    life: [1.3, 1.6] as const,
    size: [0.012, 0.026] as const,
    sizeOverLife: [
      [0, 0],
      [0.04, 1],
      [0.8, 1],
      [1, 0],
    ] as const,
    color: SAND,
    angle: [0, 360] as const,
    draw: { as: "mesh", mesh: "rock" } as const,
  };
export default defineEffect({
  name: "sand-figure",
  title: "Sand figure",
  concept: "He bows the floor itself. The sand jumps, hangs, and comes down as a picture of the note: what a cello looks like from the inside.",
  duration: 0.8,
  layers: [
    // ---- the blow
    {
      name: "shock",
      spawn: { count: 1 },
      life: 0.5,
      size: 2.6,
      sizeOverLife: [
        [0, 0.08],
        [0.3, 0.6],
        [1, 1],
      ],
      alphaOverLife: [
        [0, 1],
        [0.5, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring" },
      extra: { draw: { as: "bend", push: 0.1 }, blow: 14, only: true },
    },
    ...each([0, 0.1, 0.2, 0.32], (at, i) => ({
      name: `tone-${i}`,
      spawn: { count: 1, at },
      life: 0.5,
      size: 2.1,
      sizeOverLife: [
        [0, 0.06],
        [0.4, 0.6],
        [1, 1],
      ],
      color: "@accent",
      alpha: 0.9 - i * 0.17,
      alphaOverLife: [
        [0, 1],
        [0.5, 0.6],
        [1, 0],
      ],
      glow: 1.5,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    })),
    {
      name: "puff",
      spawn: { count: 22 },
      life: [0.5, 1],
      from: { shape: "ring", radius: 0.3 },
      speed: [2, 6],
      move: { drag: 4, gravity: -0.5, floor: 0.06 },
      size: [0.12, 0.24],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.8],
      ],
      color: ["#e2cfa4", "#b7a27c"],
      alpha: 0.4,
      alphaOverLife: [
        [0, 1],
        [0.4, 0.5],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
    // ---- all the sand jumps
    {
      name: "jump",
      spawn: { count: 150 },
      life: [0.45, 0.7],
      from: { shape: "cone", radius: 1.9, angle: 14 },
      speed: [1.4, 3.6],
      move: { gravity: 9.8, floor: 0.012 },
      size: [0.01, 0.024],
      color: SAND,
      angle: [0, 360],
      spin: [-600, 600],
      draw: { as: "mesh", mesh: "rock" },
    },
    // ---- and slides to where the floor is still
    {
      name: "seek",
      spawn: { count: 190, at: 0.16 },
      life: [0.4, 0.56],
      from: { shape: "ring", radius: 1.62 },
      speed: [-1.8, 1.4],
      move: { gravity: -1.5, floor: 0.012 },
      size: [0.01, 0.021],
      color: SAND,
      draw: { as: "mesh", mesh: "rock" },
      extra: { back: true, swirl: { size: 0.1, wide: 0.7 }, only: true },
    },
    // ---- the figure
    {
      name: "seeds",
      spawn: { count: 30, at: STILL - 0.1 },
      life: WINK,
      from: { shape: "sphere", radius: 0.012 },
      size: 0.01,
      alpha: 0.05,
      draw: { as: "sprite", look: "soft" },
    },
    { name: "lines", spawn: { onDeathOf: "seeds", count: WAYS }, from: { shape: "ring", radius: 0.36, even: true }, speed: [0, 14.6], move: { drag: 12, floor: 0.012 }, ...lies }, // prettier-ignore
    ...each([[1.6, 270], [0.36, 60]] as const, ([radius, count], i) => ({
      name: i ? "eye" : "rim",
      spawn: { count, at: STILL },
      from: { shape: "ring", radius },
      speed: [0, 0.35],
      move: { drag: 14, floor: 0.012 },
      ...lies,
    })), // prettier-ignore
    ...each([[1.08, 0.29, 44], [0.63, 0.13, 20]] as const, ([far, radius, count], i) => [
      {
        name: `hearts-${i}`,
        spawn: { count: WAYS, at: STILL - WINK },
        life: WINK,
        from: { shape: "ring", radius: far, even: true },
        move: { orbit: 180 / WAYS / WINK },
        size: 0.01,
        alpha: 0.05,
        draw: { as: "sprite", look: "soft" },
      },
      { name: `loops-${i}`, spawn: { onDeathOf: `hearts-${i}`, count }, from: { shape: "ring", radius }, speed: [0, 0.35], move: { drag: 14, floor: 0.012 }, ...lies },
    ]).flat(), // prettier-ignore
    // ---- where it is still, it glows for a moment: the note is found
    {
      name: "found",
      spawn: { count: 1, at: STILL },
      life: 0.5,
      size: 1.9,
      color: "@accent",
      alpha: 0.25,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [1, 0],
      ],
      glow: 1.2,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.8,
      size: 5,
      color: "@accent",
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [0.4, 0.4],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
