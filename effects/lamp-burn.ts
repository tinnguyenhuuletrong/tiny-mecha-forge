import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "lamp-burn",
  title: "Keeper's burn",
  concept:
    "Where the ray lands the paint scorches: a dark burn stays on the armour, its cracks glow warm and go cold, and a few sparks spit off it and bounce.",
  duration: 0.5,
  layers: [
    {
      name: "burn",
      spawn: { count: 1 },
      life: 4,
      from: { shape: "point" },
      size: 0.7,
      sizeOverLife: [
        [0, 0.5],
        [0.15, 1],
        [1, 1],
      ],
      color: ["#15121a", "#ffb347"],
      alpha: 0.85,
      alphaOverLife: [
        [0, 0],
        [0.03, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke", face: "axis" },
      extra: { draw: { as: "mark", heat: 0.9 } },
    },
    {
      name: "spit",
      spawn: { rate: 30, long: 0.3 },
      life: [0.3, 0.7],
      from: { shape: "cone", angle: 50 },
      speed: [1, 3.5],
      move: { gravity: 9.8, drag: 0.8, floor: 0.01 },
      size: [0.003, 0.005],
      color: ["#fff0c8", "#ff9a3a"],
      glow: 2.5,
      alphaOverLife: [
        [0, 1],
        [0.6, 0.8],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.04, blend: "add" },
      extra: { sim: { many: 12, bounce: 0.4, grip: 0.2 } },
    },
    {
      name: "smoke",
      spawn: { at: 0.05, rate: 14, long: 0.4 },
      life: [1, 1.8],
      from: { shape: "sphere", radius: 0.1 },
      speed: [0.1, 0.3],
      move: { gravity: -0.5, drag: 0.8 },
      size: [0.06, 0.12],
      sizeOverLife: [
        [0, 0.5],
        [1, 2],
      ],
      color: ["#3a3b42", "#6b6d76"],
      alpha: 0.2,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
  ],
});
