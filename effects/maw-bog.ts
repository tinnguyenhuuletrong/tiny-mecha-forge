import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "maw-bog",
  title: "The bog wakes",
  concept: "The ground ahead turns to swamp: black water rings, mud, marsh gas, and vines that whip up out of it.",
  duration: 0.8,
  layers: [
    {
      name: "pool",
      spawn: {
        count: 9,
      },
      life: [1.6, 2],
      from: {
        shape: "ring",
        radius: 0.75,
      },
      speed: [0, 0.5],
      move: {
        drag: 3,
      },
      size: [0.5, 0.8],
      sizeOverLife: [
        [0, 0.2],
        [0.25, 1],
        [1, 1.1],
      ],
      color: ["#141f0c", "#2e3b10"],
      alphaOverLife: [
        [0, 0],
        [0.15, 0.85],
        [0.75, 0.75],
        [1, 0],
      ],
      angle: [0, 360],
      draw: {
        as: "sprite",
        look: "soft",
        face: "axis",
      },
    },
    {
      name: "ripple-1",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.5,
      size: 2.2,
      sizeOverLife: [
        [0, 0.1],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#8fe04a",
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
      name: "ripple-2",
      spawn: {
        at: 0.18,
        count: 1,
      },
      life: 0.5,
      size: 2.2,
      sizeOverLife: [
        [0, 0.1],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#4ad8b0",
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
      name: "ripple-3",
      spawn: {
        at: 0.45,
        count: 1,
      },
      life: 0.55,
      size: 2.8,
      sizeOverLife: [
        [0, 0.1],
        [0.4, 0.75],
        [1, 1],
      ],
      color: "#c8ff5a",
      alphaOverLife: [
        [0, 0.95],
        [1, 0],
      ],
      glow: 2,
      draw: {
        as: "sprite",
        look: "ring",
        blend: "add",
        face: "axis",
        soft: 0.15,
      },
    },
    {
      name: "drain-1",
      spawn: {
        at: 0.3,
        count: 1,
      },
      life: 0.36,
      size: 2.6,
      sizeOverLife: [
        [0, 1],
        [1, 0.1],
      ],
      color: "#4ad8b0",
      alphaOverLife: [
        [0, 0],
        [0.4, 0.9],
        [1, 0.5],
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
      name: "drain-2",
      spawn: {
        at: 0.52,
        count: 1,
      },
      life: 0.36,
      size: 2.6,
      sizeOverLife: [
        [0, 1],
        [1, 0.1],
      ],
      color: "#4ad8b0",
      alphaOverLife: [
        [0, 0],
        [0.4, 0.9],
        [1, 0.5],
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
      name: "drain-3",
      spawn: {
        at: 0.74,
        count: 1,
      },
      life: 0.36,
      size: 2.6,
      sizeOverLife: [
        [0, 1],
        [1, 0.1],
      ],
      color: "#4ad8b0",
      alphaOverLife: [
        [0, 0],
        [0.4, 0.9],
        [1, 0.5],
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
      name: "gas",
      spawn: {
        rate: 45,
        long: 0.8,
      },
      life: [0.3, 0.7],
      from: {
        shape: "box",
        size: [2.4, 2.4, 0],
      },
      speed: [0.3, 1.2],
      move: {
        wave: {
          size: 0.05,
          speed: 4,
        },
      },
      size: [0.025, 0.08],
      color: ["#d6ff6a", "#5ff0d0"],
      glow: 2,
      alphaOverLife: [
        [0, 1],
        [0.6, 0.9],
        [1, 0],
      ],
      draw: {
        as: "sprite",
        look: "ring",
        blend: "add",
      },
    },
    {
      name: "vines",
      spawn: {
        at: 0.34,
        count: 12,
      },
      life: [0.7, 1.1],
      from: {
        shape: "box",
        size: [3.2, 2.4, 0],
      },
      speed: [3, 6],
      move: {
        drag: 4.2,
        wave: {
          size: 0.09,
          speed: 1.1,
        },
      },
      size: [0.09, 0.15],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#3f5a06", "#8fb010"],
      draw: {
        as: "trail",
        long: 0.7,
      },
    },
    {
      name: "buds",
      spawn: {
        at: 0.34,
        count: 12,
      },
      life: [0.7, 1.1],
      from: {
        shape: "box",
        size: [3.2, 2.4, 0],
      },
      speed: [3, 7],
      move: {
        drag: 4,
        wave: {
          size: 0.2,
          speed: 2,
        },
      },
      size: [0.06, 0.13],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#8a0c30", "#d42a58"],
      angle: [0, 360],
      spin: [-200, 200],
      draw: {
        as: "mesh",
        mesh: "card",
      },
    },
    {
      name: "splash",
      spawn: {
        at: 0.36,
        count: 46,
      },
      life: [0.45, 0.9],
      from: {
        shape: "cone",
        radius: 1.1,
        angle: 25,
      },
      speed: [3, 8],
      move: {
        gravity: 9.8,
        drag: 0.8,
        floor: 0.04,
      },
      size: [0.03, 0.08],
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
      name: "fog",
      spawn: {
        count: 10,
      },
      life: [1.2, 1.8],
      from: {
        shape: "ring",
        radius: 1.4,
      },
      speed: [0.2, 0.7],
      move: {
        drag: 2,
        floor: 0.08,
      },
      size: [0.16, 0.3],
      color: ["#8fb47a", "#5f8a5a"],
      alpha: 0.07,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-20, 20],
      draw: {
        as: "sprite",
        look: "soft",
        soft: 0.3,
      },
      extra: {
        sim: {
          many: 12,
          air: 5,
          curl: {
            push: 0.3,
            wide: 1.2,
          },
        },
      },
    },
    {
      name: "glow",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 1.6,
      size: 5,
      color: "#9cff5a",
      glow: 2.5,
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
