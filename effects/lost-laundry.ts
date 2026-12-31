import { defineEffect, each } from "../src/forge.ts";

// Made for the roar: it waits until the jaw is open (0.62 s after the start), and stops before the jaw closes.
export default defineEffect({
  name: "lost-laundry",
  title: "Lost laundry",
  concept: "It roars, and what it ate comes up again: scarves, ties and luggage tags of other travellers fly out on a stale breath of dust.",
  duration: 1.4,
  layers: [
    {
      name: "breath",
      spawn: { at: 0.62, rate: 14, long: 0.75 },
      life: [0.3, 0.5],
      from: { shape: "cone", radius: 0.14, angle: 14 },
      speed: [2.4, 3.6],
      move: { drag: 3 },
      size: [0.1, 0.18],
      sizeOverLife: [
        [0, 0.4],
        [0.4, 1],
        [1, 1.4],
      ],
      angle: [0, 360],
      color: ["#efe3c6", "#bfae8c"],
      alphaOverLife: [
        [0, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke" },
    },
    ...each(["#c22f47", "#4f8f84", "#efe3c6"], (color, i) => ({
      name: `scarves-${i}`,
      spawn: { at: 0.62 + i * 0.05, rate: 7, long: 0.75 },
      life: [0.6, 0.9],
      from: { shape: "cone", radius: 0.12, angle: 24 },
      speed: [2.8, 4.4],
      move: { gravity: 5, drag: 0.9, wave: { size: 0.05, speed: 3 }, floor: 0.04 },
      size: [0.045, 0.07],
      color,
      draw: { as: "trail", long: 0.2 },
    })),
    {
      name: "tags",
      spawn: { at: 0.62, rate: 26, long: 0.75 },
      life: [0.6, 1],
      from: { shape: "cone", radius: 0.14, angle: 32 },
      speed: [2.2, 4.6],
      move: { gravity: 4.5, drag: 1, floor: 0.03 },
      size: [0.045, 0.07],
      sizeOverLife: [
        [0, 1],
        [0.85, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-500, 500],
      color: ["#fff6df", "#e2cfa4"],
      draw: { as: "mesh", mesh: "card" },
    },
  ],
});
