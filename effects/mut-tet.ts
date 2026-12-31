import { defineEffect, each } from "../src/forge.ts";

// A goat eats everything. The bite cracks the sweet box of the new year. Nothing here glows: it is sugar.
export default defineEffect({
  name: "mut-tet",
  title: "Mứt Tết",
  concept: "It bites, and it is the box of candied fruit of the new year that cracks: pink, green, orange and white sweets jump away over the floor.",
  duration: 0.05,
  layers: [
    ...each(
      ["#ff7fae", "#8ed23c", "#ff9a1c", "#fffaf0"],
      (color, i) =>
        ({
          name: `sweet-${i}`,
          spawn: { count: 3 },
          life: [0.7, 1],
          from: { shape: "cone", radius: 0.06, angle: 42 },
          speed: [2.2, 4.2],
          move: { gravity: 9.8, drag: 0.8, floor: 0.06 },
          size: [0.05, 0.095],
          sizeOverLife: [
            [0, 0.5],
            [0.1, 1],
            [0.8, 1],
            [1, 0],
          ],
          color,
          angle: [0, 360],
          spin: [-600, 600],
          draw: { as: "mesh", mesh: i % 2 ? "box" : "rock" },
        }) as const,
    ),
    {
      name: "crumbs",
      spawn: { count: 18 },
      life: [0.4, 0.8],
      from: { shape: "cone", radius: 0.06, angle: 65 },
      speed: [2, 5],
      move: { gravity: 9.8, drag: 1.2, floor: 0.02 },
      size: [0.014, 0.026],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#ffffff", "#ffc0d4"],
      draw: { as: "mesh", mesh: "box" },
    },
  ],
});
