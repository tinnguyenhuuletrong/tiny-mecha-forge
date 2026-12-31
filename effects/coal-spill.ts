import { defineEffect } from "../src/forge.ts";

// A piece of the stove breaks off. +z is the way it flies. What comes at once pours out of the hole, what has a rate trails behind the piece.
export default defineEffect({
  name: "coal-spill",
  title: "Coal spill",
  concept:
    "The iron cracks open and the fire falls out: hot coals pour from the hole, roll on the floor and go black, grey ash puffs, chips of enamel jump, and the piece drags embers.",
  duration: 0.6,
  layers: [
    {
      name: "blaze",
      spawn: { count: 10 },
      life: [0.16, 0.36],
      from: { shape: "sphere", radius: 0.14 },
      speed: [0.8, 2.6],
      move: { gravity: -3, drag: 3 },
      size: [0.08, 0.15],
      sizeOverLife: [[0, 0.7], [0.3, 1], [1, 0.1]], // prettier-ignore
      color: ["#ffc020", "#ff7c00"],
      alphaOverLife: [[0, 1], [0.6, 0.8], [1, 0]], // prettier-ignore
      glow: 2.2,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.06 },
    },
    {
      name: "ash",
      spawn: { count: 9 },
      life: [0.6, 1],
      from: { shape: "sphere", radius: 0.12 },
      speed: [0.6, 1.6],
      move: { gravity: 0.5, drag: 2.6, floor: 0.08 },
      size: [0.1, 0.17],
      sizeOverLife: [[0, 0.4], [0.3, 1], [1, 1.5]], // prettier-ignore
      color: ["#b9b3ab", "#77726e"],
      alphaOverLife: [[0, 0.8], [0.5, 0.5], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-40, 40],
      draw: { as: "sprite", look: "smoke", soft: 0.1 },
    },
    {
      name: "coals",
      spawn: { count: 40 },
      life: [0.5, 1.1],
      from: { shape: "cone", radius: 0.14, angle: 60 },
      speed: [0.6, 3.2],
      move: { gravity: 9.8, drag: 0.6, floor: 0.035 },
      size: [0.028, 0.066],
      color: ["#ffb020", "#ff7800"],
      colorOverLife: [[0, "#ffffff"], [0.5, "#ffb000"], [1, "#a02800"]], // prettier-ignore
      glow: 1.6,
      angle: [0, 360],
      spin: [-400, 400],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "cold",
      spawn: { onDeathOf: "coals", count: 1 },
      life: [0.5, 0.9],
      size: [0.03, 0.062],
      sizeOverLife: [[0, 1], [0.7, 1], [1, 0]], // prettier-ignore
      move: { gravity: 9.8, floor: 0.03 },
      color: ["#24211f", "#3a3432"],
      angle: [0, 360],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "chips",
      spawn: { count: 16 },
      life: [0.7, 1.1],
      from: { shape: "sphere", radius: 0.16 },
      speed: [1.5, 4],
      move: { gravity: 9.8, drag: 0.4, floor: 0.03 },
      size: [0.035, 0.075],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-700, 700],
      color: ["@main", "@second"],
      draw: { as: "mesh", mesh: "shard" },
    },
    {
      name: "embers",
      spawn: { rate: 70 },
      life: [0.4, 0.9],
      from: { shape: "sphere", radius: 0.14 },
      speed: [0.1, 0.6],
      move: { gravity: 2.5, drag: 1, inherit: 0.2, floor: 0.02 },
      size: [0.016, 0.034],
      sizeOverLife: [[0, 1], [1, 0]], // prettier-ignore
      color: ["#ffb020", "#ff7800"],
      colorOverLife: [[0, "#ffffff"], [0.6, "#ffa000"], [1, "#802000"]], // prettier-ignore
      glow: 1.8,
      angle: [0, 360],
      spin: [-300, 300],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "trail",
      spawn: { rate: 26 },
      life: [0.4, 0.7],
      from: { shape: "sphere", radius: 0.08 },
      speed: [0, 0.3],
      move: { gravity: -0.5, drag: 2 },
      size: [0.06, 0.1],
      sizeOverLife: [[0, 0.5], [1, 1.6]], // prettier-ignore
      color: ["#6a6664", "#3f3d3e"],
      alphaOverLife: [[0, 0], [0.2, 0.6], [1, 0]], // prettier-ignore
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.6,
      size: 2.2,
      color: "#ff9a3a",
      glow: 4,
      alphaOverLife: [[0, 1], [0.4, 0.5], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
