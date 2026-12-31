import { defineEffect } from "../src/forge.ts";

// +z is the way of the fire. The body of the flame covers (no "add"), so that it stays orange on light grass.
// "tips" are the flames that fly farthest. The black smoke is born where they die: it always sits at the end of the cone.
export default defineEffect({
  name: "diesel-lance",
  title: "Diesel lance",
  concept:
    "The stack throws its fire forward: a short, fat cone of burning diesel, yellow at the pipe and orange outside, that ends in rolling black smoke.",
  duration: 0.2,
  layers: [
    {
      name: "tips",
      spawn: { rate: 60, long: 0.2 },
      life: [0.26, 0.34],
      from: { shape: "cone", radius: 0.03, angle: 11 },
      speed: [7.5, 9.5],
      move: { drag: 3.4, gravity: -1 },
      size: [0.15, 0.23],
      sizeOverLife: [[0, 0.3], [0.6, 1], [1, 1.1]], // prettier-ignore
      color: ["#ffa81e", "#ff8a14"],
      colorOverLife: [[0, "#fff0a0"], [0.4, "#ffffff"], [0.8, "#d8b890"], [1, "#806850"]], // prettier-ignore
      glow: 1.6,
      angle: [0, 360],
      spin: [-200, 200],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "smoke",
      spawn: { onDeathOf: "tips", count: 1 },
      life: [0.35, 0.7],
      from: { shape: "sphere", radius: 0.08 },
      speed: [0.3, 0.9],
      move: { drag: 2, gravity: -1.1 },
      size: [0.14, 0.21],
      sizeOverLife: [[0, 0.7], [1, 1.6]], // prettier-ignore
      color: ["#2b2f36", "#17181b"],
      alphaOverLife: [[0, 0.9], [0.5, 0.65], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "flame",
      spawn: { rate: 95, long: 0.2 },
      life: [0.14, 0.24],
      from: { shape: "cone", radius: 0.03, angle: 9 },
      speed: [4.5, 7],
      move: { drag: 2, gravity: -1 },
      size: [0.1, 0.16],
      sizeOverLife: [[0, 0.45], [0.6, 1], [1, 0.5]], // prettier-ignore
      color: ["#ffc83a", "#ffb02e"],
      colorOverLife: [[0, "#fff6c8"], [0.5, "#ffffff"], [1, "#ff9a50"]], // prettier-ignore
      glow: 1.9,
      angle: [0, 360],
      spin: [-200, 200],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "core",
      spawn: { rate: 45, long: 0.2 },
      life: [0.05, 0.09],
      from: { shape: "cone", radius: 0.02, angle: 5 },
      speed: [5, 8],
      size: [0.04, 0.06],
      color: ["#fff3b8", "#ffd04a"],
      glow: 3,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.03 },
    },
    {
      name: "drops",
      spawn: { count: 9 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.04, angle: 16 },
      speed: [4, 7],
      move: { gravity: 9.8, drag: 1, floor: 0.02 },
      size: [0.02, 0.035],
      sizeOverLife: [[0, 1], [0.7, 0.8], [1, 0]], // prettier-ignore
      color: ["#ffd04a", "#ff8a14"],
      glow: 3.5,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.012 },
    },
    {
      name: "lamp",
      spawn: { at: 0.04, count: 1 },
      life: 0.3,
      size: 2.6,
      color: "#ffa030",
      glow: 4,
      alphaOverLife: [[0, 1], [0.5, 0.8], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
