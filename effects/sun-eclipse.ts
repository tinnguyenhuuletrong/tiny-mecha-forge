import { defineEffect } from "../src/forge.ts";

// Sekhem, destroyed: it lies flat on his sun disc and puts it out when "sun-fall" bursts (0.6 s).
// "loop" with one long "count" layer: it follows the disc while he goes down, and stays on the last frame.
export default defineEffect({
  name: "sun-eclipse",
  title: "Eclipse",
  concept: "His sun goes out: the disc behind his head turns to a dead coal, and only the gold rim is left.",
  duration: 30,
  loop: true,
  layers: [
    {
      name: "dark",
      spawn: { at: 0.6, count: 1 },
      life: 29,
      space: "local",
      size: 0.45,
      color: "#2a140a",
      alphaOverLife: [
        [0, 0],
        [0.006, 0.92],
        [1, 0.92],
      ],
      draw: { as: "sprite", look: "disc", face: "axis" },
    },
  ],
});
