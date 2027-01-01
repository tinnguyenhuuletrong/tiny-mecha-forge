import { defineEffect, each } from "../src/forge.ts";

// A ring of five that you hardly see flies out to each place. Where it dies a nib stands up. No `extra`: an old phone has the whole star too.
const PLACES = [0.95, 1.55, 2.15, 2.75, 3.35, 3.95],
  FLY = 0.05,
  END = PLACES.length - 1;
export default defineEffect({
  name: "nib-fence",
  title: "Nib fence",
  concept:
    "On each red line the law stands up: a row of pen nibs, gold and red, point to the sky, each in its own blot of ink, and a full stop at the end.",
  duration: 0.55,
  layers: [
    ...each(PLACES, (far, i) => ({
      name: `way-${i}`,
      spawn: { count: 5, at: 0.03 + far * 0.11 },
      life: FLY,
      from: { shape: "ring" as const, radius: 0, even: true },
      speed: far / FLY,
      size: 0.01,
      alpha: 0.03,
      draw: { as: "sprite" as const, look: "soft" as const },
    })),
    ...each(PLACES, (_, i) => ({
      name: `blot-${i}`,
      spawn: { count: 1, onDeathOf: `way-${i}` },
      life: 1.3,
      size: i === END ? 0.55 : 0.27,
      sizeOverLife: [
        [0, 0],
        [0.07, 1.15],
        [0.12, 1],
        [0.8, 0.95],
        [1, 0],
      ] as const,
      color: "#c0150d",
      draw: { as: "sprite" as const, look: "disc" as const, face: "axis" as const },
    })),
    ...each(PLACES, (_, i) => ({
      name: `nib-${i}`,
      spawn: { count: 1, onDeathOf: `way-${i}` },
      life: 0.95,
      from: { shape: "cone" as const, angle: 0 },
      speed: 0.02,
      size: i === END ? 1.45 : 1.05,
      sizeOverLife: [
        [0, 0],
        [0.1, 1.15],
        [0.16, 1],
        [0.8, 1],
        [1, 0],
      ] as const,
      color: i % 2 ? "@accent" : "#ff3b22",
      draw: { as: "mesh" as const, mesh: "shard" as const, face: "velocity" as const },
    })),
    ...each([1, 3, END], (i) => ({
      name: `splash-${i}`,
      spawn: { count: 5, onDeathOf: `way-${i}` },
      life: [0.5, 0.8] as const,
      from: { shape: "cone" as const, angle: 40 },
      speed: [2, 5] as const,
      move: { gravity: 12, floor: 0.03 },
      size: [0.04, 0.09] as const,
      color: ["@main", "#ff3b22"] as const,
      draw: { as: "mesh" as const, mesh: "rock" as const },
    })),
  ],
});
