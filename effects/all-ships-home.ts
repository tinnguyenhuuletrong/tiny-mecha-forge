import { defineEffect } from "../src/forge.ts";

// The ray goes round with his head. It is a new short one sixty times a second, so each ends at what stands there now.
const RAY = { spawn: { rate: 60, long: 0.9 }, life: 0.05, from: { shape: "cone", radius: 0, angle: 0 }, speed: 0.01, space: "local" } as const;
export default defineEffect({
  name: "all-ships-home",
  title: "All ships home",
  concept:
    "A lighthouse in a night of fog: the lamp goes round twice with one long warm ray, all who stand in it burn, and the sea mist at his feet lights up and blows away.",
  duration: 1.1,
  layers: [
    {
      ...RAY,
      name: "ray",
      size: 0.1,
      color: "#fff0c4",
      glow: 2.6,
      draw: { as: "trail", long: 6, blend: "add" },
      extra: { draw: { as: "beam", long: 12, heat: 0.6 } },
    },
    {
      // The air round the ray shines too: wide, and soft at its sides.
      ...RAY,
      name: "halo",
      size: 0.5,
      color: "#ffb02e",
      glow: 0.5,
      alpha: 0.5,
      draw: { as: "trail", long: 6, blend: "add" },
      extra: { only: true, draw: { as: "beam", long: 12, heat: 0 } },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 1.05,
      space: "local",
      size: 3.4,
      color: "#ffd268",
      glow: 2.6,
      alphaOverLife: [
        [0, 0],
        [0.1, 1],
        [0.85, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
    {
      name: "lens",
      spawn: { count: 1 },
      life: 1.05,
      space: "local",
      size: 0.75,
      color: "#ffe7a8",
      glow: 1.6,
      alphaOverLife: [
        [0, 0],
        [0.1, 1],
        [0.85, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "sea-mist",
      spawn: { rate: 30, long: 0.8 },
      life: [0.7, 1.2],
      from: { shape: "ring", radius: 0.5 },
      speed: [0.9, 1.9],
      move: { drag: 1.6 },
      size: [0.5, 0.9],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.5],
      ],
      color: ["#fff1cf", "#8fa9bd"],
      alpha: 0.3,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke" },
      extra: { over: 0.16 },
    },
    {
      // Drops of the sea that the ray lights up on its way out.
      name: "drops",
      spawn: { rate: 150, long: 0.9 },
      life: [0.4, 0.8],
      from: { shape: "cone", radius: 0.1, angle: 5 },
      speed: [2, 7],
      move: { drag: 1.4 },
      size: [0.02, 0.045],
      color: ["#fff6da", "#ffb02e"],
      glow: 2.4,
      draw: { as: "sprite", look: "soft", blend: "add" },
      alphaOverLife: [
        [0, 1],
        [0.6, 1],
        [1, 0],
      ],
    },
  ],
});
