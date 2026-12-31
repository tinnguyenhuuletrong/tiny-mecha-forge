import { defineEffect } from "../src/forge.ts";

// A piece breaks off. +z is the way it flies, and the effect rides on it: "count" stays at the wound, "rate" is the trail of the piece.
export default defineEffect({
  name: "barn-wreck",
  title: "Barn wreck",
  concept:
    "An old machine comes apart: bolts and green plate jump, black oil squirts, the straw from every gap flies up, and the piece drags burning diesel and smoke.",
  duration: 0.6,
  layers: [
    {
      name: "smoke",
      spawn: { rate: 45, long: 0.6 },
      life: [0.5, 0.9],
      from: { shape: "sphere", radius: 0.12 },
      speed: [0, 0.3],
      move: { gravity: -0.7, drag: 2 },
      size: [0.12, 0.2],
      sizeOverLife: [[0, 0.5], [1, 1.6]], // prettier-ignore
      color: ["#2b2f36", "#17181b"],
      alphaOverLife: [[0, 0], [0.15, 0.8], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-50, 50],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "fire",
      spawn: { rate: 70, long: 0.5 },
      life: [0.12, 0.28],
      from: { shape: "sphere", radius: 0.14 },
      speed: [0, 0.4],
      move: { gravity: -1.5 },
      size: [0.1, 0.18],
      sizeOverLife: [[0, 1], [1, 0.2]], // prettier-ignore
      color: ["#ffb02e", "#ff8a14"],
      colorOverLife: [[0, "#fff0a0"], [0.4, "#ffffff"], [1, "#b05a20"]], // prettier-ignore
      glow: 1.8,
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "flash",
      spawn: { count: 1 },
      life: 0.1,
      size: 0.5,
      sizeOverLife: [[0, 0.5], [0.3, 1], [1, 0.3]], // prettier-ignore
      color: "#ffd070",
      glow: 4,
      draw: { as: "sprite", look: "star" },
    },
    {
      name: "oil",
      spawn: { count: 18 },
      life: [0.45, 0.8],
      from: { shape: "cone", radius: 0.06, angle: 40 },
      speed: [2, 5],
      move: { gravity: 9.8, drag: 0.6, floor: 0.02 },
      size: [0.022, 0.045],
      color: ["#1c1713", "#3a2a18"],
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.015 },
    },
    {
      name: "bolts",
      spawn: { count: 12 },
      life: [0.7, 1.1],
      from: { shape: "sphere", radius: 0.12 },
      speed: [2, 4.5],
      move: { gravity: 9.8, drag: 0.3, floor: 0.03 },
      size: [0.026, 0.04],
      color: ["#c3cad1", "#8a929a"],
      angle: [0, 360],
      spin: [-900, 900],
      draw: { as: "mesh", mesh: "box" },
    },
    {
      name: "plate",
      spawn: { count: 10 },
      life: [0.7, 1.1],
      from: { shape: "sphere", radius: 0.14 },
      speed: [1.5, 4],
      move: { gravity: 9.8, drag: 0.5, floor: 0.03 },
      size: [0.04, 0.075],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["@main", "@second"],
      angle: [0, 360],
      spin: [-600, 600],
      draw: { as: "mesh", mesh: "card" },
    },
    {
      name: "straw",
      spawn: { count: 34 },
      life: [0.8, 1.4],
      from: { shape: "sphere", radius: 0.16 },
      speed: [1.5, 4.5],
      move: { gravity: 2.6, drag: 2, wave: { size: 0.05, speed: 1.2 }, floor: 0.02 },
      size: [0.014, 0.022],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["#ffe08a", "#d9a83e"],
      glow: 1.2,
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.06 },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.25,
      size: 2.6,
      color: "#ffa030",
      glow: 4,
      alphaOverLife: [[0, 1], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
