import { defineEffect } from "../src/forge.ts";

// The firebranch throws a fat column of water for as long as the trigger is held: many drops, stretched along the way, with a little spray and a breath of steam at the nozzle.
export default defineEffect({
  name: "hose-jet",
  title: "Hose jet",
  concept:
    "A fat column of water out of a fire hose: a bright core of stretched drops, a wider spray that breaks apart, and a breath of steam at the nozzle.",
  duration: 0.3,
  layers: [
    {
      name: "column",
      spawn: { rate: 240 },
      life: [0.2, 0.32],
      from: { shape: "cone", radius: 0.1, angle: 2 },
      speed: [10, 13],
      move: { gravity: 6, drag: 0.2, floor: 0.02 },
      size: [0.05, 0.075],
      sizeOverLife: [
        [0, 1],
        [1, 0.7],
      ],
      color: ["#8fe4ff", "#f0fcff"],
      glow: 1.4,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.16 },
    },
    {
      name: "spray",
      spawn: { rate: 90 },
      life: [0.25, 0.45],
      from: { shape: "cone", radius: 0.12, angle: 9 },
      speed: [5, 8],
      move: { gravity: 9.8, drag: 0.6, floor: 0.02 },
      size: [0.03, 0.05],
      sizeOverLife: [
        [0, 1],
        [1, 0.4],
      ],
      color: ["#58d8ff", "#c8f4ff"],
      glow: 1.2,
      draw: { as: "sprite", look: "soft", blend: "add", face: "velocity", stretch: 0.08 },
    },
    {
      name: "steam",
      spawn: { count: 5 },
      life: [0.4, 0.7],
      from: { shape: "cone", radius: 0.1, angle: 20 },
      speed: [0.8, 2],
      move: { drag: 4, gravity: -0.5 },
      size: [0.1, 0.16],
      sizeOverLife: [
        [0, 0.4],
        [1, 1.4],
      ],
      color: ["#f2fbff", "#b8e8f8"],
      alphaOverLife: [
        [0, 0.8],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-30, 30],
      draw: { as: "sprite", look: "smoke", soft: 0.15 },
    },
  ],
});
