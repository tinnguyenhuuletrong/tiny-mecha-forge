import { defineEffect } from "../src/forge.ts";

// The hit of the flamethrower. +z points out of what was struck.
export default defineEffect({
  name: "fuel-splash",
  title: "Fuel splash",
  concept: "Burning diesel splashes on the target: a low crown of fat orange flames that sticks for a moment, and one black puff on top.",
  duration: 0.25,
  layers: [
    {
      name: "splash",
      spawn: { count: 16 },
      life: [0.35, 0.6],
      from: { shape: "cone", radius: 0.1, angle: 60 },
      speed: [2, 4.5],
      move: { gravity: 9.8, drag: 1.5, floor: 0.02 },
      size: [0.03, 0.055],
      sizeOverLife: [[0, 1], [0.7, 0.8], [1, 0]], // prettier-ignore
      color: ["#ffd04a", "#ff8a14"],
      glow: 3,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.015 },
    },
    {
      name: "smoke",
      spawn: { at: 0.12, rate: 40, long: 0.2 },
      life: [0.5, 0.9],
      from: { shape: "sphere", radius: 0.16 },
      speed: [0.1, 0.5],
      move: { drag: 1.5, gravity: -1.6 },
      size: [0.12, 0.2],
      sizeOverLife: [[0, 0.5], [1, 1.6]], // prettier-ignore
      color: ["#2b2f36", "#17181b"],
      alphaOverLife: [[0, 0], [0.2, 0.8], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "flames",
      spawn: { rate: 90, long: 0.25 },
      life: [0.18, 0.36],
      from: { shape: "sphere", radius: 0.22 },
      speed: [0.2, 0.8],
      move: { gravity: -4, drag: 1 },
      size: [0.1, 0.18],
      sizeOverLife: [[0, 0.6], [0.3, 1], [1, 0.2]], // prettier-ignore
      color: ["#ffb02e", "#ff8a14"],
      colorOverLife: [[0, "#fff0a0"], [0.4, "#ffffff"], [1, "#b05a20"]], // prettier-ignore
      glow: 1.8,
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.35,
      size: 2,
      color: "#ffa030",
      glow: 4,
      alphaOverLife: [[0, 1], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
