import { defineEffect, each } from "../src/forge.ts";

// Five seeds, each with a wind of its own, and where a seed ends a petal opens: that is how five rings become a blossom.
export default defineEffect({
  name: "coc-mai",
  title: "Cọc mai",
  concept: "Lion dancers leap from post to post, and the posts are called plum blossoms. So one opens under his paws when he leaps, drawn in light.",
  duration: 0.1,
  layers: [
    ...each(
      [0, 1.2566, 2.5133, 3.7699, 5.0265],
      (a, i) =>
        ({
          name: `seed-${i}`,
          spawn: { count: 1 },
          life: 0.09,
          move: { drag: 60, wind: [500 * Math.sin(a), 0, 500 * Math.cos(a)] },
          size: 0.06,
          color: "#ffc81c",
          glow: 2,
          draw: { as: "sprite", look: "disc", face: "axis" },
        }) as const,
    ),
    ...each(
      [0, 1.2566, 2.5133, 3.7699, 5.0265],
      (_, i) =>
        ({
          name: `light-${i}`,
          spawn: { onDeathOf: `seed-${i}`, count: 1 },
          life: 0.6,
          size: 0.52,
          sizeOverLife: [
            [0, 0.1],
            [0.18, 1.05],
            [0.3, 1],
            [1, 1],
          ],
          color: "#ffc400",
          alpha: 1,
          alphaOverLife: [
            [0, 1],
            [0.6, 0.8],
            [1, 0],
          ],
          glow: 1.4,
          draw: { as: "sprite", look: "soft", blend: "add", face: "axis" },
        }) as const,
    ),
    ...each(
      [0, 1.2566, 2.5133, 3.7699, 5.0265],
      (_, i) =>
        ({
          name: `petal-${i}`,
          spawn: { onDeathOf: `seed-${i}`, count: 1 },
          life: 0.6,
          size: 0.47,
          sizeOverLife: [
            [0, 0.1],
            [0.18, 1.05],
            [0.3, 1],
            [1, 1],
          ],
          color: "#ffc81c",
          alphaOverLife: [
            [0, 1],
            [0.6, 1],
            [1, 0],
          ],
          glow: 2,
          draw: { as: "sprite", look: "ring", face: "axis" },
        }) as const,
    ),
    {
      name: "heart",
      spawn: { count: 1 },
      life: 0.42,
      size: 0.7,
      sizeOverLife: [
        [0, 0.2],
        [0.5, 1],
        [1, 1],
      ],
      color: "#ff4a2a",
      glow: 2,
      alphaOverLife: [
        [0, 1],
        [0.6, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "star", face: "axis" },
    },
    {
      name: "petals",
      spawn: { count: 18 },
      life: [0.6, 1.1],
      from: { shape: "ring", radius: 0.3 },
      speed: [1.2, 3],
      move: { drag: 2, gravity: -0.6, orbit: 90 },
      size: [0.04, 0.065],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-300, 300],
      color: ["#ffd21c", "#ff8fb0"],
      glow: 1.25,
      draw: { as: "sprite", look: "spark" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.5,
      size: 3,
      color: "#ffc040",
      glow: 2.5,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
