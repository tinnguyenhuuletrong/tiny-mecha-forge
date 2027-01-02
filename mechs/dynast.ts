import { defineMech, free, hull, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** A six-sided horn along a path. Each step is [x, y, z, half width, half depth]. */
function horn(path: [number, number, number, number, number][]) {
  return skin(
    path.map(([x, y, z, w, d], i): Vec3[] => {
      const before = path[Math.max(0, i - 1)]!,
        after = path[Math.min(path.length - 1, i + 1)]!;
      const t = unit(sub([after[0], after[1], after[2]], [before[0], before[1], before[2]]));
      const side = unit(cross(t, Math.abs(t[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]));
      const wide = cross(side, t);
      return range(6, (k): Vec3 => {
        const a = (k / 6) * Math.PI * 2,
          u = Math.cos(a) * w,
          v = Math.sin(a) * d;
        return [x + wide[0] * u + side[0] * v, y + wide[1] * u + side[1] * v, z + wide[2] * u + side[2] * v];
      });
    }),
  );
}

/** A curved shell plate: each step is [z, half width, top y, edge y, x of its middle]. It is 2.6u thick. */
function carapace(steps: [number, number, number, number, number][]) {
  return skin(
    steps.map(([z, w, top, edge, x]): Vec3[] => {
      const arc = range(9, (i): Vec3 => {
        const a = (i / 8) * Math.PI;
        return [x - Math.cos(a) * w, edge + Math.sin(a) ** 0.8 * (top - edge), z];
      });
      return [...arc, ...arc.toReversed().map(([px, py]): Vec3 => [x + (px - x) * 0.74, py - 2.6, z])];
    }),
  );
}

/** The gold lip along one lower edge of a carapace. */
const lip = (steps: [number, number, number, number, number][], s: 1 | -1): Vec3[] =>
  steps.map(([z, w, , edge, x]) => [x + s * (w - 0.6), edge - 1, z]);

const PAULDRON: [number, number, number, number, number][] = [
  [12, 4, 3, -3, 8],
  [8, 9, 9, -6, 8],
  [0, 11, 12, -7, 9],
  [-9, 9, 12, -5, 10],
  [-17, 4, 15, 4, 12],
  [-21, 0.8, 18, 13, 13],
];

// One wing case: it hangs from the back, high and wide at the root, pointed at the tail.
const caseRows: [number, number, number, number][] = [
  // y, inner x, outer x, z
  [20, 4, 9, -5],
  [18, 0, 15, -7],
  [6, 0, 19, -12],
  [-10, 3, 18, -17],
  [-24, 8, 15, -20],
  [-33, 12, 13, -22],
];
const wingcase = skin(
  caseRows.map(([y, a, b, z]): Vec3[] => {
    const arc = range(7, (i): Vec3 => [a + ((b - a) * i) / 6, y, z - Math.sin((i / 6) * Math.PI) * 4.5]);
    return [...arc, ...arc.toReversed().map(([x, py, pz]): Vec3 => [x, py, pz + 2.4])];
  }),
);
const caseRim: Vec3[] = caseRows.map(([y, , b, z]) => [b, y, z + 1]);

// The helmet is a dome like a beetle's back: round rings, a little longer than wide.
const dome = skin(
  (
    [
      // y, half width, half depth, middle z
      [11, 17, 14.5, -3],
      [17, 17.6, 15.6, -2.5],
      [23, 16, 14.6, -2.5],
      [27.5, 12.6, 12, -3],
      [30.2, 7.6, 7.6, -3.5],
      [31, 2, 2, -4],
    ] as const
  ).map(([y, w, d, z]): Vec3[] =>
    range(16, (i): Vec3 => {
      const a = (i / 16) * Math.PI * 2;
      return [Math.cos(a) * w, y, z + Math.sin(a) * d];
    }),
  ),
);

export default defineMech({
  name: "dynast",
  title: "Dynast",
  concept:
    "A rhinoceros beetle made into a duelling guard: lacquered domed shells split down the middle, gold lips on every edge, and one forked horn repeated from brow to shield.",
  palette: {
    shell: { color: "#0b6a4a", finish: "gloss" },
    night: { color: "#2b1c44", finish: "gloss" },
    gold: { color: "#c4902b", finish: "metal" },
    ink: { color: "#15131c", finish: "matte" },
    amber: { color: "#c9601c", finish: "gloss" },
    eye: { color: "#ffb21f", finish: "glow" },
  },
  omitFrame: ["neck"],
  slots: { "hand.R": "longtongue", "arm.L": "wingcase" },
  mounts: { "arm.L": { pos: [-3, -2, 9], rot: [0, -28, 0] } },
  loose: { shoulder: 0.3 },
  skill: { move: "open", title: "Golden horn" },
  effects: [{ play: "golden-horn", on: ["open@hit"], bone: "root", at: [0, 1, 80], toward: [0, 1, 0] }],
  parts: [
    // ---- head ----
    { name: "helmet", bone: "head", shape: "free", color: "shell", mesh: free(dome) },
    {
      name: "seam",
      bone: "head",
      shape: "tube",
      color: "gold",
      r: 1,
      path: [
        [0, 27, 9.6],
        [0, 31.4, -1],
        [0, 30.6, -7],
        [0, 25, -15],
        [0, 17, -17.6],
      ],
    },
    {
      name: "underhead",
      bone: "head",
      shape: "loft",
      color: "night",
      corner: 0.45,
      rings: [
        { y: -1, w: 16, d: 17, z: 1 },
        { y: 5, w: 27, d: 24, z: 0 },
        { y: 13, w: 31, d: 26, z: -2 },
      ],
    },
    { name: "recess", bone: "head", shape: "box", color: "ink", size: [26, 8.4, 6], chamfer: 2, pos: [0, 11, 11] },
    {
      name: "eye",
      bone: "head",
      shape: "free",
      color: "eye",
      pos: [7.4, 10.8, 14],
      rot: [0, 12, 8],
      mirror: true,
      mesh: free(
        hull([
          [-4.6, -1.8, 0],
          [-2, 1.4, 0],
          [4.8, 2.8, 0],
          [3.4, -2, 0],
          [0.6, 0, 2],
        ]),
      ),
    },
    {
      name: "brow",
      bone: "head",
      shape: "free",
      color: "shell",
      mirror: true,
      mesh: free(
        hull([
          [0, 14, 17.5],
          [0, 19, 15],
          [0, 17, 10],
          [15.5, 17.5, 12],
          [16, 21, 10],
          [14, 19, 5],
        ]),
      ),
    },
    {
      name: "cheek",
      bone: "head",
      shape: "free",
      color: "shell",
      mirror: true,
      mesh: free(
        hull([
          [12, 9, 14],
          [17, 14, 8],
          [16.5, 4, 8],
          [9, 2, 14],
          [13, 8, 3],
          [8, 1, 8],
        ]),
      ),
    },
    {
      name: "snout",
      weld: "underhead",
      bone: "head",
      shape: "free",
      color: "night",
      mesh: free(
        hull([
          [-4, 7, 13],
          [4, 7, 13],
          [0, 10, 16.5],
          [-3, 1, 12],
          [3, 1, 12],
          [0, 3, 17],
        ]),
      ),
    },
    {
      name: "mandible",
      bone: "head",
      shape: "free",
      color: "gold",
      mirror: true,
      mesh: free(
        horn([
          [9, 4, 9, 2.4, 2.4],
          [8, 0.5, 14.5, 2.2, 2],
          [6, 0, 18, 1.6, 1.5],
          [2, 3, 18.8, 0.4, 0.4],
        ]),
      ),
    },
    {
      name: "horn",
      bone: "head",
      shape: "free",
      color: "night",
      mesh: free(
        horn([
          [0, 19, 9, 4.6, 5],
          [0, 27, 17, 3.8, 4.4],
          [0, 34, 21, 3, 3.6],
          [0, 39.4, 20, 2.4, 3],
        ]),
      ),
    },
    {
      name: "horn-fork",
      bone: "head",
      shape: "free",
      color: "gold",
      mirror: true,
      mesh: free(
        horn([
          [0.6, 38, 20, 2.4, 2.4],
          [4, 43.5, 19, 1.8, 2],
          [8, 48, 15, 0.4, 0.5],
        ]),
      ),
    },
    {
      name: "horn-tooth",
      bone: "head",
      shape: "free",
      color: "gold",
      mesh: free(
        horn([
          [0, 29, 19, 1.8, 2.4],
          [0, 31, 24, 1.2, 1.4],
          [0, 35, 26, 0.3, 0.3],
        ]),
      ),
    },
    { name: "horn-collar", bone: "head", shape: "box", color: "gold", size: [11, 4, 9], chamfer: 1.2, pos: [0, 23, 11.5], rot: [42, 0, 0] },
    {
      name: "antenna",
      bone: "head",
      shape: "tube",
      color: "ink",
      r: 1,
      path: [
        [11, 19, 9],
        [19, 26, 9],
        [24, 30, 6],
      ],
      mirror: true,
    },
    {
      name: "antenna-fan",
      bone: "head",
      shape: "plate",
      color: "amber",
      outline: [
        [0, -1],
        [3, 7],
        [6, 5.6],
        [1.4, -1.6],
      ],
      depth: 2,
      pos: [23.5, 30, 6],
      copies: { n: 3, turn: [0, 0, -32], step: [0.6, -0.6, -0.4] },
      mirror: true,
    },

    // ---- chest ----
    {
      name: "thorax",
      bone: "chest",
      shape: "loft",
      color: "night",
      corner: 0.45,
      rings: [
        { y: 0, w: 15, d: 13 },
        { y: 7, w: 25, d: 19, z: 1.5 },
        { y: 13, w: 30, d: 21, z: 1 },
        { y: 18, w: 22, d: 16, z: -1 },
      ],
    },
    {
      name: "breast-shell",
      bone: "chest",
      shape: "free",
      color: "shell",
      mirror: true,
      mesh: free(
        hull([
          [0.5, 9, 14.6],
          [1, 17, 11],
          [14, 18, 8],
          [16, 12, 9],
          [6, 7, 13.5],
          [1, 17, 6],
          [13, 17, 4],
          [8, 9, 8],
        ]),
      ),
    },
    {
      name: "chest-lip",
      bone: "chest",
      shape: "tube",
      color: "gold",
      r: 1,
      straight: true,
      path: [
        [0.5, 8.4, 14.6],
        [6, 6.6, 13.6],
        [15.6, 11.6, 9.4],
      ],
      mirror: true,
    },
    {
      name: "heart",
      bone: "chest",
      shape: "free",
      color: "eye",
      pos: [0, 6, 13],
      mesh: free(
        hull([
          [0, 3.4, 0],
          [-2.6, 0, 0],
          [2.6, 0, 0],
          [0, -3.4, 0],
          [0, 0, 2.4],
          [0, 0, -2],
        ]),
      ),
    },

    // ---- waist ----
    { name: "beltplate", bone: "hips", shape: "box", color: "gold", size: [13.8, 4, 14], chamfer: 1, pos: [0, 2, 0] },
    { name: "codpiece", bone: "hips", shape: "box", color: "night", size: [8, 8, 13], taper: [1.3, 1], pos: [0, -2, 0.5] },
    {
      name: "tasset",
      bone: "skirtF.L",
      shape: "plate",
      color: "shell",
      outline: [
        [-5, 2],
        [5.5, 2],
        [6, -7],
        [1, -14],
        [-5, -8],
      ],
      depth: 2.6,
      pos: [0.5, 0, 1.8],
      rot: [-8, 10, 0],
      inset: { color: "night", margin: 1.8 },
    },
    {
      name: "tasset-side",
      bone: "skirtS.L",
      shape: "plate",
      color: "shell",
      outline: [
        [-6, 2],
        [6, 2],
        [6.4, -5],
        [1, -14],
        [-6, -7],
      ],
      depth: 2.6,
      pos: [1.2, 0, 0],
      rot: [0, 90, 4],
      inset: { color: "night", margin: 2 },
    },
    {
      name: "tail",
      bone: "skirtB",
      shape: "plate",
      color: "night",
      outline: [
        [-9, 2],
        [9, 2],
        [8, -8],
        [0, -17],
        [-8, -8],
      ],
      depth: 2.4,
      pos: [0, 0, -1.6],
      rot: [30, 0, 0],
      inset: { color: "amber", margin: 2.2, face: "back" },
    },

    // ---- shoulders ----
    { name: "pauldron", bone: "shoulder.L", shape: "free", color: "shell", mesh: free(carapace(PAULDRON)) },
    { name: "pauldron-core", bone: "shoulder.L", shape: "ball", color: "night", size: [18, 15, 20], pos: [7, 0, 0] },
    { name: "pauldron-lip", bone: "shoulder.L", shape: "tube", color: "gold", r: 1.2, path: lip(PAULDRON, 1) },
    {
      name: "pauldron-ridge",
      bone: "shoulder.L",
      shape: "tube",
      color: "gold",
      r: 0.9,
      path: PAULDRON.map(([z, , top, , x]): Vec3 => [x, top - 0.8, z]),
    },
    {
      name: "pauldron-thorn",
      bone: "shoulder.L",
      shape: "free",
      color: "gold",
      mesh: free(
        horn([
          [13, 8, 2, 2.4, 2.4],
          [20, 11, 1, 1.4, 1.4],
          [23, 17, 0, 0.3, 0.3],
        ]),
      ),
    },

    // ---- arms ----
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "shell",
      corner: 0.4,
      rings: [
        { y: -11, w: 10.5, d: 11, x: 0.9, z: -0.8 },
        { y: -5, w: 12, d: 12.5, x: 0.9, z: -0.8 },
        { y: 0, w: 8, d: 9 },
      ],
    },
    { name: "cuff", bone: "foreArm.L", shape: "box", color: "gold", size: [12, 2.6, 13], chamfer: 0.8, pos: [0.9, -10, -0.8] },

    // ---- back and wings ----
    { name: "pack", bone: "back", shape: "box", color: "night", size: [17, 15, 10], taper: [0.8, 0.8], pos: [0, 0, -2] },
    {
      name: "thruster",
      bone: "back",
      shape: "lathe",
      color: "gold",
      profile: [
        [0, 2],
        [2.6, 2],
        [3, 0],
        [4.4, -6],
        [3.4, -6],
        [0, -2],
      ],
      pos: [4.6, -7, -4],
      rot: [20, 0, 0],
      mirror: true,
    },
    { name: "winghub", bone: "wing.L", shape: "cyl", color: "gold", r: 4, h: 9, axis: "z", pos: [3, -1, -3] },
    {
      name: "wingstrut",
      bone: "wing.L",
      shape: "tube",
      color: "ink",
      r: 2,
      straight: true,
      path: [
        [3, -1, -5],
        [7, -2, -12],
        [11, -4, -18],
        [13, -6, -23],
      ],
    },
    { name: "elytron", bone: "wing.L", shape: "free", color: "shell", pos: [2, 1, -7], rot: [0, 0, 24], mesh: free(put(wingcase, [-2, 0, 0])) },
    { name: "elytron-lip", bone: "wing.L", shape: "tube", color: "gold", r: 1.2, pos: [0, 1, -7], rot: [0, 0, 24], path: caseRim },
    {
      name: "flightwing",
      bone: "wing.L",
      shape: "plate",
      color: "amber",
      outline: [
        [0, 2],
        [10, 2],
        [22, -20],
        [20, -34],
        [8, -24],
      ],
      depth: 1.4,
      pos: [1, -4, -16.5],
      rot: [8, 0, 6],
    },

    // ---- legs ----
    {
      name: "thighplate",
      bone: "upperLeg.L",
      shape: "loft",
      color: "night",
      corner: 0.45,
      rings: [
        { y: -12, w: 10, d: 11 },
        { y: -7, w: 12.5, d: 13.5 },
        { y: -1, w: 10, d: 11 },
      ],
    },
    {
      name: "greave",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "shell",
      corner: 0.4,
      rings: [
        { y: -13, w: 15, d: 16 },
        { y: -5, w: 13, d: 14 },
        { y: 2, w: 9, d: 9, z: 1 },
      ],
    },
    {
      name: "kneeguard",
      bone: "lowerLeg.L",
      shape: "free",
      color: "gold",
      mesh: free(
        hull([
          [-4.5, 0, 6],
          [4.5, 0, 6],
          [0, 7, 8],
          [0, -6, 9],
          [0, 0, 10],
          [0, 0, 3],
        ]),
      ),
    },
    {
      name: "shinspur",
      bone: "lowerLeg.L",
      shape: "free",
      color: "night",
      mesh: free(
        horn([
          [5, -6, -3, 2.2, 2.6],
          [9, -6, -7, 1.4, 1.6],
          [11, -2, -10, 0.3, 0.3],
        ]),
      ),
    },
    { name: "boot", bone: "foot.L", shape: "box", color: "night", size: [14, 7.2, 16], taper: [0.75, 0.75], chamfer: 2, pos: [0.5, -4.1, 0] },
    {
      name: "claw",
      bone: "foot.L",
      shape: "free",
      color: "shell",
      mesh: free(
        hull([
          [1.5, -8, 4],
          [8, -8, 4],
          [2, -2, 4],
          [7, -3, 4],
          [8.5, -8, 16],
          [5, -8, 17],
          [6.5, -5, 14],
        ]),
      ),
    },
    {
      name: "claw-inner",
      bone: "foot.L",
      shape: "free",
      color: "shell",
      mesh: free(
        hull([
          [-6.5, -8, 4],
          [0, -8, 4],
          [-5.5, -3, 4],
          [-0.5, -2, 4],
          [-5, -8, 16],
          [-1.5, -8, 17],
          [-3, -5, 14],
        ]),
      ),
    },
    { name: "toetip", bone: "foot.L", shape: "box", color: "gold", size: [3, 2.6, 4], chamfer: 0.8, pos: [6.7, -6.4, 16.5] },
    { name: "toetip-inner", bone: "foot.L", shape: "box", color: "gold", size: [3, 2.6, 4], chamfer: 0.8, pos: [-3.2, -6.4, 16.5] },
    {
      name: "heelspur",
      bone: "foot.L",
      shape: "free",
      color: "gold",
      mesh: free(
        horn([
          [0, -5, -6, 2.4, 2.4],
          [0, -6.5, -10, 1.6, 1.4],
          [0, -7.5, -13, 0.4, 0.4],
        ]),
      ),
    },
  ],
});
