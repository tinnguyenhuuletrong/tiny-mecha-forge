import { defineEffect } from "../src/forge.ts";

export default defineEffect({
  name: "horn-line",
  title: "Horn line",
  concept: "Each horn draws a fine gold line through the air. When the ship rolls, the two lines close into a full moon round it.",
  duration: 0.5,
  loop: true,
  layers: [
    {
      name: "line",
      spawn: { rate: 800 },
      life: 0.42,
      size: 0.035,
      sizeOverLife: [
        [0, 0.8],
        [0.2, 1],
        [1, 0],
      ],
      color: "#ffd060",
      colorOverLife: [
        [0, "#ffffff"],
        [1, "#f0a030"],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "disc" },
    },
  ],
});
