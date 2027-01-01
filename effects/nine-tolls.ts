import { defineEffect, each } from "../src/forge.ts";

// Nine hoops of bronze hang one over the other round him: together they are a bell. At each toll one of them goes, the lowest first,
// and runs out over the floor as a ring of sound. A hoop is a ring of splinters that turns: so each of them lies along the ring.
const GAP = 0.12,
  /** Height and half the width of each hoop: a wide lip, a waist, a round crown. */
  BELL = [
    [0.06, 1.42],
    [0.26, 1.18],
    [0.54, 1.0],
    [0.88, 0.89],
    [1.24, 0.83],
    [1.6, 0.79],
    [1.94, 0.7],
    [2.2, 0.5],
    [2.36, 0.22],
  ] as const,
  tolls = each(BELL, ([high, wide], i) => ({ i, high, wide, at: 0.2 + GAP * i, far: 1.9 + 0.14 * i }));
export default defineEffect({
  name: "nine-tolls",
  title: "Nine tolls",
  concept:
    "A great bronze bell closes over him and strikes nine times: at each toll one hoop of it runs out over the floor as a ring of sound, farther than the last.",
  duration: 1.3,
  layers: [
    ...each(tolls, ({ i, high, wide, at }) => {
      const life = at + 0.08,
        comes = (0.008 * (8 - i)) / life; // the crown first, the lip last: it comes down over him
      return {
        name: `hoop-${i}`,
        spawn: { count: 18 },
        life,
        from: { shape: "ring" as const, radius: wide, even: true },
        speed: 0,
        move: { orbit: i % 2 ? -50 : 50, floor: high },
        size: wide * 0.34 + 0.1,
        sizeOverLife: [
          [0, 0],
          [comes, 0],
          [comes + 0.04 / life, 1.25],
          [comes + 0.07 / life, 1],
          [1 - 0.08 / life, 1],
          [1 - 0.04 / life, 1.35], // it swells, and goes
          [1, 0],
        ] as const,
        color: i === 0 ? "#c8382a" : i % 3 === 0 ? "#3f8a7b" : "#c98a42",
        draw: { as: "mesh" as const, mesh: "shard" as const, face: "velocity" as const },
      };
    }),
    ...each(tolls, ({ i, at, far }) => ({
      name: `toll-${i}`,
      spawn: { count: 1, at },
      life: 0.42,
      move: { floor: 0.04 },
      size: far,
      sizeOverLife: [
        [0, 0.35],
        [0.3, 0.7],
        [0.65, 0.92],
        [1, 1],
      ] as const,
      color: i % 2 ? "#d9822b" : "#ffc060",
      glow: 1.4,
      alphaOverLife: [
        [0, 0],
        [0.15, 1],
        [0.5, 0.75],
        [1, 0],
      ] as const,
      draw: { as: "sprite" as const, look: "ring" as const, face: "axis" as const },
    })),
    {
      name: "grit", // what lies on the floor hops at each toll
      spawn: { rate: 110, long: 1.05, at: 0.2 },
      life: [0.25, 0.45],
      from: { shape: "cone", radius: 2.3, angle: 15 },
      speed: [1, 2.2],
      move: { gravity: 9.8, floor: 0.02 },
      size: [0.02, 0.05],
      sizeOverLife: [
        [0, 1],
        [0.8, 1],
        [1, 0],
      ],
      color: ["#efe6cf", "#a8763e"],
      draw: { as: "mesh", mesh: "rock" },
    },
    ...each(
      tolls.filter(({ i }) => i % 2 === 0),
      ({ i, at, far }) => ({
        name: `shock-${i}`,
        spawn: { count: 1, at },
        life: 0.5,
        size: far * 1.15,
        sizeOverLife: [
          [0, 0.3],
          [1, 1],
        ] as const,
        alphaOverLife: [
          [0, 1],
          [1, 0],
        ] as const,
        draw: { as: "sprite" as const, look: "ring" as const },
        extra: { draw: { as: "bend" as const, push: 0.1 }, only: true },
      }),
    ),
    {
      name: "lamp",
      spawn: { rate: 1 / GAP, long: 1, at: 0.2 },
      life: 0.14,
      size: 4,
      color: "#ffb95a",
      glow: 1.8,
      alphaOverLife: [
        [0, 1],
        [1, 0],
      ],
      draw: { as: "light" },
    },
  ],
});
