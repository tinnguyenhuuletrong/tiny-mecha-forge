import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "seed-spit",
  title: "Seed spit",
  concept: "A seed pod pops: hot little seeds on green threads.",
  duration: 0.05,
  layers: [
    {
      name: "pop",
      spawn: {
        at: 0,
        count: 1,
      },
      life: 0.12,
      size: 0.3,
      sizeOverLife: [
        [0, 0.5],
        [0.3, 1],
        [1, 0.2],
      ],
      color: "#d6ff6a",
      glow: 3,
      draw: {
        as: "sprite",
        look: "soft",
        blend: "add",
      },
    },
    {
      name: "seeds",
      spawn: {
        count: 5,
      },
      life: [0.25, 0.4],
      from: {
        shape: "cone",
        radius: 0.05,
        angle: 16,
      },
      speed: [7, 11],
      move: {
        gravity: 5,
      },
      size: [0.03, 0.045],
      color: ["#fff3a0", "#b8ff3c"],
      glow: 4,
      draw: {
        as: "trail",
        long: 0.08,
        blend: "add",
      },
      extra: {
        sim: {
          many: 1,
          bounce: 0.5,
          grip: 0.3,
        },
      },
    },
    {
      name: "husk",
      spawn: {
        count: 5,
      },
      life: [0.6, 1.2],
      from: {
        shape: "sphere",
        radius: 0.15,
      },
      speed: [1, 2.5],
      move: {
        gravity: 5,
        drag: 2.2,
        floor: 0.03,
      },
      size: [0.048, 0.085],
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
        count: 3,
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
      size: [0.09, 0.16],
      sizeOverLife: [
        [0, 0.4],
        [0.15, 1],
        [1, 1.3],
      ],
      color: ["#a8b860", "#6c7c30"],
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
  ],
});
