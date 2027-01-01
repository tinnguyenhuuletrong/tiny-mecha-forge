import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "bloom",
  title: "Bloom",
  concept: "He wins and the marsh flowers: white and red petals burst up and drift down among fireflies.",
  duration: 0.5,
  layers: [
    {
      name: "flash",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.12,
      size: 1,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "#fff6c8",
      glow: 2,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
    {
      name: "ring",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.45,
      size: 1.8,
      sizeOverLife: [
        [0, 0.1],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#d6ff6a",
      alphaOverLife: [
        [0, 0.95],
        [1, 0],
      ],
      glow: 1.6,
      draw: {
        as: "sprite",
        look: "ring",
        blend: "add",
        face: "axis",
        soft: 0.15,
      },
    },
    {
      name: "white",
      spawn: {
        rate: 80,
      },
      life: [1.1, 1.8],
      from: {
        shape: "cone",
        angle: 32,
      },
      speed: [3, 6],
      move: {
        gravity: 3.5,
        drag: 1.6,
        floor: 0.03,
        wave: {
          size: 0.2,
          speed: 1.2,
        },
      },
      size: [0.095, 0.171],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#fff6da", "#e8dcb4"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: {
        as: "mesh",
        mesh: "shard",
      },
    },
    {
      name: "red",
      spawn: {
        rate: 60,
      },
      life: [1.1, 1.8],
      from: {
        shape: "cone",
        angle: 45,
      },
      speed: [2.5, 5],
      move: {
        gravity: 3.5,
        drag: 1.6,
        floor: 0.03,
        wave: {
          size: 0.2,
          speed: 1.2,
        },
      },
      size: [0.095, 0.171],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#8a0c30", "#d42a58"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: {
        as: "mesh",
        mesh: "shard",
      },
    },
    {
      name: "sparkle",
      spawn: {
        count: 40,
      },
      life: [0.35, 0.8],
      from: {
        shape: "cone",
        angle: 40,
      },
      speed: [3, 7],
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
      color: ["#fff6a0", "#b8ff5a"],
      glow: 2.6,
      draw: {
        as: "sprite",
        look: "spark",
        blend: "add",
        face: "velocity",
        stretch: 0.045,
      },
    },
    {
      name: "lamp",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 1,
      size: 4,
      color: "#e8ff9a",
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: {
        as: "light",
      },
    },
  ],
});
