import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "snap-bite",
  title: "Snap bite",
  concept: "What the gob touches, a flytrap grows round: leaves and teeth gape, snap shut, and spit sweet sap.",
  duration: 0.55,
  layers: [
    {
      name: "leaf-gape",
      spawn: {
        at: 0,
        count: 26,
      },
      life: 0.1,
      from: {
        shape: "ring",
        radius: 0.88,
        even: true,
      },
      speed: -0.074,
      size: 0.279,
      color: ["#5f7a04", "#a6c814"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 0.1],
        [0.25, 1.1],
        [0.4, 1],
        [1, 1],
      ],
    },
    {
      name: "leaf-snap",
      spawn: {
        at: 0.1,
        count: 26,
      },
      life: 0.11,
      from: {
        shape: "ring",
        radius: 0.873,
        even: true,
      },
      speed: -4.329,
      size: 0.279,
      color: ["#5f7a04", "#a6c814"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
    },
    {
      name: "leaf-shut",
      spawn: {
        at: 0.21,
        count: 26,
      },
      life: 0.34,
      from: {
        shape: "ring",
        radius: 0.397,
        even: true,
      },
      speed: -0.02,
      size: 0.279,
      color: ["#5f7a04", "#a6c814"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 1.2],
        [0.15, 1],
        [0.75, 0.95],
        [1, 0],
      ],
    },
    {
      name: "flesh-gape",
      spawn: {
        at: 0,
        count: 20,
      },
      life: 0.1,
      from: {
        shape: "ring",
        radius: 0.701,
        even: true,
      },
      speed: -0.074,
      size: 0.211,
      color: ["#8a0c30", "#d42a58"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 0.1],
        [0.25, 1.1],
        [0.4, 1],
        [1, 1],
      ],
    },
    {
      name: "flesh-snap",
      spawn: {
        at: 0.1,
        count: 20,
      },
      life: 0.11,
      from: {
        shape: "ring",
        radius: 0.693,
        even: true,
      },
      speed: -4.329,
      size: 0.211,
      color: ["#8a0c30", "#d42a58"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
    },
    {
      name: "flesh-shut",
      spawn: {
        at: 0.21,
        count: 20,
      },
      life: 0.34,
      from: {
        shape: "ring",
        radius: 0.217,
        even: true,
      },
      speed: -0.02,
      size: 0.211,
      color: ["#8a0c30", "#d42a58"],
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 1.2],
        [0.15, 1],
        [0.75, 0.95],
        [1, 0],
      ],
    },
    {
      name: "tooth-gape",
      spawn: {
        at: 0,
        count: 14,
      },
      life: 0.1,
      from: {
        shape: "ring",
        radius: 0.608,
        even: true,
      },
      speed: -0.074,
      size: 0.186,
      color: ["#fff6da", "#e8dcb4"],
      glow: 1.15,
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 0.1],
        [0.25, 1.1],
        [0.4, 1],
        [1, 1],
      ],
    },
    {
      name: "tooth-snap",
      spawn: {
        at: 0.1,
        count: 14,
      },
      life: 0.11,
      from: {
        shape: "ring",
        radius: 0.6,
        even: true,
      },
      speed: -4.329,
      size: 0.186,
      color: ["#fff6da", "#e8dcb4"],
      glow: 1.15,
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
    },
    {
      name: "tooth-shut",
      spawn: {
        at: 0.21,
        count: 14,
      },
      life: 0.34,
      from: {
        shape: "ring",
        radius: 0.124,
        even: true,
      },
      speed: -0.02,
      size: 0.186,
      color: ["#fff6da", "#e8dcb4"],
      glow: 1.15,
      draw: {
        as: "mesh",
        mesh: "shard",
        face: "velocity",
      },
      sizeOverLife: [
        [0, 1.2],
        [0.15, 1],
        [0.75, 0.95],
        [1, 0],
      ],
    },
    {
      name: "chomp",
      spawn: {
        at: 0.2,
        count: 1,
      },
      life: 0.12,
      size: 0.8,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "#eaff9a",
      glow: 3.5,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
    {
      name: "shock",
      spawn: {
        at: 0.2,
        count: 1,
      },
      life: 0.25,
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
      name: "sap",
      spawn: {
        at: 0.2,
        count: 34,
      },
      life: [0.35, 0.8],
      from: {
        shape: "sphere",
        radius: 0.1,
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
      name: "torn",
      spawn: {
        at: 0.48,
        count: 9,
      },
      life: [0.6, 1.2],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [1.5, 3.5],
      move: {
        gravity: 5,
        drag: 2.2,
        floor: 0.03,
      },
      size: [0.076, 0.142],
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
      name: "puff",
      spawn: {
        at: 0.21,
        count: 6,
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
      size: [0.18, 0.3],
      sizeOverLife: [
        [0, 0.4],
        [0.15, 1],
        [1, 1.3],
      ],
      color: ["#8fa334", "#4d5c1c"],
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
        at: 0.2,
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
