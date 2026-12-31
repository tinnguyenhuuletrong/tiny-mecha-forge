import { defineEffect, each } from "../src/forge.ts";

// The nose gun of the plane, or the small gun between the lamps. +z is the way of the shot.
export default defineEffect({
  name: "rivet-spit",
  title: "Rivet spit",
  concept: "An old rivet gun that learned to shoot: a small amber star and three hot rivets one after the other, with a wisp of oily smoke.",
  duration: 0.12,
  layers: [
    ...each([0, 0.045, 0.09], (at, i) => ({
      name: `rivet-${i}`,
      spawn: { at, count: 2 },
      life: [0.2, 0.26],
      from: { shape: "cone", radius: 0.02, angle: 1.5 },
      speed: [11, 13],
      size: [0.035, 0.045],
      color: ["#ffd04a", "#ffb02e"],
      glow: 3,
      draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.03 },
    })),
    ...each([0, 0.045, 0.09], (at, i) => ({
      name: `flash-${i}`,
      spawn: { at, count: 1 },
      life: 0.05,
      space: "local",
      size: [0.18, 0.26],
      angle: [0, 360],
      color: "#ffd070",
      glow: 4,
      draw: { as: "sprite", look: "star" },
    })),
    {
      name: "smoke",
      spawn: { count: 5 },
      life: [0.35, 0.6],
      from: { shape: "cone", radius: 0.03, angle: 16 },
      speed: [0.8, 2],
      move: { drag: 3, gravity: -0.6 },
      size: [0.05, 0.08],
      sizeOverLife: [[0, 0.5], [1, 1.7]], // prettier-ignore
      color: ["#4a4d55", "#2b2f36"],
      alphaOverLife: [[0, 0.7], [1, 0]], // prettier-ignore
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.14,
      size: 1.6,
      color: "#ffb347",
      glow: 3,
      alphaOverLife: [[0, 1], [1, 0]], // prettier-ignore
      draw: { as: "light" },
    },
  ],
});
