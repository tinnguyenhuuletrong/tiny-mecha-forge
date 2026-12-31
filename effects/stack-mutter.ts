import { defineEffect, each } from "../src/forge.ts";

// +z is up, out of the stack. Two small coughs in each round of 2.4 seconds, not a steady stream: an engine that waits.
export default defineEffect({
  name: "stack-mutter",
  title: "Stack mutter",
  concept: "The diesel at rest: now and then the stack coughs one small dark puff, and it climbs and is gone.",
  duration: 2.4,
  loop: true,
  layers: [
    ...each([0.15, 0.4, 1.4], (at, i) => ({
      name: `puff-${i}`,
      spawn: { at, count: 2 },
      life: [0.7, 1.1],
      from: { shape: "cone", radius: 0.03, angle: 8 },
      speed: [0.8, 1.3],
      move: { drag: 1.6, gravity: -0.5, inherit: 0.1 },
      size: [0.07, 0.11],
      sizeOverLife: [[0, 0.5], [1, 1.8]], // prettier-ignore
      color: ["#3a3d44", "#22242a"],
      alphaOverLife: [[0, 0.95], [0.5, 0.7], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-40, 40],
      draw: { as: "sprite", look: "smoke" },
    })),
  ],
});
