import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "hydro-jet",
  title: "Water jet",
  concept: "A short blue jet with a string of bubbles behind: he swims through the air.",
  duration: 1,
  loop: true,
  layers: [
    // +z points out of the nozzle.
    {
      name: "flame",
      spawn: { rate: 70 },
      life: [0.1, 0.18],
      from: { shape: "cone", radius: 0.04, angle: 4 },
      speed: [2, 3],
      space: "local",
      size: [0.06, 0.09],
      sizeOverLife: [
        [0, 1],
        [1, 0.15],
      ],
      color: ["#7fe9ff", "#3fb8ff"],
      colorOverLife: [
        [0, "#ffffff"],
        [0.5, "#a0d8ff"],
        [1, "#4060ff"],
      ],
      glow: 2.6,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.06 },
    },
    {
      name: "bubbles",
      spawn: { rate: 18 },
      life: [0.3, 0.7],
      from: { shape: "cone", radius: 0.05, angle: 14 },
      speed: [1.4, 3],
      move: { drag: 2, gravity: -0.6, inherit: 0.3, wave: { size: 0.04, speed: 2 } },
      size: [0.02, 0.055],
      sizeOverLife: [
        [0, 0.5],
        [0.8, 1.2],
        [1, 0],
      ],
      color: ["#ffffff", "#8fe4ff"],
      glow: 1.3,
      draw: { as: "sprite", look: "ring" },
    },
  ],
});
