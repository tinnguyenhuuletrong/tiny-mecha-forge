import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "mist",
  title: "Mist",
  concept: "Low mist that knows he is there: it parts before his legs, rolls up behind his back, and a blast sweeps the floor clean.",
  duration: 4,
  loop: true,
  layers: [
    {
      name: "mist",
      spawn: { rate: 18 },
      life: [4, 6],
      from: { shape: "box", size: [4.4, 4.4, 0.05] },
      speed: 0,
      move: { drag: 0.5, gravity: 0.05, floor: 0.06 },
      size: [0.13, 0.26],
      sizeOverLife: [
        [0, 0.6],
        [0.3, 1],
        [1, 1.3],
      ],
      color: ["#a9bed0", "#d6e2ec"],
      alpha: 0.085,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [0.7, 1],
        [1, 0],
      ],
      spin: [-12, 12],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.3 },
      extra: { sim: { many: 15, air: 5, curl: { push: 0.12, wide: 1.6, drift: 0.1 } } },
    },
  ],
});
