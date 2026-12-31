import { defineEffect } from "../src/forge.ts";

// The big tank gun: a white-hot star and a flash, a rolling black smoke ring, and a spray of grit kicked up behind the shell.
export default defineEffect({
  name: "drain-blast",
  title: "Drain blast",
  concept: "The tank gun fires: a hot star and a flash, a rolling ring of black smoke, and grit thrown up off the sand behind the shell.",
  duration: 0.05,
  layers: [
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.12,
      size: 0.8,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "#ffd27a",
      glow: 5,
      space: "local",
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
    {
      name: "smoke",
      spawn: { count: 12 },
      life: [0.8, 1.3],
      from: { shape: "cone", radius: 0.2, angle: 16 },
      speed: [1, 2.6],
      move: { drag: 2.5, gravity: -0.4 },
      size: [0.18, 0.28],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.9],
      ],
      color: ["#4a4d55", "#2a2c32"],
      alphaOverLife: [
        [0, 0.8],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-30, 30],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
    {
      name: "grit",
      spawn: { count: 16 },
      life: [0.4, 0.8],
      from: { shape: "cone", radius: 0.2, angle: 30 },
      speed: [3, 6],
      move: { gravity: 9.8, drag: 0.8, floor: 0.02 },
      size: [0.02, 0.035],
      color: ["#d9c48e", "#8a7650"],
      draw: { as: "mesh", mesh: "rock", face: "velocity" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.1,
      size: 3,
      color: "#ffb04a",
      glow: 5,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
