import { defineEffect } from "../src/forge.ts";

// At the heel, +z is up and a little back.
export default defineEffect({
  name: "boot-clods",
  title: "Boot clods",
  concept: "Heavy boots on a ploughed field: small wet clods jump off the heel, with a low breath of brown dust.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "dust",
      spawn: { rate: 9 },
      life: [0.35, 0.6],
      from: { shape: "cone", radius: 0.12, angle: 40 },
      speed: [0.4, 1.2],
      move: { drag: 3, gravity: -0.2, floor: 0.05 },
      size: [0.09, 0.15],
      sizeOverLife: [[0, 0.5], [1, 1.5]], // prettier-ignore
      color: ["#a58a66", "#7a5f43"],
      alphaOverLife: [[0, 0.85], [0.5, 0.6], [1, 0]], // prettier-ignore
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "clods",
      spawn: { rate: 20 },
      life: [0.35, 0.6],
      from: { shape: "cone", radius: 0.12, angle: 38 },
      speed: [1.3, 2.8],
      move: { gravity: 9.8, drag: 0.6, floor: 0.03 },
      size: [0.02, 0.045],
      color: ["#6b4a2f", "#3d2a1c"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
