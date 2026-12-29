import { defineModule, free, hull, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// One half of a beetle's back, seen from the front: [y, inner x, outer x], top to bottom.
const ROWS: [number, number, number][] = [
  [22, 7, 9],
  [24.5, 5, 13],
  [18, 0.6, 15.5],
  [4, 0.6, 14.5],
  [-10, 0.6, 11],
  [-19, 0.6, 7],
  [-24.5, 0.6, 2],
];
// The shell bulges like a barrel: high at the middle seam, falling back at the rim.
const face = (x: number) => 9 - 5.5 * (x / 16) ** 2;
const half = skin(
  ROWS.map(([y, a, b]): Vec3[] => {
    const xs = range(7, (i) => a + ((b - a) * i) / 6);
    return [...xs.map((x): Vec3 => [x, y, face(x)]), ...xs.toReversed().map((x): Vec3 => [x, y, face(x) - 2.6])];
  }),
);
const rimPath: Vec3[] = [...ROWS.map(([y, , b]): Vec3 => [b, y, face(b) - 1]), [0.6, -24.5, face(0.6) - 1]];
const hornMark = hull(
  [-1, 1].flatMap((s): Vec3[] => [
    [s * 1.6, -5, 0],
    [s * 2.2, 3, 0],
    [0, -7, 1.2],
    [0, 3, 1.8],
  ]),
);
const prong = hull([
  [0.2, 1, 0],
  [2.6, 1, 0],
  [6.5, 9, 0],
  [1.5, 4, 1.4],
]);

export default defineModule({
  name: "wingcase",
  title: "Wingcase",
  concept: "A beetle's two hard wing covers, shut tight and worn as one tall door. The seam down the middle carries its horn.",
  fits: ["arm"],
  size: "L",
  hp: 120,
  palette: {
    shell: "@main",
    night: "@second",
    gold: "@accent",
    ink: { color: "#15131c", finish: "matte" },
    eye: { color: "#ffb21f", finish: "glow" },
  },
  parts: [
    { name: "strap", shape: "box", color: "ink", size: [6, 8, 9], pos: [0, 0, -1.5] },
    { name: "liner", shape: "box", color: "ink", size: [14, 30, 3], chamfer: 1, pos: [0, 0, 4] },
    { name: "elytron", shape: "free", color: "night", mesh: free(half) },
    { name: "elytron-right", shape: "free", color: "night", mesh: free(put(half, [0, 0, 0], [0, 0, 0], [-1, 1, 1])) },
    { name: "rim", shape: "tube", color: "gold", r: 1.2, straight: true, path: rimPath },
    { name: "rim-right", shape: "tube", color: "gold", r: 1.2, straight: true, path: rimPath.map(([x, y, z]): Vec3 => [-x, y, z]) },
    {
      name: "stripe",
      shape: "tube",
      color: "night",
      r: 1,
      path: [
        [5, 17, 8.8],
        [6, 3, 8.6],
        [4, -12, 9],
        [1.6, -20, 8.9],
      ],
    },
    {
      name: "stripe-right",
      shape: "tube",
      color: "night",
      r: 1,
      path: [
        [-5, 17, 8.8],
        [-6, 3, 8.6],
        [-4, -12, 9],
        [-1.6, -20, 8.9],
      ],
    },
    {
      name: "boss",
      shape: "free",
      color: "night",
      pos: [0, 8, 8.6],
      mesh: free(
        hull([
          [-6, 8, 0],
          [6, 8, 0],
          [-8, 1, 0],
          [8, 1, 0],
          [0, -10, 0],
          [0, 2, 3.4],
        ]),
      ),
    },
    { name: "hornmark", shape: "free", color: "gold", pos: [0, 8, 10.6], mesh: free(hornMark) },
    { name: "prong", shape: "free", color: "gold", pos: [0, 10, 10.4], mesh: free(prong) },
    { name: "prong-right", shape: "free", color: "gold", pos: [0, 10, 10.4], mesh: free(put(prong, [0, 0, 0], [0, 0, 0], [-1, 1, 1])) },
    { name: "gem", shape: "ball", color: "eye", size: [3.4, 3.4, 2.4], pos: [0, 7, 11.8] },
  ],
});
