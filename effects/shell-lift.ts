import { defineEffect } from "../src/forge.ts";

// When he lifts off to change, steam and grit blow out from under the shell in one hot breath, and a ring of dust runs out flat.
export default defineEffect({
  name: "shell-lift",
  title: "Shell lift",
  concept: "The shell lifts off the sand: a hot breath of white steam blows out from under it, grit scatters, and a pale ring runs out flat.",
  duration: 0.25,
  layers: [
    {
      name: "steam",
      spawn: { count: 16 },
      life: [0.6, 1.1],
      from: { shape: "cone", radius: 0.5, angle: 35 },
      speed: [1.5, 3.5],
      move: { drag: 2, gravity: -0.3 },
      size: [0.14, 0.22],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.8],
      ],
      color: ["#ffffff", "#dceff6"],
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-30, 30],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "grit",
      spawn: { count: 14 },
      life: [0.4, 0.8],
      from: { shape: "ring", radius: 0.6 },
      speed: [1.5, 3],
      move: { gravity: 9.8, drag: 0.8, floor: 0.02 },
      size: [0.015, 0.025],
      color: ["#f0e2b4", "#b89f64"],
      draw: { as: "mesh", mesh: "rock", face: "velocity" },
    },
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.45,
      size: 0.5,
      sizeOverLife: [
        [0, 0.4],
        [1, 2.6],
      ],
      color: "#f2ead2",
      alphaOverLife: [
        [0, 0.6],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", face: "axis", soft: 0.1 },
    },
  ],
});
