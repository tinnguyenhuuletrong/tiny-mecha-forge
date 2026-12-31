import { defineEffect } from "../src/forge.ts";

// Behind the big rear tyre at the ground, +z is back and up. Also right for heels that slide.
export default defineEffect({
  name: "tyre-rooster",
  title: "Tyre rooster",
  concept: "The lugs of the big tyre dig in and throw the field behind them: a low arc of mud clods and a brown spray.",
  duration: 0.4,
  loop: true,
  layers: [
    {
      name: "spray",
      spawn: { rate: 20 },
      life: [0.3, 0.55],
      from: { shape: "cone", radius: 0.1, angle: 14 },
      speed: [2, 3.6],
      move: { gravity: 5, drag: 2, floor: 0.05 },
      size: [0.08, 0.14],
      sizeOverLife: [[0, 0.5], [1, 1.5]], // prettier-ignore
      color: ["#7d5a3b", "#54392a"],
      alphaOverLife: [[0, 1], [0.6, 0.8], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-90, 90],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "clods",
      spawn: { rate: 36 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.1, angle: 17 },
      speed: [2.4, 4.6],
      move: { gravity: 9.8, drag: 0.4, floor: 0.03 },
      size: [0.025, 0.06],
      color: ["#6b4a2f", "#3d2a1c"],
      angle: [0, 360],
      spin: [-600, 600],
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
