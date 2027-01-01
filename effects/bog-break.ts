import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "bog-break",
  title: "A limb breaks",
  concept: "A branch snaps: green wood, white thorns and a gush of sap, and the torn piece sheds leaves as it flies.",
  duration: 0.75,
  layers: [
    {
      name: "crack",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.12,
      size: 0.55,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "#eaff9a",
      glow: 2.4,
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
      life: 0.28,
      size: 1.1,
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
      name: "leaves",
      spawn: {
        count: 26,
      },
      life: [0.6, 1.2],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [2, 5],
      move: {
        gravity: 5,
        drag: 2.2,
        floor: 0.03,
      },
      size: [0.114, 0.228],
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
      name: "sap",
      spawn: {
        count: 44,
      },
      life: [0.35, 0.8],
      from: {
        shape: "sphere",
        radius: 0.1,
      },
      speed: [2.5, 8],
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
      name: "splinters",
      spawn: {
        count: 16,
      },
      life: [0.6, 1],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [2.5, 6],
      move: {
        gravity: 9.8,
        drag: 0.6,
        floor: 0.03,
      },
      size: [0.07, 0.15],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["@accent", "@main"],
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
    {
      name: "trail-leaves",
      spawn: {
        rate: 45,
      },
      life: [0.6, 1.2],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [0.2, 0.8],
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
      name: "trail-drip",
      spawn: {
        rate: 60,
      },
      life: [0.25, 0.5],
      from: {
        shape: "sphere",
        radius: 0.2,
      },
      speed: [0, 0.4],
      move: {
        gravity: 6,
        floor: 0.03,
      },
      size: [0.025, 0.05],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#d6ff6a", "#5ff0d0"],
      glow: 2,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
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
      name: "puff",
      spawn: {
        count: 7,
      },
      life: [0.6, 1.1],
      from: {
        shape: "sphere",
        radius: 0.2,
      },
      speed: [0.3, 1.2],
      move: {
        drag: 3,
        gravity: -0.3,
      },
      size: [0.16, 0.28],
      sizeOverLife: [
        [0, 0.4],
        [0.15, 1],
        [1, 1.3],
      ],
      color: ["#8fa334", "#3f4c18"],
      alphaOverLife: [
        [0, 0.6],
        [0.5, 0.4],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-30, 30],
      draw: {
        as: "sprite",
        look: "smoke",
        soft: 0.2,
      },
    },
    {
      name: "lamp",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.3,
      size: 3,
      color: "#c8ff5a",
      glow: 5,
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
