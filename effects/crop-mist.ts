import { defineEffect } from "../src/forge.ts";

// Under the spray bar of one wing, +z is back, y runs along the bar. Straw yellow, not green: a green mist is lost on the grass of a map.
export default defineEffect({
  name: "crop-mist",
  title: "Crop mist",
  concept: "The spray bars open: a wide, flat curtain of straw-yellow mist hangs behind the wings and sinks. Good for the wheat, bad for aliens.",
  duration: 0.4,
  loop: true,
  layers: [
    {
      name: "mist",
      spawn: { rate: 46 },
      life: [0.75, 1.3],
      from: { shape: "box", size: [0.05, 0.8, 0.05] },
      speed: [2.2, 3.4],
      move: { drag: 1.4, gravity: 0.6 },
      size: [0.13, 0.2],
      sizeOverLife: [[0, 0.4], [1, 2.2]], // prettier-ignore
      color: ["#fff4b4", "#f3e08a"],
      alphaOverLife: [[0, 0.85], [0.5, 0.6], [1, 0]], // prettier-ignore
      draw: { as: "sprite", look: "soft", soft: 0.2 },
    },
    {
      name: "drops",
      spawn: { rate: 40 },
      life: [0.3, 0.6],
      from: { shape: "box", size: [0.03, 0.8, 0.03] },
      speed: [2.6, 4],
      move: { gravity: 5, drag: 0.8 },
      size: [0.012, 0.02],
      color: ["#ffffe0", "#ffd87a"],
      glow: 1.2,
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.03 },
    },
  ],
});
