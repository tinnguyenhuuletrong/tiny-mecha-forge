import { defineEffect } from "../src/forge.ts";

// Five petals born on one ring, with one life and one fall, stay together: that is a whole blossom. It needs a cue that points up.
export default defineEffect({
  name: "mai-xoay",
  title: "Mai xoay",
  concept: "The tree on its back sheds as it goes: a loose yellow petal now and then, and sometimes a whole blossom that comes down turning.",
  duration: 3,
  loop: true,
  layers: [
    {
      name: "petals",
      spawn: { rate: 2 },
      life: [1.6, 2.2],
      from: { shape: "sphere", radius: 0.3 },
      speed: [0.05, 0.2],
      move: { gravity: 0.9, drag: 1.4, wave: { size: 0.1, speed: 0.6 }, floor: 0.03 },
      size: [0.034, 0.046],
      sizeOverLife: [
        [0, 0],
        [0.1, 1],
        [0.85, 1],
        [1, 0],
      ],
      color: ["#ffd415", "#f7b800"],
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.05 },
    },
    {
      name: "blossom",
      spawn: { count: 5, at: 0.3 },
      life: 2.3,
      from: { shape: "ring", radius: 0.075, fill: "surface", even: true },
      move: { gravity: 0.9, drag: 1.4, orbit: 60, floor: 0.04 },
      size: 0.05,
      sizeOverLife: [
        [0, 0],
        [0.08, 1],
        [0.9, 1],
        [1, 0],
      ],
      color: ["#ffd415", "#ffc400"],
      draw: { as: "sprite", look: "disc" },
    },
    {
      name: "heart",
      spawn: { count: 1, at: 0.3 },
      life: 2.3,
      move: { gravity: 0.9, drag: 1.4, floor: 0.05 },
      size: 0.036,
      sizeOverLife: [
        [0, 0],
        [0.08, 1],
        [0.9, 1],
        [1, 0],
      ],
      color: "#c8140a",
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
