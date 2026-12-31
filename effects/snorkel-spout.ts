import { defineEffect } from "../src/forge.ts";

// The snorkel on his head spouts sea water like a whale while he stands guard: a thin jet, a fall of drops, and a little mist.
export default defineEffect({
  name: "snorkel-spout",
  title: "Snorkel spout",
  concept: "His snorkel spouts a thin jet of sea water that arcs up and falls back in drops, with a mist that hangs above his shell.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "jet",
      spawn: { rate: 70 },
      life: [0.5, 0.8],
      from: { shape: "cone", radius: 0.05, angle: 7 },
      speed: [2.2, 3.2],
      move: { gravity: 9.8, drag: 0.15, floor: 0.02 },
      size: [0.035, 0.05],
      color: ["#8fe0f2", "#e8fbff"],
      glow: 1.2,
      draw: { as: "sprite", look: "soft", blend: "alpha", face: "camera" },
    },
    {
      name: "mist",
      spawn: { rate: 6 },
      life: [0.9, 1.4],
      from: { shape: "cone", radius: 0.1, angle: 25 },
      speed: [0.3, 0.8],
      move: { drag: 2, gravity: -0.15, wave: { size: 0.05, speed: 0.7 } },
      size: [0.1, 0.16],
      sizeOverLife: [
        [0, 0.5],
        [1, 1.8],
      ],
      color: ["#f4fbff", "#cdeef8"],
      alphaOverLife: [
        [0, 0.5],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
  ],
});
