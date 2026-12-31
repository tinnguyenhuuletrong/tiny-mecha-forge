import { defineEffect } from "../src/forge.ts";

// At the tip of the bill: the white lip of the crescent that water-cut draws along the blade.
export default defineEffect({
  name: "water-edge",
  title: "Water edge",
  concept: "The white lip of the crescent: a thin bright line where the tip of the bill went.",
  duration: 0.1,
  loop: true,
  layers: [
    {
      name: "lip",
      spawn: { rate: 600 },
      life: [0.2, 0.24],
      from: { shape: "box", size: [0.01, 0.01, 0.06] },
      move: { inherit: 0.04 },
      size: 0.045,
      sizeOverLife: [
        [0, 1],
        [1, 0.65],
      ],
      color: "#f2feff",
      alphaOverLife: [
        [0, 1],
        [0.45, 1],
        [1, 0],
      ],
      glow: 1.8,
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.11 },
    },
  ],
});
