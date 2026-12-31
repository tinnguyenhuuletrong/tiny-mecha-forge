import { defineEffect, each } from "../src/forge.ts";

// At the foot of one ray, pointing along it. A pulse runs 0.42 m: the cue's "size" stretches it for the longer rays.
export default defineEffect({
  name: "sail-flash",
  title: "Hunting stripes",
  concept: "A sailfish lights up before it strikes: electric blue runs up the rays of his sail.",
  duration: 0.65,
  loop: true,
  layers: [
    ...each([0, 0.025, 0.05, 0.075, 0.1, 0.125, 0.15], (at, i) => ({
      name: `pulse-${i}`,
      spawn: { at, count: 1 },
      life: 0.3,
      from: { shape: "cone", angle: 0 },
      speed: 1.4,
      space: "local",
      size: 0.022 - i * 0.0018,
      color: ["#00d8ff", "#40f0ff"],
      alpha: 1 - i * 0.1,
      alphaOverLife: [
        [0, 0],
        [0.2, 1],
        [0.8, 1],
        [1, 0],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.11 },
    })),
    {
      name: "tip",
      spawn: { at: 0.28, count: 1 },
      life: 0.25,
      space: "local",
      size: 0.05,
      sizeOverLife: [
        [0, 0],
        [0.3, 1],
        [1, 0],
      ],
      color: "#9ff4ff",
      glow: 2.2,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
  ],
});
