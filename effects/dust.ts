import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "dust",
  title: "Landing dust",
  concept: "Heavy feet hit the ground: a low ring of dust runs away over the floor, and small stones jump.",
  duration: 0.05,
  layers: [
    {
      name: "cloud",
      spawn: { count: 26 },
      life: [0.5, 1],
      from: { shape: "ring", radius: 0.3 },
      speed: [1.4, 3],
      move: { drag: 4, gravity: -0.3, floor: 0.1 },
      size: [0.12, 0.24],
      sizeOverLife: [
        [0, 0.4],
        [0.3, 1],
        [1, 1.5],
      ],
      color: ["#cbbfa8", "#9c907c"],
      alphaOverLife: [
        [0, 0.75],
        [0.5, 0.5],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-40, 40],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "stones",
      spawn: { count: 14 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.4, angle: 50 },
      speed: [1.5, 3.6],
      move: { gravity: 9.8, floor: 0.02 },
      size: [0.012, 0.035],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#8b8172", "#5f584d"],
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
