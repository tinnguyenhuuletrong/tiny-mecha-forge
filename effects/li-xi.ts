import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "li-xi",
  title: "Lì xì",
  concept: "Lucky money: red envelopes and gold coins. All he flies past get some.",
  duration: 0.45,
  layers: [
    {
      name: "envelopes",
      spawn: { rate: 46 },
      life: [0.9, 1.5],
      from: { shape: "cone", radius: 0.15, angle: 34 },
      speed: [1.6, 3.4],
      move: { drag: 1.4, gravity: 3, floor: 0.03 },
      size: [0.075, 0.1],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-500, 500],
      color: ["#d3170c", "#e8281a"],
      draw: { as: "mesh", mesh: "card" },
    },
    {
      name: "coins",
      spawn: { rate: 80 },
      life: [0.7, 1.3],
      from: { shape: "cone", radius: 0.15, angle: 40 },
      speed: [1.8, 4],
      move: { drag: 1.4, gravity: 4, floor: 0.02 },
      size: [0.022, 0.034],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#ffcf3a", "#f0a010"],
      glow: 1.6,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
