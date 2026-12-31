import { defineEffect } from "../src/forge.ts";

// The blow of the plow. +z points out of what was struck (up, if the ground is struck).
// The clods fly in a hollow cone: open in the middle, like the two banks of a furrow.
export default defineEffect({
  name: "furrow-burst",
  title: "Furrow burst",
  concept: "The share bites: two banks of dark soil are thrown up and open like a furrow, clods tumble, and the hot edge spits a few amber sparks.",
  duration: 0.05,
  layers: [
    {
      name: "banks",
      spawn: { count: 16 },
      life: [0.35, 0.65],
      from: { shape: "cone", radius: 0.12, angle: 42, fill: "surface" },
      speed: [2.2, 4.2],
      move: { gravity: 6, drag: 2.4, floor: 0.05 },
      size: [0.09, 0.16],
      sizeOverLife: [[0, 0.5], [0.4, 1], [1, 1.3]], // prettier-ignore
      color: ["#6b4a2f", "#43301f"],
      alphaOverLife: [[0, 1], [0.5, 0.9], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-90, 90],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "clods",
      spawn: { count: 20 },
      life: [0.6, 1],
      from: { shape: "cone", radius: 0.12, angle: 48, fill: "surface" },
      speed: [2.4, 5],
      move: { gravity: 9.8, drag: 0.6, floor: 0.04 },
      size: [0.035, 0.085],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["#7a5434", "#3d2a1c"],
      angle: [0, 360],
      spin: [-600, 600],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.1,
      size: 0.42,
      sizeOverLife: [[0, 0.5], [0.3, 1], [1, 0.3]], // prettier-ignore
      color: "#ffd070",
      glow: 4,
      draw: { as: "sprite", look: "star" },
    },
    {
      name: "sparks",
      spawn: { count: 14 },
      life: [0.2, 0.45],
      from: { shape: "cone", radius: 0.05, angle: 60 },
      speed: [3.5, 7.5],
      move: { gravity: 9.8, drag: 1.5, floor: 0.02 },
      size: [0.014, 0.024],
      sizeOverLife: [[0, 1], [1, 0]], // prettier-ignore
      color: ["#fff0b8", "#ffb02e"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.16,
      size: 2,
      color: "#ffb347",
      glow: 4,
      alphaOverLife: [[0, 1], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
