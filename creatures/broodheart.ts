import { defineCreature } from "../src/body.ts";
import { BUG } from "../bodies/bug.ts";
import { WAYS, both, gem, limb, spike, talon } from "../parts/chitin.ts";
import { faces, free, hull } from "../src/forge.ts";
import type { Vec3 } from "../src/types.ts";

// A boss in a game seen from above, so its back tells the fight: shut, nothing helps; open, shoot the heart.
// It is drawn with few and large faces on purpose: in the game it is 1,500 triangles.

/** Half of its back: a shell of six ribs, from the hinge to the tip. The seam lies over the middle of the belly. */
const RIBS: { z: number; in: number; out: number; top: number; low: number }[] = [
  { z: 3, in: -2.2, out: 8, top: 2.4, low: -4 },
  { z: -5, in: -2.6, out: 16, top: 6, low: -10 },
  { z: -17, in: -2.7, out: 20.5, top: 8, low: -13 },
  { z: -29, in: -2.6, out: 18, top: 5.6, low: -12 },
  { z: -39, in: -2.2, out: 11, top: 0, low: -11 },
  { z: -46, in: -1.6, out: 2.4, top: -8, low: -12 },
];
/** Across one rib, from the seam to the edge: over the top, and back underneath. */
const across = ({ z, in: a, out: b, top, low }: (typeof RIBS)[number]): Vec3[] => {
  const w = b - a;
  return [
    [a, top, z],
    [a + w * 0.45, top + 0.6, z],
    [a + w * 0.84, top * 0.45 + low * 0.2, z],
    [b, low, z],
    [a + w * 0.74, top * 0.3 + low * 0.2 - 1.6, z],
    [a, top - 2.6, z],
  ];
};
const shell = () => {
  const n = 6,
    points = RIBS.flatMap(across),
    at = (r: number, k: number) => r * n + (k % n),
    around = RIBS.slice(1).flatMap((_, r) => Array.from({ length: n }, (_, k) => [at(r, k), at(r + 1, k), at(r + 1, k + 1), at(r, k + 1)]));
  return faces(points, [...around, [0, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 0].map((k) => at(RIBS.length - 1, k))]);
};
export default defineCreature(BUG, {
  name: "broodheart",
  title: "Broodheart",
  concept:
    "The mother of a swarm from another world. Her back is a violet shell in two halves. While it is shut nothing harms her; when she is out of breath it swings open, and there lies the one red heart that the whole brood lives from.",
  size: 1.7,
  palette: {
    shell: "#6a2fb0",
    flesh: "#3a1d57",
    bone: { color: "#eadfc4", finish: "matte" },
    heart: { color: "#ff3a24", finish: "glow" },
    edge: "#9a5be0",
    dark: { color: "#211830", finish: "matte" },
  },
  effects: [
    { play: "brood-spit", on: ["hatch"], bone: "belly", at: [0, 6, -40], toward: [0, 1, -0.9] },
    { play: "heart-bare", on: ["unfold"], bone: "belly", at: [0, 14, -18], toward: [0, 1, 0] },
    { play: "heart-embers", on: ["open"], bone: "belly", at: [0, 14, -18], toward: [0, 1, 0] },
    { play: "heart-hit", on: ["flinch"], bone: "belly", at: [0, 14, -18], toward: [0, 1, 0] },
    { play: "heart-burst", on: ["collapse"], bone: "belly", at: [0, 14, -18], toward: [0, 1, 0] },
    { play: "clang", on: ["bite@hit"], bone: "head", at: [0, -2, 18] },
    { play: "claw-torn", on: "break", size: 0.6 },
  ],
  parts: [
    // The middle: a collar with three horns that guards the neck.
    {
      name: "shield",
      bone: "body",
      shape: "free",
      color: "shell",
      mesh: free(
        hull(both([0, 15, 4], [0, 13, -9], [11, 11, 7], [13, 10, -8], [16, 1, 10], [17, 0, -8], [0, 7, 16], [9, 4, 15], [10, -7, 10], [10, -7, -10])), // prettier-ignore
      ),
    },
    { name: "horn", bone: "body", shape: "free", color: "bone", mesh: free(spike([10, 8, 8], [19, 15, 12], [20, 20, 25], 3.6)), mirror: true },
    { name: "crest", bone: "body", shape: "free", color: "bone", mesh: free(spike([0, 12, 4], [0, 21, 6], [0, 25, 15], 3.2)) },

    // The head: a flat wedge, four eyes, and two jaws like sickles.
    {
      name: "skull",
      bone: "head",
      shape: "free",
      color: "flesh",
      mesh: free(
        hull(both([0, 9, 1], [9, 8, -1], [12.5, 1, 2], [9.4, 5.6, 12], [7, 1, 18], [0, 6.6, 15], [8, -5, 3], [6, -4, 16])), // prettier-ignore
      ),
    },
    {
      name: "eye",
      bone: "head",
      shape: "free",
      color: "heart",
      mesh: free(gem(5, [5.6, 4, 6])),
      pos: [5.8, 6.8, 10.4],
      rot: [24, 0, -18],
      mirror: true,
    },
    {
      name: "eyelet",
      bone: "head",
      shape: "free",
      color: "heart",
      mesh: free(gem(4, [3.4, 3, 3.6])),
      pos: [10, 5.2, 4.8],
      rot: [10, 0, -30],
      mirror: true,
    },
    {
      name: "fang",
      bone: "fang.L",
      shape: "free",
      color: "bone",
      mesh: free(spike([1.5, 1, -2], [6, 0.5, 9], [-3.4, -1, 19], 3.6)),
    },

    // The belly: dark flesh. In the middle the heart, in a ring of bone.
    {
      name: "belly",
      bone: "belly",
      shape: "free",
      color: "flesh",
      mesh: free(
        hull(both(
          ...([[1, 9, 6, -6], [-8, 15, 9, -11], [-20, 18, 10, -14], [-31, 15, 8, -12], [-41, 7, 2, -9]] as const).flatMap(([z, w, t, l]): Vec3[] => [
            [w * 0.6, t, z], [w, (t + l) / 2, z], [w * 0.55, l, z],
          ]),
          [0, -4, -46],
        )), // prettier-ignore
      ),
    },
    { name: "heart", bone: "belly", shape: "free", color: "heart", mesh: free(gem(8, [22, 9, 28])), pos: [0, 11, -18] },
    { name: "heartend", bone: "belly", shape: "free", color: "heart", mesh: free(gem(6, [9, 6, 9])), pos: [0, 6.2, -35], rot: [-14, 0, 0] },
    {
      name: "rib",
      bone: "belly",
      shape: "free",
      color: "bone",
      mesh: free(spike([14, 4.5, 0], [12, 12, 0.6], [3.6, 15.6, 1], 2.1)),
      pos: [0, 0, -26],
      copies: { n: 3, step: [0, 0, 8.4] },
      mirror: true,
    },

    { name: "case", bone: "case.L", shape: "free", color: "shell", mesh: free(shell()) },
    // Three spines on the outer edge: shut, they are a comb round her back.
    { name: "spine1", bone: "case.L", shape: "free", color: "bone", mesh: free(spike([15, 0, -8], [20, 0, -9.5], [26, -3, -14], 2.5)) },
    { name: "spine2", bone: "case.L", shape: "free", color: "bone", mesh: free(spike([17.5, 0, -19], [23, -0.5, -21], [28, -4, -27], 2.5)) },
    { name: "spine3", bone: "case.L", shape: "free", color: "bone", mesh: free(spike([14, -2, -30], [18.5, -3, -33], [21, -6, -40], 2.3)) },
    {
      name: "stripe",
      bone: "case.L",
      shape: "free",
      color: "edge",
      mesh: free(hull([[2, 5.4, -4], [7, 5.8, -6], [9.6, 8, -17], [4.4, 8, -17], [3, 5, -32], [6.6, 5.4, -28], [3, 7.6, -5], [8.2, 9.9, -17], [4.8, 9.9, -17], [3.6, 7.6, -29]])), // prettier-ignore
    },

    ...WAYS.flatMap((way, i) => {
      const n = (i + 1) as 1 | 2 | 3 | 4,
        far = n === 4 ? { out: 21, up: 15, on: 23, down: -34 } : { out: 19, up: 14, on: 21, down: -33 };
      return [
        { name: `thigh${n}`, bone: `leg${n}.L`, shape: "free", color: "flesh", mesh: free(limb(way, far.out, far.up, [6.5, 5.4], [8, 7])) } as const,
        { name: `shin${n}`, bone: `shin${n}.L`, shape: "free", color: "shell", mesh: free(limb(way, far.on * 0.72, far.down * 0.72, [8, 4.4], [9.5, 4.6])) } as const, // prettier-ignore
        {
          name: `claw${n}`,
          bone: `foot${n}.L`,
          shape: "free",
          color: "bone",
          mesh: free(talon(way)),
        } as const,
      ];
    }),
  ],
});
