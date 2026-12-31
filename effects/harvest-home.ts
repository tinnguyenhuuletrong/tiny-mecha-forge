import { defineEffect } from "../src/forge.ts";

// Victory. On the ground under him, pointing up. The straw turns round him like chaff behind a threshing machine, well outside his body.
export default defineEffect({
  name: "harvest-home",
  title: "Harvest home",
  concept: "The field is his again: straw and gold chaff rise in a slow whirl round him, as if the last load of the harvest came home.",
  duration: 1.1,
  layers: [
    {
      name: "straw",
      spawn: { rate: 70, long: 1.1 },
      life: [0.9, 1.5],
      from: { shape: "ring", radius: 1.05 },
      speed: [0.05, 0.3],
      space: "local",
      move: { gravity: -1.7, drag: 0.6, orbit: 130 },
      size: [0.016, 0.026],
      sizeOverLife: [[0, 0], [0.1, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["#ffdc6a", "#e39a26"],
      glow: 1.3,
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.06 },
    },
    {
      name: "chaff",
      spawn: { rate: 40, long: 1.1 },
      life: [0.8, 1.4],
      from: { shape: "ring", radius: 0.95 },
      speed: [0.1, 0.4],
      space: "local",
      move: { gravity: -1.2, drag: 0.6, orbit: 90, wave: { size: 0.05, speed: 1 } },
      size: [0.012, 0.02],
      sizeOverLife: [[0, 0], [0.1, 1], [0.7, 1], [1, 0]], // prettier-ignore
      color: ["#fff0b8", "#ffb02e"],
      glow: 2.5,
      draw: { as: "sprite", look: "soft" },
    },
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.6,
      size: 1.4,
      sizeOverLife: [[0, 0.5], [1, 1]], // prettier-ignore
      color: "#ffd98a",
      alphaOverLife: [[0, 0.8], [1, 0]], // prettier-ignore
      draw: { as: "sprite", look: "ring", face: "axis", soft: 0.05 },
    },
  ],
});
