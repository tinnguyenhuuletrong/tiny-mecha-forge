import { defineEffect } from "../src/forge.ts";

// The lower bit of the double axe drags on the ground as he runs: a fan of hot sparks that fly back behind him and fall.
export default defineEffect({
  name: "axe-scrape",
  title: "Axe scrape",
  concept: "The lower axe edge drags over the ground on each run: a fan of hot sparks that streams back and drops.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "sparks",
      spawn: { rate: 45 },
      life: [0.2, 0.45],
      from: { shape: "cone", radius: 0.2, angle: 35 },
      speed: [1.5, 4],
      move: { gravity: 9.8, drag: 1.2, floor: 0.02 },
      size: [0.012, 0.022],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#fff0c0", "#ff8a2e"],
      glow: 6,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.04 },
    },
  ],
});
