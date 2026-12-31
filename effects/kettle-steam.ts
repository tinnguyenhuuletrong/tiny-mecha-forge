import { defineEffect } from "../src/forge.ts";

// The kettle gun lets off a hot blast of steam with a whistle ring, and a few drops of boiling water spit out with it.
export default defineEffect({
  name: "kettle-steam",
  title: "Kettle steam",
  concept: "The kettle fires: a hot white jet of steam, a whistle ring at the mouth, and a few drops of boiling water spat out with it.",
  duration: 0.05,
  layers: [
    {
      name: "jet",
      spawn: { count: 10 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.1, angle: 8 },
      speed: [6, 9],
      move: { drag: 2.2, gravity: -0.2 },
      size: [0.12, 0.2],
      sizeOverLife: [
        [0, 0.6],
        [1, 1.8],
      ],
      color: ["#ffffff", "#e0f4fb"],
      alphaOverLife: [
        [0, 0.9],
        [1, 0],
      ],
      angle: [0, 360],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
    {
      name: "whistle",
      spawn: { count: 1 },
      life: 0.3,
      size: 0.3,
      sizeOverLife: [
        [0, 0.3],
        [1, 1.8],
      ],
      color: "#e8f8ff",
      alphaOverLife: [
        [0, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", face: "camera" },
    },
    {
      name: "drops",
      spawn: { count: 6 },
      life: [0.3, 0.5],
      from: { shape: "cone", radius: 0.05, angle: 20 },
      speed: [3, 5],
      move: { gravity: 9.8, drag: 0.5, floor: 0.02 },
      size: [0.02, 0.03],
      color: ["#ffd9a8", "#bfe9f8"],
      glow: 1.5,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.08 },
    },
  ],
});
