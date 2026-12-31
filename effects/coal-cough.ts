import { defineEffect } from "../src/forge.ts";

// The blow knocks the fire door open: hot coals jump out of the mouth, low, so that the eyes stay free. They cool down on the floor.
export default defineEffect({
  name: "coal-cough",
  title: "Coal cough",
  concept: "The blow shakes the grate: one short tongue of fire and a shovelful of hot coals fly out of the stove door, bounce down and go black.",
  duration: 0.08,
  layers: [
    {
      name: "tongue",
      spawn: { count: 7 },
      life: [0.12, 0.26],
      from: { shape: "cone", radius: 0.05, angle: 13 },
      speed: [2, 4.4],
      move: { drag: 4, gravity: -1 },
      size: [0.06, 0.11],
      sizeOverLife: [[0, 0.7], [0.3, 1], [1, 0.1]], // prettier-ignore
      color: ["#ffc020", "#ff7c00"],
      alphaOverLife: [[0, 1], [0.6, 0.9], [1, 0]], // prettier-ignore
      glow: 2,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.05 },
    },
    {
      name: "coals",
      spawn: { count: 14 },
      life: [0.35, 0.65],
      from: { shape: "cone", radius: 0.08, angle: 27 },
      speed: [1.6, 4],
      move: { gravity: 9.8, drag: 0.6, floor: 0.03 },
      size: [0.024, 0.052],
      color: ["#ffb020", "#ff7800"],
      colorOverLife: [[0, "#ffffff"], [0.5, "#ffb000"], [1, "#a02800"]], // prettier-ignore
      glow: 1.6,
      angle: [0, 360],
      spin: [-500, 500],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "cold",
      spawn: { onDeathOf: "coals", count: 1 },
      life: [0.4, 0.7],
      size: [0.026, 0.05],
      sizeOverLife: [[0, 1], [0.7, 1], [1, 0]], // prettier-ignore
      move: { gravity: 9.8, floor: 0.03 },
      color: ["#24211f", "#3a3432"],
      angle: [0, 360],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "cinders",
      spawn: { count: 8 },
      life: [0.6, 1],
      from: { shape: "cone", radius: 0.1, angle: 42 },
      speed: [1.4, 3.6],
      move: { gravity: 9.8, drag: 0.6, floor: 0.02 },
      size: [0.014, 0.032],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["#2a2d34", "#4a4340"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "sparks",
      spawn: { count: 14 },
      life: [0.25, 0.5],
      from: { shape: "cone", radius: 0.06, angle: 46 },
      speed: [2.5, 6],
      move: { gravity: 5, drag: 2, floor: 0.02 },
      size: [0.01, 0.018],
      sizeOverLife: [[0, 1], [1, 0]], // prettier-ignore
      color: ["#ffe08a", "#ff9a2e"],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.03 },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.28,
      size: 1.6,
      color: "#ff9a3a",
      glow: 4,
      alphaOverLife: [[0, 1], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
