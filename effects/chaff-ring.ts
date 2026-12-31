import { defineEffect } from "../src/forge.ts";

// On the ground under him, pointing up. The ring starts outside the body and is low: what one sees from above is the robot in a gold ring.
export default defineEffect({
  name: "chaff-ring",
  title: "Chaff ring",
  concept:
    "He comes down in the stubble: a ring of field dust runs out, and straw flies up all round him and sinks back slowly, gold in the lamp light.",
  duration: 0.05,
  layers: [
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.42,
      size: 1.7,
      sizeOverLife: [[0, 0.35], [0.4, 0.8], [1, 1]], // prettier-ignore
      color: "#fff0c8",
      alphaOverLife: [[0, 1], [0.5, 0.8], [1, 0]], // prettier-ignore
      draw: { as: "sprite", look: "ring", face: "axis", soft: 0.05 },
    },
    {
      name: "dust",
      spawn: { count: 26 },
      life: [0.45, 0.85],
      from: { shape: "ring", radius: 0.6, even: true },
      speed: [1.8, 3.2],
      move: { drag: 3.6, gravity: -0.3, floor: 0.08 },
      size: [0.12, 0.2],
      sizeOverLife: [[0, 0.4], [0.3, 1], [1, 1.5]], // prettier-ignore
      color: ["#cfae7c", "#94724a"],
      alphaOverLife: [[0, 0.95], [0.5, 0.75], [1, 0]], // prettier-ignore
      angle: [0, 360],
      spin: [-50, 50],
      draw: { as: "sprite", look: "smoke", soft: 0.12 },
    },
    {
      name: "straw",
      spawn: { count: 52 },
      life: [0.8, 1.4],
      from: { shape: "cone", radius: 0.75, angle: 38, fill: "surface" },
      speed: [2, 4.2],
      move: { gravity: 2.6, drag: 2, wave: { size: 0.05, speed: 1.2 }, floor: 0.02 },
      size: [0.018, 0.028],
      sizeOverLife: [[0, 1], [0.8, 1], [1, 0]], // prettier-ignore
      color: ["#ffdc6a", "#e39a26"],
      glow: 1.4,
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.06 },
    },
  ],
});
