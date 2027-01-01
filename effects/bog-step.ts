import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "bog-step",
  title: "Bog splash",
  concept: "His feet slap the swamp: clods, drops and a ring on the water.",
  duration: 0.05,
  layers: [
    {
      name: "clods",
      spawn: {
        count: 9,
      },
      life: [0.45, 0.9],
      from: {
        shape: "cone",
        radius: 0.1,
        angle: 60,
      },
      speed: [1.2, 3],
      move: {
        gravity: 9.8,
        drag: 0.8,
        floor: 0.04,
      },
      size: [0.025, 0.055],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#2b2a12", "#56501f"],
      draw: {
        as: "mesh",
        mesh: "rock",
      },
    },
    {
      name: "drops",
      spawn: {
        count: 14,
      },
      life: [0.35, 0.8],
      from: {
        shape: "cone",
        radius: 0.1,
        angle: 65,
      },
      speed: [1.5, 3.5],
      move: {
        gravity: 9.8,
        drag: 0.8,
        floor: 0.03,
      },
      size: [0.016, 0.036],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#d6ff6a", "#5ff0d0"],
      glow: 1.5,
      draw: {
        as: "sprite",
        look: "spark",
        blend: "add",
        face: "velocity",
        stretch: 0.045,
      },
    },
    {
      name: "ripple",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.4,
      size: 0.55,
      sizeOverLife: [
        [0, 0.1],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#7ac86a",
      alphaOverLife: [
        [0, 0.95],
        [1, 0],
      ],
      glow: 1,
      draw: {
        as: "sprite",
        look: "ring",
        blend: "add",
        face: "axis",
        soft: 0.15,
      },
    },
  ],
});
