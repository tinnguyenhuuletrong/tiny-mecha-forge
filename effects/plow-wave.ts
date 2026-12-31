import { defineEffect } from "../src/forge.ts";

// On the ground in front of the dozer blade, pointing up. It plays once, when the ram hits.
// "even" shares the ring, so soil goes to both sides and ahead, never in one lump.
export default defineEffect({
  name: "plow-wave",
  title: "Plow wave",
  concept:
    "The tractor hits with the plow down: a wave of dark soil stands up in front of the blade and falls to both sides, with clods and torn stubble.",
  duration: 0.05,
  layers: [
    {
      name: "wave",
      spawn: { count: 22 },
      life: [0.4, 0.75],
      from: { shape: "box", size: [0.95, 0.15, 0.05] },
      speed: [1.8, 3.4],
      move: { gravity: 6, drag: 1.4, floor: 0.06 },
      size: [0.12, 0.2],
      sizeOverLife: [[0, 0.5], [0.4, 1], [1, 1.3]], // prettier-ignore
      color: ["#6b4a2f", "#43301f"],
      alphaOverLife: [[0, 1], [0.5, 0.9], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-90, 90],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "clods",
      spawn: { count: 26 },
      life: [0.6, 1],
      from: { shape: "cone", radius: 0.42, angle: 42 },
      speed: [2.2, 4.6],
      move: { gravity: 9.8, drag: 0.5, floor: 0.04 },
      size: [0.035, 0.09],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["#7a5434", "#3d2a1c"],
      angle: [0, 360],
      spin: [-600, 600],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "stubble",
      spawn: { count: 14 },
      life: [0.6, 1.1],
      from: { shape: "cone", radius: 0.42, angle: 40 },
      speed: [2, 4],
      move: { gravity: 4, drag: 1.8, floor: 0.02 },
      size: [0.014, 0.02],
      color: ["#f0d27a", "#c9a04a"],
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.05 },
    },
  ],
});
