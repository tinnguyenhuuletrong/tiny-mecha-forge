import { defineEffect } from "../src/forge.ts";

// Discs are born in the middle of the club, and it leaves them behind. They shrink fast at first and then slowly: the trail is as wide
// as the club at the club, and a long thin horn at the far end.
export default defineEffect({
  name: "moonsweep",
  title: "Moon sweep",
  concept:
    "The pestle draws a new moon in the air: gold with a pale outer edge, thick at the club, a sharp horn at the end, and grains of it fall out slowly.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "crescent",
      spawn: { rate: 1200 },
      life: 0.24,
      size: 0.14,
      sizeOverLife: [
        [0, 1],
        [0.12, 0.72],
        [0.35, 0.3],
        [1, 0],
      ],
      color: "#f2ae2e",
      glow: 1.2,
      draw: { as: "sprite", look: "disc" },
    },
    {
      // It shoots 0.1 m out toward the tip and stops: the outer edge.
      name: "edge",
      spawn: { rate: 1200 },
      life: 0.24,
      from: { shape: "cone", angle: 0 },
      speed: 20,
      move: { drag: 200 },
      size: 0.045,
      sizeOverLife: [
        [0, 1],
        [0.12, 0.72],
        [0.35, 0.3],
        [1, 0],
      ],
      color: "#fff0c4",
      glow: 1.6,
      draw: { as: "sprite", look: "disc" },
    },
    {
      name: "grains",
      spawn: { rate: 60 },
      life: [0.4, 0.8],
      from: { shape: "box", size: [0.12, 0.12, 0.3] },
      speed: [0, 0.2],
      move: { inherit: 0.15, drag: 3, gravity: 1.6 },
      size: [0.012, 0.026],
      sizeOverLife: [
        [0, 1],
        [0.6, 0.8],
        [1, 0],
      ],
      color: ["#fff6dc", "#ffc93c"],
      glow: 1.6,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
