import { defineEffect } from "../src/forge.ts";

// Worn on the back, at the sun disc.
export default defineEffect({
  name: "sun-charge",
  title: "Sun charge",
  concept: "He winds up and the sun behind him drinks light: rays run inward to the disc, then it flares.",
  duration: 10,
  loop: true,
  layers: [
    // "loop" with a long duration, and only "count" layers: it still plays once in the move, but it follows the node it sits on.
    // Without "loop" it would stay where the node was when the move began.
    // Born on a ring round the disc and flung inward: a negative speed. It is over before the blow.
    {
      name: "drawn-in-0",
      spawn: { at: 0, count: 12 },
      life: [0.18, 0.22],
      from: { shape: "ring", radius: 1 },
      speed: -2.6,
      space: "local",
      size: [0.038, 0.056],
      color: ["#ffd000", "#fff0a0"],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0.6],
      ],
      glow: 2.5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.09 },
    },
    {
      name: "drawn-in-8",
      spawn: { at: 0.08, count: 12 },
      life: [0.18, 0.22],
      from: { shape: "ring", radius: 1 },
      speed: -2.6,
      space: "local",
      size: [0.038, 0.056],
      color: ["#ffd000", "#fff0a0"],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0.6],
      ],
      glow: 2.5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.09 },
    },
    {
      name: "drawn-in-16",
      spawn: { at: 0.16, count: 12 },
      life: [0.18, 0.22],
      from: { shape: "ring", radius: 1 },
      speed: -2.6,
      space: "local",
      size: [0.038, 0.056],
      color: ["#ffd000", "#fff0a0"],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0.6],
      ],
      glow: 2.5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.09 },
    },
    {
      name: "drawn-in-24",
      spawn: { at: 0.24, count: 12 },
      life: [0.18, 0.22],
      from: { shape: "ring", radius: 1 },
      speed: -2.6,
      space: "local",
      size: [0.038, 0.056],
      color: ["#ffd000", "#fff0a0"],
      alphaOverLife: [
        [0, 0],
        [0.4, 1],
        [1, 0.6],
      ],
      glow: 2.5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "velocity", stretch: 0.09 },
    },
    {
      name: "flare",
      spawn: { at: 0.38, count: 1 },
      life: 0.22,
      space: "local",
      size: 0.95,
      sizeOverLife: [
        [0, 0.5],
        [0.5, 0.85],
        [1, 1],
      ],
      color: "#ffc000",
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      glow: 2.5,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
  ],
});
