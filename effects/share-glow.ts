import { defineEffect } from "../src/forge.ts";

// On the hot edge of the plow-blade, +z along the edge to the tip. "@accent" is the colour of the edge.
export default defineEffect({
  name: "share-glow",
  title: "Share glow",
  concept: "The hot ploughshare cuts the night: one wide amber sheet with a pale edge, and crumbs of dry soil that fall out of it.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "sheet",
      spawn: { rate: 900 },
      life: 0.22,
      size: 0.32,
      sizeOverLife: [[0, 1], [1, 0.45]], // prettier-ignore
      color: ["#fff2c8", "@accent"],
      alphaOverLife: [[0, 1], [0.5, 0.85], [1, 0]], // prettier-ignore
      glow: 1.7,
      draw: { as: "ribbon" },
    },
    {
      name: "crumbs",
      spawn: { rate: 90 },
      life: [0.3, 0.55],
      from: { shape: "box", size: [0.05, 0.05, 0.5] },
      speed: [0.3, 1.2],
      move: { inherit: 0.2, gravity: 9.8, drag: 1, floor: 0.02 },
      size: [0.018, 0.04],
      color: ["#6b4a2f", "#3d2a1c"],
      angle: [0, 360],
      spin: [-500, 500],
      draw: { as: "mesh", mesh: "rock" },
    },
    {
      name: "lamp",
      spawn: { rate: 20 },
      life: 0.14,
      size: 1.8,
      color: "@accent",
      glow: 2,
      alphaOverLife: [[0, 1], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
