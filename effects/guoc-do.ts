import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "guoc-do",
  title: "Guốc đỏ",
  concept: "It trots through a street that is red with firecracker paper: every gold hoof flicks up a scrap or two.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "paper",
      spawn: { rate: 8 },
      life: [0.5, 0.8],
      from: { shape: "cone", radius: 0.06, angle: 40 },
      speed: [0.9, 1.7],
      move: { gravity: 4, drag: 1.4, floor: 0.012 },
      size: [0.032, 0.05],
      sizeOverLife: [
        [0, 0.4],
        [0.15, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#f0200f", "#ff5a4c"],
      angle: [0, 360],
      spin: [-600, 600],
      draw: { as: "mesh", mesh: "card" },
    },
  ],
});
