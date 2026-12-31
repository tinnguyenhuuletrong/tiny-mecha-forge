import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "wilt",
  title: "Wilting",
  concept: "He goes down: the leaves let go, the light leaves him as slow fireflies, and marsh mist closes over.",
  duration: 1.2,
  layers: [
    {
      name: "falling",
      spawn: {
        rate: 30,
      },
      life: [1, 1.6],
      from: {
        shape: "sphere",
        radius: 0.7,
      },
      speed: [0.2, 0.7],
      move: {
        gravity: 2,
        drag: 2.4,
        floor: 0.03,
        wave: {
          size: 0.22,
          speed: 1,
        },
      },
      size: [0.095, 0.19],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.9],
        [1, 0],
      ],
      color: ["#8a7a10", "#7a2a18"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: {
        as: "mesh",
        mesh: "shard",
      },
    },
    {
      name: "souls",
      spawn: {
        rate: 16,
      },
      life: [1, 1.8],
      from: {
        shape: "sphere",
        radius: 0.6,
      },
      speed: [0, 0.2],
      move: {
        gravity: -0.5,
        wave: {
          size: 0.2,
          speed: 0.8,
        },
      },
      size: [0.03, 0.05],
      color: ["#d6ff6a", "#5ff0d0"],
      glow: 3.5,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [1, 0],
      ],
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
  ],
});
