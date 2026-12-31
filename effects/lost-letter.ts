import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "lost-letter",
  title: "Lost letter",
  concept: "He only plays a mailbox, but a real one does not breathe: now and then a letter slips out of the slot and rocks down to the pavement.",
  duration: 2,
  loop: true,
  layers: [
    {
      name: "letter",
      spawn: { rate: 0.5 },
      life: [1.6, 1.9],
      from: { shape: "box", size: [0.2, 0, 0] },
      speed: [0.35, 0.5],
      move: { gravity: 0.9, drag: 1.2, wave: { size: 0.12, speed: 0.8 }, floor: 0.02 },
      size: [0.1, 0.115],
      sizeOverLife: [
        [0, 0.3],
        [0.1, 1],
        [0.88, 1],
        [1, 0],
      ],
      angle: [-40, 40],
      spin: [-70, 70],
      color: ["@accent", "#d9d2c2"],
      draw: { as: "mesh", mesh: "card" },
    },
  ],
});
