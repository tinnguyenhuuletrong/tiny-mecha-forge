import { defineEffect } from "../src/forge.ts";

// Hexagonal ground rune seal stamped when Ironhex leaps, lands, transforms, or stands victorious.
export default defineEffect({
  name: "hex-seal",
  title: "Hex seal",
  concept: "He lands or leaps and brands a magic circle beneath him: an emerald ring sweeps out with six rising rune nodes and low green mist.",
  duration: 0.08,
  layers: [
    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.55,
      size: 1.35,
      sizeOverLife: [
        [0, 0.25],
        [0.35, 0.85],
        [1, 1.05],
      ],
      color: "#3cff88",
      alphaOverLife: [
        [0, 1],
        [0.65, 0.8],
        [1, 0],
      ],
      glow: 2.2,
      draw: { as: "sprite", look: "ring", blend: "add", face: "axis" },
    },
    {
      name: "nodes",
      spawn: { count: 6 },
      life: 0.6,
      from: { shape: "ring", radius: 0.72, even: true },
      speed: 0.5,
      move: { gravity: -2.2, orbit: 36 },
      size: 0.08,
      sizeOverLife: [
        [0, 0.3],
        [0.2, 1],
        [0.8, 0.8],
        [1, 0],
      ],
      color: ["#e6c35c", "#7affad"],
      glow: 2.4,
      draw: { as: "sprite", look: "star", blend: "add" },
    },
    {
      name: "mist",
      spawn: { count: 18 },
      life: [0.45, 0.85],
      from: { shape: "ring", radius: 0.42 },
      speed: [1.1, 2.2],
      move: { drag: 3.5, gravity: -0.35, floor: 0.08 },
      size: [0.1, 0.18],
      sizeOverLife: [
        [0, 0.4],
        [0.3, 1],
        [1, 1.4],
      ],
      color: ["#16422c", "#2d8a55"],
      alpha: 0.45,
      alphaOverLife: [
        [0, 0.75],
        [0.5, 0.45],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.5,
      size: 2.8,
      color: "#3cff88",
      glow: 2.2,
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
