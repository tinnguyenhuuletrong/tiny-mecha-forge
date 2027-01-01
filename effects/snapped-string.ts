import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "snapped-string",
  title: "Snapped string",
  concept: "A string that was tight as a fist lets go: brass wire whips out in curls, varnished splinters fly, and one last ring dies away.",
  duration: 0.06,
  layers: [
    {
      name: "wires",
      spawn: { count: 7 },
      life: [0.6, 0.95],
      from: { shape: "cone", radius: 0.04, angle: 60 },
      speed: [2.5, 5.5],
      move: { gravity: 5, drag: 2.2, wave: { size: 0.11, speed: 2.2 }, floor: 0.02 },
      size: [0.009, 0.016],
      color: ["#ffe2a0", "#d9a441"],
      alphaOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      glow: 1.5,
      draw: { as: "trail", long: 0.3 },
    },
    {
      name: "splinters",
      spawn: { count: 16 },
      life: [0.5, 1.1],
      from: { shape: "cone", radius: 0.08, angle: 70 },
      speed: [1.5, 5],
      move: { gravity: 9.8, drag: 0.8, floor: 0.02 },
      size: [0.04, 0.11],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#b4541a", "#5c2712"],
      angle: [0, 360],
      spin: [-900, 900],
      draw: { as: "mesh", mesh: "shard" },
    },
    {
      name: "twang",
      spawn: { count: 1 },
      life: 0.4,
      size: 0.8,
      sizeOverLife: [
        [0, 0.15],
        [1, 1],
      ],
      color: "@accent",
      alpha: 0.8,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 1.6,
      draw: { as: "sprite", look: "ring", blend: "add" },
    },
    {
      name: "air",
      spawn: { count: 1 },
      life: 0.4,
      size: 1.1,
      sizeOverLife: [
        [0, 0.15],
        [1, 1],
      ],
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring" },
      extra: { draw: { as: "bend", push: 0.15 }, only: true },
    },
  ],
});
