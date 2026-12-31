import { defineEffect } from "../src/forge.ts";

// One lamp, +z is the way it shines. All layers are "local": the beam turns with the lamp.
// Quiet on purpose. The cone is thin cream mist, not added light: amber light added to green grass turns lemon.
export default defineEffect({
  name: "high-beam-cone",
  title: "High beam",
  concept: "A tractor's headlight at night: a warm star in the glass and a soft cone of amber light in front of it.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "cone",
      spawn: { rate: 40 },
      life: 0.34,
      space: "local",
      from: { shape: "cone", angle: 1 },
      speed: 4.4,
      size: 0.4,
      sizeOverLife: [[0, 0.16], [1, 1]], // prettier-ignore
      color: "#ffe9c4",
      alphaOverLife: [[0, 0.2], [0.5, 0.08], [1, 0]], // prettier-ignore
      draw: { as: "sprite", look: "soft", soft: 0.3 },
    },
    {
      name: "glass",
      spawn: { rate: 5 },
      life: 0.4,
      space: "local",
      size: 0.13,
      color: "#ffe2a0",
      alphaOverLife: [[0, 0], [0.5, 0.7], [1, 0]], // prettier-ignore
      glow: 2,
      draw: { as: "sprite", look: "soft", blend: "add" },
    },
  ],
});
