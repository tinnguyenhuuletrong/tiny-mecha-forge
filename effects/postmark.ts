import { defineEffect, each } from "../src/forge.ts";

const RED = "#c8281e";
const PAPER = "#efe8d8";

// The round postmark and the bars beside it, as on an old envelope. The mark looks at you, the bars run on along the blow.
export default defineEffect({
  name: "postmark",
  title: "Postmark",
  concept: "He stamps you like a parcel: a round red postmark slaps down where his nose hits, its bars run on, and a few letters jump out of him.",
  duration: 0.05,
  layers: [
    {
      name: "bars",
      spawn: { count: 7 },
      life: 0.36,
      from: { shape: "cone", radius: 0.26, angle: 0, fill: "surface", even: true },
      speed: 7,
      move: { drag: 5 },
      size: 0.024,
      sizeOverLife: [
        [0, 1],
        [1, 0.6],
      ],
      color: RED,
      alphaOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "trail", long: 0.2 },
    },
    // Flat rounds on each other: a hard red rim, paper, a thin line, paper. It comes down big, then it is printed.
    ...each([0.36, 0.305, 0.235, 0.21], (size, i) => ({
      name: `mark-${i}`,
      spawn: { count: 1 },
      life: 0.32,
      size,
      sizeOverLife: [
        [0, 1.35],
        [0.2, 0.9],
        [0.3, 1],
        [1, 1],
      ],
      color: i % 2 ? PAPER : RED,
      alphaOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "disc" },
    })),
    // The place and the date: three short lines, too worn to read.
    {
      name: "date",
      spawn: { count: 3 },
      life: 0.32,
      from: { shape: "cone", radius: 0.1, angle: 0, fill: "surface", even: true },
      speed: 0.2,
      size: 0.022,
      sizeOverLife: [
        [0, 1.4],
        [0.2, 1],
        [1, 1],
      ],
      color: RED,
      alphaOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      draw: { as: "sprite", look: "disc", face: "velocity", stretch: 0.9 },
    },
    // They come out from under the edge of the mark, so that it stays clean.
    {
      name: "letters",
      spawn: { count: 9 },
      life: [0.7, 1.1],
      from: { shape: "ring", radius: 0.36 },
      speed: [1.2, 2.8],
      move: { gravity: 2.6, drag: 2.4, wave: { size: 0.05, speed: 1.5 }, floor: 0.02 },
      size: [0.07, 0.1],
      sizeOverLife: [
        [0, 0.6],
        [0.1, 1],
        [0.85, 1],
        [1, 0],
      ],
      angle: [0, 360],
      spin: [-420, 420],
      color: ["@accent", "#d9d2c2"],
      draw: { as: "mesh", mesh: "card" },
    },
  ],
});
