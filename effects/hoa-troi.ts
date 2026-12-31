import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "hoa-troi",
  title: "Hoa trôi",
  concept: "What the flower boat leaves behind it: petals, pink and yellow, that swim away in the air.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "dao",
      spawn: { rate: 13 },
      life: [0.7, 1.4],
      from: { shape: "cone", radius: 0.14, angle: 22 },
      speed: [1.4, 3],
      move: { drag: 1.6, gravity: 0.5, wave: { size: 0.05, speed: 1 }, inherit: 0.2, floor: 0.02 },
      size: [0.035, 0.06],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-300, 300],
      color: ["#ff9dba", "#ee4f82"],
      glow: 1.25,
      draw: { as: "sprite", look: "spark" },
    },
    {
      name: "mai",
      spawn: { rate: 13 },
      life: [0.7, 1.4],
      from: { shape: "cone", radius: 0.14, angle: 22 },
      speed: [1.4, 3],
      move: { drag: 1.6, gravity: 0.5, wave: { size: 0.05, speed: 1 }, inherit: 0.2, floor: 0.02 },
      size: [0.035, 0.06],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-300, 300],
      color: ["#ffe066", "#f7b800"],
      glow: 1.25,
      draw: { as: "sprite", look: "spark" },
    },
  ],
});
