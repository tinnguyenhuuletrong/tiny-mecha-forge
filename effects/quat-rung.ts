import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "quat-rung",
  title: "Quất rụng",
  concept: "When the cannon goes off, the little tree shakes and a few kumquats fall down. Take them: more fruit, more luck.",
  duration: 0.1,
  layers: [
    {
      name: "fruit",
      spawn: { count: 7 },
      life: [1, 1.5],
      from: { shape: "cone", radius: 0.12, angle: 65 },
      speed: [1.2, 2.4],
      move: { gravity: 7, drag: 0.6, floor: 0.04 },
      size: [0.036, 0.05],
      sizeOverLife: [
        [0, 1],
        [0.88, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-300, 300],
      color: ["#ff9a1c", "#ff7a00"],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "leaves",
      spawn: { count: 8 },
      life: [0.8, 1.4],
      from: { shape: "cone", radius: 0.12, angle: 70 },
      speed: [0.8, 1.8],
      move: { gravity: 1.6, drag: 2, floor: 0.02, wave: { size: 0.05, speed: 1 } },
      size: [0.035, 0.055],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-300, 300],
      color: ["#2c8230", "#4fae48"],
      draw: { as: "sprite", look: "spark" },
    },
  ],
});
