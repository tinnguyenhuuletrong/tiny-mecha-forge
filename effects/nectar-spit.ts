import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "nectar-spit",
  title: "Nectar spit",
  concept: "The pitcher spits back: a green-gold gob, a burst of chewed leaves, sweet drops and a puff of marsh breath.",
  duration: 0.06,
  layers: [
    {
      name: "flash",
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
      color: "#c8ff5a",
      glow: 3,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
    {
      name: "gob",
      spawn: {
        count: 1,
      },
      life: 0.3,
      speed: 16,
      from: {
        shape: "cone",
        angle: 0,
      },
      size: 0.17,
      color: "#b8ff3c",
      glow: 3.5,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
        face: "velocity",
        stretch: 0.03,
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0,
          grip: 1,
          body: 0.08,
        },
      },
    },
    {
      name: "strings",
      spawn: {
        count: 9,
      },
      life: [0.14, 0.26],
      from: {
        shape: "cone",
        radius: 0.06,
        angle: 9,
      },
      speed: [9, 15],
      size: [0.02, 0.04],
      color: ["#d6ff6a", "#5ff0d0"],
      glow: 2,
      draw: {
        as: "trail",
        long: 0.07,
        blend: "add",
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.25,
          grip: 0.3,
        },
      },
    },
    {
      name: "drops",
      spawn: {
        count: 24,
      },
      life: [0.35, 0.8],
      from: {
        shape: "cone",
        angle: 38,
      },
      speed: [2, 6],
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
      name: "shreds",
      spawn: {
        count: 7,
      },
      life: [0.6, 1.2],
      from: {
        shape: "cone",
        angle: 55,
      },
      speed: [1.5, 3.5],
      move: {
        gravity: 5,
        drag: 2.2,
        floor: 0.03,
      },
      size: [0.067, 0.114],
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
      name: "breath",
      spawn: {
        count: 6,
      },
      life: [0.35, 0.6],
      from: {
        shape: "cone",
        angle: 30,
      },
      speed: [1, 3],
      move: {
        drag: 3,
        gravity: -0.3,
      },
      size: [0.14, 0.26],
      sizeOverLife: [
        [0, 0.4],
        [0.15, 1],
        [1, 1.3],
      ],
      color: ["#9db83a", "#55701e"],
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
      extra: {
        sim: {
          many: 1,
          bounce: 0,
          grip: 0,
          body: 0.15,
        },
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
      color: "#b8ff5a",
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
