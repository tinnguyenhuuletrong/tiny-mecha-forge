import { defineModule, range } from "../src/forge.ts";

// The case is yawed about its middle so that it shows its face to the front as well as to the side.
// An arm slot takes no `rot` from the mech, so the turn has to live in the parts.
const YAW = -24,
  PIVOT = 3,
  sin = Math.sin((YAW * Math.PI) / 180),
  cos = Math.cos((YAW * Math.PI) / 180);

/** A point of the flat case carried round with it, and a part's own turn added to the yaw. */
const at = (x: number, y: number, z: number, own = 0) => ({
  pos: [x * cos + (z - PIVOT) * sin, y, PIVOT - x * sin + (z - PIVOT) * cos] as [number, number, number],
  rot: [0, YAW + own, 0] as [number, number, number],
});

const half = (outline: [number, number][], s: number): [number, number][] => outline.map(([x, y]) => [x * s, y]);
const sides = [
  { s: 1, tag: "a" },
  { s: -1, tag: "b" },
];

export default defineModule({
  name: "elytron",
  title: "Elytron",
  concept: "One whole wing case pulled off a giant jewel beetle and strapped on: domed, striped, split by a gold seam, pointed like a tail.",
  fits: ["arm"],
  size: "L",
  hp: 140,
  palette: {
    shell: "@main",
    under: "@second",
    gilt: "@accent",
    wine: "#a8275f",
    amber: { color: "#ffb52e", finish: "glow" },
  },
  parts: [
    { name: "strap", shape: "box", color: "under", size: [6, 9, 5.6], pos: [0, 0, -0.2] },
    {
      name: "rim",
      shape: "plate",
      color: "gilt",
      outline: [
        [-9, 25],
        [9, 25],
        [15.5, 16],
        [16, 2],
        [10, -14],
        [0, -26],
        [-10, -14],
        [-16, 2],
        [-15.5, 16],
      ],
      depth: 2.6,
      ...at(0, 0, 3),
    },
    {
      name: "lining",
      shape: "plate",
      color: "under",
      outline: [
        [-8, 22],
        [8, 22],
        [13, 14],
        [13.4, 2],
        [8, -12],
        [0, -22],
        [-8, -12],
        [-13.4, 2],
        [-13, 14],
      ],
      depth: 1.4,
      bevel: 0.4,
      ...at(0, 0, 1.5),
    },
    ...sides.map(({ s, tag }) => ({
      name: `case-${tag}`,
      shape: "plate" as const,
      color: "shell" as const,
      outline: half(
        [
          [0.7, 23],
          [8, 23],
          [13.4, 15],
          [13.8, 2],
          [8.4, -13],
          [0.7, -22],
        ],
        s,
      ),
      depth: 3.2,
      bevel: 1.4,
      ...at(0, 0, 5.4, 7 * s),
    })),
    ...sides.map(({ s, tag }) => ({
      name: `stripe-${tag}`,
      shape: "plate" as const,
      color: "wine" as const,
      outline: half(
        [
          [4, 19],
          [7.4, 19],
          [9.6, 3],
          [3.4, -13],
          [3, -10],
          [6, 3],
        ],
        s,
      ),
      depth: 1.6,
      bevel: 0.4,
      ...at(0, 0, 6.8, 7 * s),
    })),
    { name: "seam", shape: "box", color: "gilt", size: [1.8, 44, 2.4], chamfer: 0.6, ...at(0, 0.5, 7) },
    {
      name: "crest",
      shape: "plate",
      color: "under",
      outline: [
        [-7, 24],
        [7, 24],
        [3.6, 16],
        [0, 11],
        [-3.6, 16],
      ],
      depth: 2.6,
      ...at(0, 0, 7.8),
    },
    {
      name: "scutellum",
      shape: "plate",
      color: "gilt",
      outline: [
        [-4, 22],
        [4, 22],
        [0, 14],
      ],
      depth: 1.6,
      ...at(0, 0, 9.4),
    },
    { name: "jewel", shape: "ball", color: "amber", size: [3.6, 3.6, 2.4], ...at(0, 19.4, 10.2) },
    ...sides.flatMap(({ s, tag }) =>
      range(3, (i) => ({
        name: `rivet-${tag}${i}`,
        shape: "ball" as const,
        color: "gilt" as const,
        size: [2.2, 2.2, 1.8] as [number, number, number],
        ...at(11.2 * s, 14 - 6 * i, 6.4),
      })),
    ),
  ],
});
