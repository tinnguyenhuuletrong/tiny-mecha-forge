import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "phun-hoa",
  title: "Phun hoa",
  concept: "He lights the whole box of fireworks at once: a fountain of gold behind the boat, and every spark ends in a small star.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "core",
      spawn: { rate: 40 },
      life: [0.08, 0.16],
      from: { shape: "cone", radius: 0.05, angle: 5 },
      speed: [4, 7],
      size: [0.1, 0.17],
      sizeOverLife: [
        [0, 1],
        [1, 0.2],
      ],
      color: ["#ffd02a", "#ffa010"],
      glow: 1.7,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.06 },
    },
    {
      name: "gold",
      spawn: { rate: 130 },
      life: [0.25, 0.6],
      from: { shape: "cone", radius: 0.06, angle: 17 },
      speed: [5, 10],
      move: { drag: 3, gravity: 2.5, floor: 0.02 },
      size: 0.02,
      color: ["#ffc81c", "#ff9210"],
      glow: 1.7,
      draw: { as: "trail", long: 0.1 },
    },
    {
      name: "stars",
      spawn: { onDeathOf: "gold", count: 1 },
      life: [0.06, 0.16],
      size: [0.05, 0.12],
      angle: [0, 360],
      sizeOverLife: [
        [0, 0.5],
        [0.4, 1],
        [1, 0],
      ],
      color: ["#fff2b0", "#ffc21c"],
      glow: 2.5,
      draw: { as: "sprite", look: "star" },
    },
    { name: "lamp", spawn: { count: 1 }, life: 0.5, space: "local", size: 3, color: "#ffb64a", glow: 2.5, draw: { as: "light" } },
  ],
});
