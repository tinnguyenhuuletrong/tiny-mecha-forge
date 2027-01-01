import { defineEffect, each } from "../src/forge.ts";

// One arm is a chain of knots. Each knot is a ring of eight, one for each arm, at its own height (`floor` holds it up there).
// The ring gets narrower, so the arms close, and the knots near the tip turn faster, so the arms curl.
const KNOTS = 19,
  LIFE = 1.6,
  knots = each([...Array(KNOTS).keys()], (i) => {
    const u = i / (KNOTS - 1);
    return {
      i,
      u,
      wide: 0.115 * (1 - u) ** 0.8 + 0.045,
      high: 0.02 + 1.55 * Math.sin(u * 2.25),
      open: 0.4 + 0.85 * u ** 1.2, // how far from the middle it comes up
      shut: 0.45 + 0.38 * Math.sin(u * Math.PI) - 0.18 * u, // and where it ends
      curl: 75 * u ** 2,
    };
  }),
  /** It comes up from the foot to the tip, holds, and goes down again, the tip first. */
  grows = (u: number) =>
    [
      [0, 0],
      [0.05 + 0.17 * u, 0],
      [0.12 + 0.17 * u, 1.15],
      [0.18 + 0.17 * u, 1],
      [0.86 - 0.16 * u, 1],
      [0.98 - 0.16 * u, 0],
      [1, 0],
    ] as const;
export default defineEffect({
  name: "eight-arms",
  title: "Eight arms",
  concept: "He stamps, and the floor under them turns to ink: eight arms shoot up out of it, close over them like a fist, and pull back down.",
  duration: 0.1,
  layers: [
    {
      name: "drips", // nobody sees them: where they die, all the rest begins. One for each of three
      spawn: { count: 3 },
      life: 0.02,
      size: 0.01,
      alpha: 0.03,
      draw: { as: "sprite", look: "soft" },
      extra: { from: "target", over: 0.03 },
    },
    {
      name: "pool", // dark ink on the floor. The gate lies on it, and where there are no gates this is enough
      spawn: { count: 1, onDeathOf: "drips" },
      life: 1.72,
      size: 0.72,
      sizeOverLife: [
        [0, 0],
        [0.08, 1.1],
        [0.13, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: "#2b1745",
      draw: { as: "sprite", look: "disc", face: "axis" },
    },
    {
      name: "gate",
      spawn: { count: 3, at: 0.02 },
      life: 1.75,
      size: 1,
      sizeOverLife: [
        [0, 0],
        [0.08, 1.1],
        [0.13, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#b06be0", "#2b1745"],
      glow: 1.3,
      draw: { as: "sprite", look: "disc", face: "axis" },
      extra: { from: "target", over: 0.04, draw: { as: "gate" }, only: true },
    },
    ...each(knots, ({ i, u, wide, high, open, shut, curl }) => ({
      name: `knot-${i}`,
      spawn: { count: 8, onDeathOf: "drips" },
      life: LIFE,
      from: { shape: "ring" as const, radius: open, even: true },
      speed: (shut - open) * 3,
      move: { drag: 3, orbit: curl, floor: high },
      size: wide,
      sizeOverLife: grows(u),
      color: (["#4a2a73", "#5d3790", "#7a4bab"] as const)[Math.floor(u * 2.99)]!,
      draw: { as: "mesh" as const, mesh: "rock" as const },
    })),
    ...each(
      knots.filter(({ i }) => i % 3 === 0 && i > 5),
      ({ i, u, wide, high, open, shut, curl }) => ({
        name: `sucker-${i}`,
        spawn: { count: 8, onDeathOf: "drips" },
        life: LIFE,
        from: { shape: "ring" as const, radius: open + wide * 0.6, even: true },
        speed: (shut - open) * 3,
        move: { drag: 3, orbit: curl, floor: high + wide * 0.75 },
        size: wide * 0.6,
        sizeOverLife: grows(u),
        color: "#f49ac1",
        draw: { as: "mesh" as const, mesh: "rock" as const },
      }),
    ),
    {
      name: "drops",
      spawn: { count: 7, onDeathOf: "drips" },
      life: [0.6, 1],
      from: { shape: "cone", radius: 0.5, angle: 38 },
      speed: [2.5, 6],
      move: { gravity: 9.8, drag: 0.8, floor: 0.03 },
      size: [0.03, 0.1],
      sizeOverLife: [
        [0, 0],
        [0.15, 1],
        [0.7, 0.8],
        [1, 0],
      ],
      color: ["#1b1830", "#4a2f7a"],
      draw: { as: "mesh", mesh: "rock" },
    },
  ],
});
