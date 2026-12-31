import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "shears-wink",
  title: "Shears wink",
  concept: "Only a pair of shears on a table. But now and then the steel winks, and a crumb of chalk jumps off the blade.",
  duration: 2,
  loop: true,
  layers: [
    {
      name: "wink",
      spawn: { count: 1, at: 0.3 },
      life: 0.32,
      size: 0.18,
      sizeOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0],
      ],
      spin: 90,
      color: "#f4f8ff",
      glow: 2.5,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "crumbs",
      spawn: { count: 3, at: 0.35 },
      life: [0.35, 0.5],
      from: { shape: "cone", angle: 40 },
      speed: [0.6, 1.1],
      move: { gravity: 5, floor: 0.02 },
      size: [0.01, 0.018],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: "#ece4cf",
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
