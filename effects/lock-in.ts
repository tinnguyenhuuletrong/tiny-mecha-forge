import { defineEffect } from "../src/forge.ts";

// The moment all his parts are home. Short, and bright enough to be seen on a small screen.
export default defineEffect({
  name: "lock-in",
  title: "Lock in",
  concept: "Clack: the last plate is home. A flash between the plates, hot sparks out of every seam, and a few stars of fresh paint.",
  duration: 0.4,
  layers: [
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.14,
      size: 0.8,
      sizeOverLife: [
        [0, 0.6],
        [1, 1],
      ],
      color: "#bfeaff",
      glow: 2.5,
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
    {
      name: "sparks",
      spawn: { count: 36 },
      life: [0.25, 0.55],
      from: { shape: "sphere", radius: 0.45, fill: "surface" },
      speed: [1.5, 4],
      move: { gravity: 8, drag: 1.5, floor: 0.02 },
      size: [0.012, 0.022],
      color: ["#ffd070", "#fff4d0"],
      glow: 6,
      alphaOverLife: [
        [0, 1],
        [0.6, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.05, blend: "add" },
    },
    {
      name: "stars",
      spawn: { count: 7, at: 0.05 },
      life: [0.3, 0.6],
      from: { shape: "sphere", radius: 0.7, fill: "surface" },
      speed: 0.2,
      move: { gravity: -0.6 },
      size: [0.07, 0.16],
      sizeOverLife: [
        [0, 0],
        [0.3, 1],
        [1, 0],
      ],
      color: ["#8fdcff", "#ffffff"],
      glow: 4,
      spin: [-120, 120],
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    { name: "light", spawn: { count: 1 }, life: 0.16, size: 3, color: "#9fdcff", glow: 4, draw: { as: "light" } },
  ],
});
