import { defineEffect, each } from "../src/forge.ts";

/** Half a wave from one ridge to the next, in metres, as in a tube of cork dust when somebody sings into it. */
const HALF = 0.4,
  DRAG = 8;
export default defineEffect({
  name: "sand-ripples",
  title: "Sand ripples",
  concept:
    "The note runs over the floor, and the sand there lies down in ridges, half a wave from one to the next: you can measure how low he plays.",
  duration: 0.4,
  layers: [
    {
      name: "wake",
      spawn: { rate: 40, long: 0.3 },
      life: [0.4, 0.9],
      from: { shape: "box", size: [0.5, 0, 0] },
      speed: [2, 11],
      move: { drag: 4.5, gravity: -0.3, floor: 0.05 },
      size: [0.1, 0.2],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.7],
      ],
      color: ["#d9c7a0", "#b7a27c"],
      alpha: 0.32,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    ...each([1, 2, 3, 4, 5, 6, 7], (n) => ({
      name: `ridge-${n}`,
      spawn: { count: 34 + n * 7, at: n * 0.028 },
      life: [1.1 - n * 0.03, 1.5],
      from: { shape: "box", size: [0.5 + n * 0.13, 0, 0.05] },
      speed: n * HALF * DRAG,
      move: { drag: DRAG, floor: 0.012, gravity: 1, wave: { size: 0.006, speed: 11 } },
      size: [0.01, 0.026],
      sizeOverLife: [
        [0, 0.6],
        [0.2, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#e6c68a", "#a87f45"],
      angle: [0, 360],
      draw: { as: "mesh", mesh: "rock" },
    })),
  ],
});
