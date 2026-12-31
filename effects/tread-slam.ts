import { defineEffect } from "../src/forge.ts";

// The tank comes down on its tracks: a dust wall rises, grit flies, sparks scrape off the track plates sideways, and a flash lights the sand.
export default defineEffect({
  name: "tread-slam",
  title: "Tread slam",
  concept: "A tank drops onto its tracks: a dust wall climbs, grit flies, sparks scrape off the track plates, and a flash lights the beach.",
  duration: 0.05,
  layers: [
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.6,
      size: 0.7,
      sizeOverLife: [
        [0, 0.4],
        [1, 3.2],
      ],
      color: "#d8c48e",
      alphaOverLife: [
        [0, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", face: "axis", soft: 0.1 },
    },
    {
      name: "wall",
      spawn: { count: 26 },
      life: [0.7, 1.2],
      from: { shape: "ring", radius: 0.8 },
      speed: [2, 4.5],
      move: { drag: 3, gravity: -0.4, floor: 0.1 },
      size: [0.18, 0.3],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.6],
      ],
      color: ["#e6d6a4", "#b8a06a"],
      alphaOverLife: [
        [0, 0.85],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-40, 40],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "grit",
      spawn: { count: 22 },
      life: [0.4, 0.8],
      from: { shape: "ring", radius: 0.6 },
      speed: [2, 5],
      move: { gravity: 9.8, drag: 0.8, floor: 0.02 },
      size: [0.02, 0.035],
      color: ["#f0e2b4", "#a8905a"],
      draw: { as: "mesh", mesh: "rock", face: "velocity" },
    },
    {
      name: "sparks",
      spawn: { count: 34 },
      life: [0.2, 0.45],
      from: { shape: "ring", radius: 0.7 },
      speed: [2, 6],
      move: { gravity: 9.8, drag: 1.2, floor: 0.02 },
      size: [0.012, 0.024],
      sizeOverLife: [
        [0, 1],
        [1, 0],
      ],
      color: ["#fff0b8", "#ff8a2e"],
      glow: 6,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.04 },
    },
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.2,
      size: 3,
      color: "#ffe2b0",
      glow: 2,
      alphaOverLife: [
        [0, 0.8],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
