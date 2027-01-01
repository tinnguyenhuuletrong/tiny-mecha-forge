import { defineEffect, each } from "../src/forge.ts";

// One string. The bow plays four of these beside each other, the low ones thicker (`size` of the cue).
export default defineEffect({
  name: "four-strings",
  title: "Four strings",
  concept: "Where the hair of the bow went, the air is strung: a bright line, and beside it the blur of a string that shakes.",
  duration: 1,
  loop: true,
  layers: [
    // The blur: the same line, pulled away to both sides. What is oldest is farthest, so it opens like a string that was plucked.
    ...each([-1, 1], (side) => ({
      name: side < 0 ? "blur-under" : "blur-over",
      spawn: { rate: 500 },
      life: 0.5,
      size: 0.016,
      move: { wind: [0, side * 2.6, 0], drag: 5 },
      color: ["@accent", "@accent"],
      alpha: 0.55,
      alphaOverLife: [
        [0, 0.6],
        [0.4, 0.8],
        [1, 0],
      ],
      glow: 1.3,
      draw: { as: "ribbon" },
    })),
    {
      name: "string",
      spawn: { rate: 700 },
      life: 0.5,
      size: 0.02,
      sizeOverLife: [
        [0, 1],
        [1, 0.5],
      ],
      color: ["#fff4d8", "@accent"],
      alphaOverLife: [
        [0, 1],
        [0.6, 0.9],
        [1, 0],
      ],
      glow: 2,
      draw: { as: "ribbon" },
    },
  ],
});
