import { defineEffect } from "../src/forge.ts";

// +z is up, out of the stack. Three white puffs every 0.6 seconds: a chuff, as the engine breathes. A few cinders ride up with them.
export default defineEffect({
  name: "stack-steam",
  title: "Stack steam",
  concept: "A steam engine breathing: white clouds leave the stack in chuffs, and a few hot cinders climb with them and fall back.",
  duration: 0.6,
  loop: true,
  layers: [
    {
      name: "chuff",
      spawn: { count: 3 },
      life: [1.4, 2.2],
      from: { shape: "cone", radius: 0.1, angle: 8 },
      speed: [1.4, 2.4],
      move: { drag: 1.6, gravity: -0.5 },
      size: [0.22, 0.3],
      sizeOverLife: [
        [0, 0.5],
        [1, 2.2],
      ],
      color: ["#f4f2ec", "#d6d9dc"],
      alphaOverLife: [
        [0, 0.9],
        [0.5, 0.6],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-30, 30],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
    {
      name: "cinders",
      spawn: { rate: 4 },
      life: [0.5, 1.1],
      from: { shape: "cone", radius: 0.1, angle: 25 },
      speed: [2, 4],
      move: { gravity: 9.8, drag: 1.2 },
      size: [0.012, 0.02],
      color: ["#ffd04a", "#ff8a14"],
      glow: 4,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.02 },
    },
  ],
});
