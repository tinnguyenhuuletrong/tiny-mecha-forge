import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "jet",
  title: "Jet",
  concept: "A blue flame with a white heart, and puffs that stay behind.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "smoke",
      spawn: { rate: 26 },
      life: [0.6, 1.1],
      from: { shape: "cone", radius: 0.05, angle: 12 },
      speed: [2, 3.4],
      move: { drag: 2.5, gravity: -0.5, inherit: 0.3, wave: { size: 0.06, speed: 0.8 }, floor: 0.12 },
      size: [0.12, 0.2],
      sizeOverLife: [
        [0, 0.3],
        [1, 2],
      ],
      color: ["#e8e6e2", "#b8b6b4"],
      alphaOverLife: [
        [0, 0],
        [0.2, 0.55],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke", soft: 0.2 },
    },
    {
      name: "flame",
      spawn: { rate: 90 },
      life: [0.12, 0.22],
      from: { shape: "cone", radius: 0.06, angle: 4 },
      speed: [3, 4.5],
      space: "local",
      size: [0.09, 0.13],
      sizeOverLife: [
        [0, 1],
        [1, 0.1],
      ],
      color: ["#4ac8ff", "#7ae0ff"],
      colorOverLife: [
        [0, "#ffffff"],
        [0.4, "#70b0ff"],
        [1, "#4040ff"],
      ],
      glow: 3,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.05 },
    },
  ],
});
