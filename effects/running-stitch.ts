import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "running-stitch",
  title: "Running stitch",
  concept: "Where the swift flies, it sews: each ring of its tail leaves a row of short red stitches in the air, that come loose and are gone.",
  duration: 1,
  loop: true,
  layers: [
    // +z is out of the tail. The gaps make it a seam and not a jet.
    {
      name: "stitches",
      spawn: { rate: 11 },
      life: 0.7,
      from: { shape: "cone", angle: 1 },
      speed: 1.9,
      size: 0.02,
      color: "@accent",
      glow: 1.5,
      alphaOverLife: [
        [0, 1],
        [0.75, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.035 },
    },
  ],
});
