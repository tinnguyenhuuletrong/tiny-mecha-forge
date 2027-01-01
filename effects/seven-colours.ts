import { defineEffect, each } from "../src/forge.ts";

// Two wings of colour stand out of his sides, seven stripes in each. He turns, and the two fans close to one wheel.
// A stripe is a ribbon whose tip is so far out; `sizeOverLife` cuts away all of it but the last 30 cm.
const COLOURS = ["#ff3b3b", "#ff8a1f", "#ffd21f", "#2fd05a", "#1fc7d6", "#3a6bff", "#a63bff"],
  WIDE = 0.3,
  FAR = 2.5;
export default defineEffect({
  name: "seven-colours",
  title: "Seven colours",
  concept:
    "No paint is on a jewel beetle, only light: he opens his wing cases and turns, and all seven colours that hide in them come out as one great wheel, and then burst off him in splinters.",
  duration: 0.95,
  layers: [
    ...each(COLOURS, (color, i) => {
      const size = FAR - i * WIDE;
      return {
        name: `stripe-${i}`,
        spawn: { rate: 240, long: 0.95 },
        life: 0.26,
        size,
        sizeOverLife: [
          [0, WIDE / size / 2],
          [1, WIDE / size / 2],
        ] as const,
        color: ["#ffe7a0", color] as const,
        alphaOverLife: [
          [0, 1],
          [0.6, 0.85],
          [1, 0],
        ] as const,
        glow: 1.3,
        draw: { as: "ribbon" as const },
      };
    }),
    // At the end the colours leave him, one after the other, as little wing cases.
    ...each(COLOURS, (color, i) => ({
      name: `case-${i}`,
      spawn: { rate: 130, long: 0.1, at: 0.3 + i * 0.08 },
      life: [0.55, 0.75] as const,
      from: { shape: "cone" as const, radius: 0.3, angle: 16 },
      speed: [4.5, 7.5] as const,
      move: { drag: 1.7, gravity: 1.5, floor: 0.05 },
      size: [0.16, 0.3] as const,
      sizeOverLife: [
        [0, 0.2],
        [0.15, 1],
        [0.7, 0.9],
        [1, 0],
      ] as const,
      color,
      glow: 1.25,
      draw: { as: "mesh" as const, mesh: "shard" as const, face: "velocity" as const },
    })),
    {
      // The edge of each wing glitters: with so much drag each star is at its place at once.
      name: "glitter",
      spawn: { rate: 90, long: 0.9 },
      life: [0.15, 0.4],
      from: { shape: "cone", angle: 2 },
      speed: [15, 100],
      move: { drag: 40 },
      size: [0.06, 0.15],
      sizeOverLife: [
        [0, 1],
        [1, 0.2],
      ],
      color: ["#ffffff", "#ffe7a0"],
      glow: 2.4,
      spin: [-200, 200],
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "glare",
      spawn: { count: 1 },
      life: 1,
      size: 3,
      color: "#fff0c8",
      colorOverLife: [
        [0, "#ff6a4a"],
        [0.3, "#ffe04a"],
        [0.5, "#4affa0"],
        [0.75, "#4a9aff"],
        [1, "#b45aff"],
      ],
      glow: 1.5,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
