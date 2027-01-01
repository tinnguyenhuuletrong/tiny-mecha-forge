import { defineEffect, each } from "../src/forge.ts";

// Five lines, one after the other, as his pen comes round. The nibs that stand on them are in effects/nib-fence.ts, and the first line lies at 18
// degrees because there a ring of five starts at his side.
const LONG = 4,
  TURNS = [18, 90, 162, -126, -54],
  SOON = 0.05,
  RUN = 0.3;
export default defineEffect({
  name: "red-line",
  title: "Red line",
  concept:
    "He signs with his whole body: five red lines run out of his pen over the floor, and his handwriting lifts off them and burns. Nobody crosses.",
  duration: 1.2,
  layers: [
    // The ink on the floor: wet blots so close together that they are one line.
    ...each(TURNS, (turn, i) => ({
      name: `line-${i}`,
      spawn: { rate: 110, long: RUN, at: i * SOON },
      life: [1.25, 1.35] as const,
      size: [0.2, 0.24] as const,
      sizeOverLife: [
        [0, 0.2],
        [0.06, 1.1],
        [0.1, 1],
        [0.8, 0.9],
        [1, 0],
      ] as const,
      color: "#c0150d",
      draw: { as: "sprite" as const, look: "disc" as const, face: "axis" as const },
      extra: { run: { long: LONG, wide: 0.04, turn }, over: 0.02, only: true },
    })),
    // His handwriting: loops that run along the line and rise off it.
    ...each(TURNS, (turn, i) => ({
      name: `script-${i}`,
      spawn: { rate: 40, long: RUN, at: i * SOON + 0.1 },
      life: [0.6, 0.8] as const,
      from: { shape: "ring" as const, radius: 0.34 },
      speed: 0,
      move: { orbit: 700, gravity: -2.6 },
      size: 0.04,
      color: ["#ffc24a", "#ff6a14"] as const,
      glow: 2.2,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [0.7, 1],
        [1, 0],
      ] as const,
      draw: { as: "trail" as const, long: 0.42 },
      extra: { run: { long: LONG, turn }, over: 0.08, only: true },
    })),
    // Ink that the nibs throw up. Without `run` it sprays out in front of him. Who stands so near to the line is hurt.
    ...each(TURNS, (turn, i) => ({
      name: `drops-${i}`,
      spawn: { rate: 90, long: RUN, at: i * SOON + 0.06 },
      life: [0.5, 0.8] as const,
      from: { shape: "cone" as const, angle: 40 },
      speed: [2, 5] as const,
      move: { gravity: 12, floor: 0.03 },
      size: [0.03, 0.08] as const,
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ] as const,
      color: ["@main", "#ff3b22"] as const,
      draw: { as: "mesh" as const, mesh: "rock" as const },
      extra: { run: { long: LONG, wide: 0.5, turn }, over: 0.05 },
    })),
    {
      name: "glare",
      spawn: { count: 1 },
      life: 1.2,
      size: 4,
      color: "#ff4a24",
      glow: 1.6,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      draw: { as: "light" },
      extra: { over: 0.8 },
    },
  ],
});
