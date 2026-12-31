import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "leaf-flinch",
  title: "Torn leaves",
  concept: "He takes a blow: leaves and thorns fly off him, and sap sprays.",
  duration: 0.05,
  layers: [
    {
      name: "lamp",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.25,
      size: 3,
      color: "#c8ff5a",
      glow: 4,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: {
        as: "light",
      },
    },
    {
      name: "crack",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.12,
      size: 0.4,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "#fff0c0",
      glow: 2,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
    {
      name: "leaves",
      spawn: {
        count: 20,
      },
      life: [0.6, 1.2],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [2.5, 5],
      move: {
        gravity: 5,
        drag: 2.2,
        floor: 0.03,
      },
      size: [0.114, 0.209],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#5f7a04", "#a6c814"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: {
        as: "mesh",
        mesh: "shard",
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.2,
          grip: 0.7,
          body: 0.03,
        },
      },
    },
    {
      name: "petals",
      spawn: {
        count: 8,
      },
      life: [0.6, 1.2],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [2, 4],
      move: {
        gravity: 5,
        drag: 2.2,
        floor: 0.03,
      },
      size: [0.076, 0.152],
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
      extra: {
        sim: {
          many: 1,
          bounce: 0.2,
          grip: 0.7,
          body: 0.03,
        },
      },
    },
    {
      name: "sap",
      spawn: {
        count: 26,
      },
      life: [0.35, 0.8],
      from: {
        shape: "sphere",
        radius: 0.1,
      },
      speed: [2.5, 6],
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
      glow: 2.6,
      draw: {
        as: "sprite",
        look: "spark",
        blend: "add",
        face: "velocity",
        stretch: 0.045,
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.35,
          grip: 0.3,
        },
      },
    },
    {
      name: "thorns",
      spawn: {
        count: 9,
      },
      life: [0.4, 0.7],
      from: {
        shape: "sphere",
        radius: 0.2,
      },
      speed: [3, 6],
      move: {
        gravity: 9.8,
        floor: 0.03,
      },
      size: [0.07, 0.12],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#fff6da", "#e8dcb4"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.35,
          grip: 0.3,
        },
      },
    },
  ],
});
