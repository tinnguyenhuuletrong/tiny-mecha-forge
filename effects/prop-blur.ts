import { defineEffect } from "../src/forge.ts";

// On the hub of the propeller, +z along its shaft. "local", so the disc stays on the nose.
export default defineEffect({
  name: "prop-blur",
  title: "Propeller blur",
  concept: "The propeller at speed: a thin pale disc with a cream rim.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "disc",
      spawn: { count: 1 },
      life: 0.5,
      space: "local",
      size: 0.3,
      color: "#fff3d6",
      alpha: 0.32,
      draw: { as: "sprite", look: "disc", face: "axis" },
    },
    {
      name: "rim",
      spawn: { count: 1 },
      life: 0.5,
      space: "local",
      size: 0.32,
      color: "#ffe2a0",
      alpha: 0.85,
      draw: { as: "sprite", look: "ring", face: "axis" },
    },
  ],
});
