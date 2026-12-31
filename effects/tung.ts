import { defineEffect, each } from "../src/forge.ts";

// Each ray has a wind of its own: so there are fourteen, and all as far apart.
export default defineEffect({
  name: "tung",
  title: "Tùng!",
  concept: "The big beat, when he comes down on his drums: the fourteen rays of the bronze sun shoot over the ground.",
  duration: 0.2,
  layers: [
    ...each(
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      (i) =>
        ({
          name: `ray-${i}`,
          spawn: { count: 1 },
          life: 0.6,
          move: { drag: 5, wind: [25 * Math.cos((i * Math.PI) / 7), 0, 25 * Math.sin((i * Math.PI) / 7)] },
          size: 0.12,
          sizeOverLife: [
            [0, 0.3],
            [0.2, 1],
            [1, 0.6],
          ],
          color: "#ffbe3a",
          glow: 1.6,
          alphaOverLife: [
            [0, 0],
            [0.12, 1],
            [0.6, 0.9],
            [1, 0],
          ],
          draw: { as: "sprite", look: "spark", face: "velocity", stretch: 0.12 },
        }) as const,
    ),

    {
      name: "ring",
      spawn: { count: 1 },
      life: 0.55,
      size: 2.2,
      sizeOverLife: [
        [0, 0.2],
        [0.4, 0.8],
        [1, 1],
      ],
      color: "#ffc24a",
      glow: 1.5,
      alphaOverLife: [
        [0, 1],
        [0.4, 0.8],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", face: "axis" },
    },
    {
      name: "echo",
      spawn: { at: 0.14, count: 1 },
      life: 0.5,
      size: 1.7,
      sizeOverLife: [
        [0, 0.2],
        [0.4, 0.8],
        [1, 1],
      ],
      color: "#e2950a",
      glow: 1.3,
      alphaOverLife: [
        [0, 1],
        [0.4, 0.7],
        [1, 0],
      ],
      draw: { as: "sprite", look: "ring", face: "axis" },
    },
    {
      name: "lamp",
      spawn: { count: 1 },
      life: 0.4,
      size: 4,
      color: "#ffa030",
      glow: 3,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
