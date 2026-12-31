import { defineEffect } from "../src/forge.ts";

// +z is up, out of the stack. The smoke leaves in chugs, two each 0.2 seconds: one for each beat of the engine.
export default defineEffect({
  name: "stack-chug",
  title: "Stack chug",
  concept: "The diesel at work: black balls of smoke leave the stack one after the other, chug, chug, and lean back in the wind of his run.",
  duration: 0.2,
  loop: true,
  layers: [
    {
      name: "chug",
      spawn: { count: 2 },
      life: [0.5, 0.85],
      from: { shape: "cone", radius: 0.03, angle: 9 },
      speed: [1.4, 2.4],
      move: { drag: 2, gravity: -0.4, wind: [0, 0, -1.6] },
      size: [0.09, 0.14],
      sizeOverLife: [[0, 0.5], [1, 1.9]], // prettier-ignore
      color: ["#2f3238", "#17181b"],
      alphaOverLife: [[0, 1], [0.5, 0.75], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "spark",
      spawn: { rate: 5 },
      life: [0.25, 0.45],
      from: { shape: "cone", radius: 0.02, angle: 14 },
      speed: [1.8, 3],
      move: { drag: 1.5, wind: [0, 0, -1.6] },
      size: [0.014, 0.022],
      sizeOverLife: [[0, 1], [1, 0]], // prettier-ignore
      color: ["#ffd04a", "#ff8a14"],
      glow: 4,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.02 },
    },
  ],
});
