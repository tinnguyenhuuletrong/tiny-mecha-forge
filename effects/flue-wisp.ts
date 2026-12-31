import { defineEffect } from "../src/forge.ts";

// +z is up, out of the pipe. The smoke is born in a ring, because a rain cap sits on the pipe.
export default defineEffect({
  name: "flue-wisp",
  title: "Flue wisp",
  concept:
    "The fire is on: a thin line of grey smoke creeps out under the rain cap of the stovepipe and climbs, and now and then a spark goes with it.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "wisp",
      spawn: { rate: 10 },
      life: [1.1, 1.7],
      from: { shape: "ring", radius: 0.09 },
      speed: [0.02, 0.1],
      move: { gravity: -0.7, drag: 1, wave: { size: 0.03, speed: 0.6 }, inherit: 0.2 },
      size: [0.05, 0.075],
      sizeOverLife: [[0, 0.5], [0.4, 1], [1, 1.7]], // prettier-ignore
      color: ["#c9c4be", "#8f8b8a"],
      alphaOverLife: [[0, 0], [0.12, 0.8], [0.6, 0.55], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-50, 50],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "spark",
      spawn: { rate: 1.6 },
      life: [0.5, 0.9],
      from: { shape: "ring", radius: 0.1 },
      speed: [0.1, 0.3],
      move: { gravity: -1.4, drag: 0.6, wave: { size: 0.04, speed: 1 } },
      size: [0.01, 0.015],
      sizeOverLife: [[0, 1], [0.7, 0.8], [1, 0]], // prettier-ignore
      color: ["#ffc04a", "#ff8a2e"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add" },
    },
  ],
});
