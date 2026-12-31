import { defineEffect } from "../src/forge.ts";

// Hot embers lift off the axe on his crown, slowly, and sway as they go. Small and sparse: they never hide the face.
export default defineEffect({
  name: "ember-breath",
  title: "Ember breath",
  concept: "The axe on his crown is still hot: a few orange embers rise off the edge and drift away.",
  duration: 1,
  loop: true,
  layers: [
    {
      name: "embers",
      spawn: { rate: 12 },
      life: [1.2, 2.2],
      from: { shape: "cone", radius: 0.2, angle: 22 },
      speed: [0.4, 1.1],
      move: { gravity: -0.35, drag: 1.2, wave: { size: 0.08, speed: 1.1 } },
      size: [0.018, 0.03],
      sizeOverLife: [
        [0, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      color: ["#ffb347", "#ff5a1f"],
      colorOverLife: [
        [0, "#fff0b0"],
        [0.5, "#ff8a2e"],
        [1, "#8a1a0a"],
      ],
      glow: 5,
      draw: { as: "sprite", look: "spark", blend: "add", face: "camera" },
    },
    {
      name: "heat",
      spawn: { count: 1 },
      life: 0.9,
      size: 0.6,
      color: "#ff9a3a",
      glow: 1.2,
      alphaOverLife: [
        [0, 0.35],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
