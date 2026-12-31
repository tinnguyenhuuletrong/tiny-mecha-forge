import { defineEffect } from "../src/forge.ts";

// +z is up, out of the pipe. The rain cap turns the blast into a ring of soot, then the smoke climbs past it.
export default defineEffect({
  name: "flue-belch",
  title: "Flue belch",
  concept:
    "Something shakes the stove and the pipe coughs: a black ring of soot shoots out from under the rain cap, a dark ball climbs after it, flakes of soot rain down.",
  duration: 0.18,
  layers: [
    {
      name: "collar",
      spawn: { count: 12 },
      life: [0.4, 0.65],
      from: { shape: "ring", radius: 0.1, even: true },
      speed: [1.5, 1.9],
      move: { drag: 5, gravity: -0.5 },
      size: [0.07, 0.1],
      sizeOverLife: [[0, 0.5], [0.3, 1], [1, 1.5]], // prettier-ignore
      color: ["#3a383b", "#1f1e22"],
      alphaOverLife: [[0, 1], [0.4, 0.85], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "ball",
      spawn: { rate: 60, long: 0.15 },
      life: [0.7, 1.1],
      from: { shape: "cone", radius: 0.09, angle: 14 },
      speed: [1, 2.2],
      move: { drag: 2.6, gravity: -0.6 },
      size: [0.1, 0.16],
      sizeOverLife: [[0, 0.4], [0.3, 1], [1, 1.5]], // prettier-ignore
      color: ["#4c494b", "#2a282c"],
      alphaOverLife: [[0, 0.95], [0.5, 0.7], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-60, 60],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "flakes",
      spawn: { count: 14 },
      life: [0.8, 1.3],
      from: { shape: "cone", radius: 0.1, angle: 60 },
      speed: [1.2, 2.8],
      move: { gravity: 3, drag: 1.6, wave: { size: 0.03, speed: 1 }, floor: 0.02 },
      size: [0.014, 0.028],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["#1b1a1e", "#38353a"],
      angle: [0, 360],
      spin: [-400, 400],
      draw: { as: "mesh", mesh: "card" },
    },
    {
      name: "sparks",
      spawn: { count: 12 },
      life: [0.35, 0.7],
      from: { shape: "cone", radius: 0.08, angle: 40 },
      speed: [2, 4.2],
      move: { gravity: 3, drag: 2 },
      size: [0.012, 0.02],
      sizeOverLife: [[0, 1], [1, 0]], // prettier-ignore
      color: ["#ffd36a", "#ff8a2e"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
  ],
});
