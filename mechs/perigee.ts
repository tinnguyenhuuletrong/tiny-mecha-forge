import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape } from "three";
import { aim, arc, cut, defineMech, free, group, inlay, put, range, skin, symmetric } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// Level rings, low to high: y, half width, half depth, middle z, middle x. A smooth line runs through them.
type Row = readonly [y: number, w: number, d: number, z?: number, x?: number];
const body = (rows: readonly Row[], pow = 0.86, n = 28, steps = 4) => {
  const at = (i: number, k: number) => rows[Math.max(0, Math.min(i, rows.length - 1))]![k] ?? 0;
  return skin(
    range((rows.length - 1) * steps + 1, (s) => {
      const i = Math.min(Math.floor(s / steps), rows.length - 2),
        t = s / steps - i;
      const v = (k: number) => {
        const [a, b, c, d] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
        return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      };
      const [y, w, d, z, x] = [v(0), Math.max(v(1), 0.4), Math.max(v(2), 0.4), v(3), v(4)];
      return range(n, (k): Vec3 => {
        const a = (k / n) * Math.PI * 2,
          c = Math.cos(a),
          q = Math.sin(a);
        return [x + Math.sign(c) * Math.abs(c) ** pow * w, y, z + Math.sign(q) * Math.abs(q) ** pow * d];
      });
    }),
  );
};

// ---- The ear: a long leaf, cupped to the front. Root at the origin, tip at y = 39.
const EAR = 39;
const leaf = (t: number) => 0.5 + 6 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t) ** 0.95) ** 0.8;
const ear = (grow: number, from: number, to: number, lift: number, thick: number) =>
  skin(
    range(15, (_, t) => {
      const u = from + (to - from) * t,
        w = leaf(u) * grow,
        cup = 3.4 * grow * grow * (leaf(u) / 6.5),
        deep = 0.4 + (0.5 + thick) * (leaf(u) / 6.5) * (1 - 0.55 * u);
      const front = (k: number): Vec3 => [k * w, u * EAR, cup * k * k + lift];
      const back = (k: number): Vec3 => [k * w, u * EAR, cup * k * k + lift - 0.4 - deep * (1 - k * k)];
      return [...[-1, -0.6, -0.2, 0.2, 0.6, 1].map(front), ...[1, 0.6, 0.2, -0.2, -0.6, -1].map(back)];
    }),
  );
const EAR_POS: Vec3 = [8.6, 18, -6];
const LEAN = -5;
const EAR_TURN: Vec3 = [LEAN, 8, -4];
const shell = put(ear(1, 0, 1, 0, 4), EAR_POS, EAR_TURN);
const bandage = put(new BoxGeometry(30, 3.4, 30), [10, 46, -8], [0, 0, 8]);
const lining = put(ear(0.6, 0.06, 0.88, 0.7, 0.4), EAR_POS, EAR_TURN);

// ---- The skull: long, and running up to a point between the ears, because that point is the bow.
const skull = body([
  [-1.5, 10, 9, -2],
  [3, 14.6, 13, -1],
  [10, 17, 15.4, 0],
  [17, 16, 14, -1.6],
  [24, 12, 10.4, -4.6],
  [30, 7.4, 6.6, -7.6],
  [35, 2.8, 2.8, -9.6],
  [37.4, 0.5, 0.5, -10.4],
]);
const extrude = (points: readonly (readonly [number, number])[], depth: number) => {
  const q = new Shape();
  points.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y)));
  return new ExtrudeGeometry(q, { depth, bevelEnabled: false });
};
// The brow dips in the middle: that is the whole difference between a rabbit and a hare.
const window = put(
  extrude(
    [
      [-9, 0],
      [9, 0],
      [14.6, 6],
      [15.4, 15.4],
      [5, 13],
      [0, 10],
      [-5, 13],
      [-15.4, 15.4],
      [-14.6, 6],
    ],
    30,
  ),
  [0, 0, 3],
);
const open = cut(skull, window);
const blaze = put(
  extrude(
    [
      [0, 9],
      [4.6, 15],
      [3, 26],
      [2.4, 60],
      [-2.4, 60],
      [-3, 26],
      [-4.6, 15],
    ],
    60,
  ),
  [0, 0, -30],
);

const pauldron = body([
  [10.6, 0.5, 0.5, 0, 4],
  [9.6, 5, 5.2, 0, 4.4],
  [5, 8.4, 8.6, 0, 6],
  [-1, 8.8, 9.2, 0, 7.4],
  [-7, 6.8, 7.6, 0, 9.4],
  [-12, 3.6, 4.4, 0, 12.4],
  [-16.4, 0.5, 0.6, 0, 15.6],
]);
const sleeve = body(
  [
    [-13.6, 4.4, 4.8],
    [-12, 5.8, 6.4],
    [-7, 6, 6.8],
    [-1, 5.4, 6],
    [4, 3.4, 4],
  ],
  0.75,
);
const LEAF: [number, number][] = [
  [0, -13],
  [3.4, -8],
  [4.6, -1],
  [3, 5],
  [0, 7.4],
  [-3, 5],
  [-4.6, -1],
  [-3.4, -8],
];

// ---- Half a moon lying on its back, horns up. Drawn round the moon's own middle, angles from straight up.
const R = 34,
  HORN = 47,
  THICK = 17;
const at = (deg: number) => [R * Math.sin((deg * Math.PI) / 180), R * Math.cos((deg * Math.PI) / 180)] as const;
const [hx, hy] = at(HORN);
const c = (R * R - (R - THICK) ** 2) / (2 * (hy + R - THICK)),
  r = c + R - THICK;
const hornIn = (Math.atan2(hx, hy - c) * 180) / Math.PI;
// A lens in section: thick in the middle, sharp at both edges, because it is a wing.
const halfmoon = skin(
  range(22, (_, t): Vec3[] => {
    const [out] = arc(R, 180 + (HORN - 180) * t, 0, 2),
      [inn] = arc(r, 180 + (hornIn - 180) * t, 0, 2, [0, c]),
      thick = 0.5 + 2.6 * (1 - t) ** 0.7;
    const p = (k: number, z: number): Vec3 => [out![0] + (inn![0] - out![0]) * k, out![1] + (inn![1] - out![1]) * k, z * thick];
    return [p(0, 0.2), p(0.25, 0.85), p(0.6, 0.85), p(1, 0.2), p(1, -0.2), p(0.6, -0.85), p(0.25, -0.85), p(0, -0.2)];
  }),
);
const crater = (x: number, y: number, q: number) => {
  const drum = (k: number) => put(new CylinderGeometry(k, k, 20, 24), [x, y, 0], [90, 0, 0]);
  return inlay(halfmoon, cut(drum(q), drum(q - 1.1)), 0.5);
};
const MOON: Vec3 = [-7, 18, -12]; // the moon's middle, from the wing joint

const leafPlate = (w: number, h: number): [number, number][] => [
  [-w * 0.75, 2],
  [w * 0.75, 2],
  [w, -h * 0.3],
  [w * 0.8, -h * 0.65],
  [0, -h],
  [-w * 0.8, -h * 0.65],
  [-w, -h * 0.3],
];

const JETS = ["boost", "to-ship", "ship", "ship-boost", "ship-roll", "ship-fire"];
const HORN_TIP: Vec3 = [17.9, 41, -12]; // of the moon, from the wing joint

export default defineMech({
  name: "perigee",
  title: "Perigee",
  concept:
    "The hare in the moon, sent down as a courier: it leaps, and the leap is the change. Its ears are the two halves of the ship's nose, the moon behind it splits into two wings, and its pestle is the bulb under the bow. Every plate is a long ear: a leaf with a point.",
  palette: {
    fur: { color: "#dcd8d2", finish: "gloss" },
    night: { color: "#262a5c", finish: "gloss" },
    blush: "#ec5a4c",
    moon: { color: "#d9a53a", finish: "gloss" },
    ore: "#a8702a",
    pit: { color: "#15172b", finish: "matte" },
    steel: { color: "#8b93a8", finish: "metal" },
    amber: { color: "#ffc93c", finish: "glow" },
    glass: { color: "#58d3e6", finish: "gloss" },
  },
  omitFrame: ["neck", "wingmount", "backplate"],
  slots: { "hand.R": "moon-pestle", "ship-gun": "moon-pestle" },
  mounts: { crest: false, back: false, "ship-gun": { pos: [0, 0, 1] } },
  modes: {
    ship: {
      nose: "head",
      bones: {
        head: { pos: [0, 0, -4], rot: [-LEAN, 0, 0], when: 0.05, via: { pos: [0, 0, -8] } },
        "shoulder.L": { pos: [-4, -7, 1], when: 0 },
        "upperArm.L": { pos: [-4, -6, 0], rot: [0, 0, 0], when: 0 },
        "skirtS.L": { pos: [-3, 3, 0], when: 0 },
        "hand.L": { pos: [0, 10, 0] },
        back: { pos: [0, 0, 10], when: 0.23 },
        "wing.L": { pos: [9, -5, -17], rot: aim([0.62, -0.78, 0], [0, 0, -1]), when: 0.24, via: { pos: [2, 0, -20] } },
        "upperLeg.L": { pos: [-2, 2, 0], when: 0.09 },
        "foot.L": { rot: [84, 0, 0], when: 0.46 },
      },
    },
  },
  loose: { wing: 0.6 },
  // All he throws falls as it does on the moon: a sixth of our weight. "at" is in the space of the bone.
  effects: [
    { play: "stardust", on: "always", bone: "wing.L", at: HORN_TIP, mirror: true },
    { play: "full-moon", on: ["guard", "chop", "victory"], bone: "back", at: [0, 22, -16], toward: [0, 0, -1] },
    { play: "paw-dust", on: ["run", "dodge-left", "dodge-right"], bone: "foot.L", at: [0, -6, -8], toward: [0, 0.6, -1], mirror: true },
    { play: "moondust", on: "land" },
    { play: "moondust", on: "break", size: 0.6 },
    // The leap, and the leap that is the change.
    { play: "moon-pool", on: ["jump"], at: [0, 1, 0], toward: [0, 1, 0], size: 0.8 },
    { play: "moon-pool", on: ["to-ship", "from-ship"], at: [0, 1, 0], toward: [0, 1, 0], size: 1.2 },
    { play: "winding", on: ["to-ship"], at: [0, 2, 0], toward: [0, 1, 0] },
    { play: "winding", on: ["from-ship"], at: [0, 130, 0], toward: [0, -1, 0] },
    // The jets.
    { play: "moonfire", on: JETS, bone: "lowerLeg.L", at: [0, -14, -10], toward: [0, -1, 0], mirror: true },
    { play: "moonfire", on: JETS, bone: "skirtB", at: [0, -14.4, -8.8], toward: [0, -1, 0], size: 1.5 },
    // The ship.
    { play: "moon-wake", on: ["ship-boost"], bone: "skirtB", at: [0, -20, -8.8], toward: [0, -1, 0] },
    { play: "horn-line", on: ["ship-roll"], bone: "wing.L", at: HORN_TIP, mirror: true },
  ],
  parts: [
    // ---- head
    { name: "skull", bone: "head", shape: "free", color: "fur", mesh: free(open) },
    { name: "blaze", bone: "head", shape: "free", color: "night", mesh: free(inlay(open, blaze)) },
    { name: "facewell", bone: "head", shape: "ball", color: "pit", size: [30, 20, 14], pos: [0, 8.6, 4.4] },
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "amber",
      outline: [
        [-4, -2.2],
        [2, -2.6],
        [5, 0],
        [5.4, 4],
        [2, 3],
        [-3.4, 0.4],
      ],
      depth: 2,
      bevel: 0.4,
      pos: [6.4, 8.4, 11],
      rot: [0, 14, 0],
      mirror: true,
    },
    { name: "ear", bone: "head", shape: "free", color: "fur", mesh: free(shell), mirror: true },
    { name: "earlining", bone: "head", shape: "free", color: "blush", mesh: free(lining), mirror: true },
    {
      name: "muzzle",
      bone: "head",
      shape: "loft",
      color: "fur",
      corner: 0.42,
      rings: [
        { y: -2.6, w: 11, d: 10, z: 9 },
        { y: 1, w: 17, d: 14, z: 10 },
        { y: 4.6, w: 14, d: 13, z: 10.6 },
        { y: 7.4, w: 6, d: 8, z: 11.6 },
      ],
    },
    { name: "nose", bone: "head", shape: "box", color: "blush", size: [5, 2.8, 3], taper: [1.3, 1], chamfer: 0.6, pos: [0, 6.4, 16.4] },
    { name: "lip", bone: "head", shape: "box", color: "pit", size: [0.9, 5, 2], chamfer: 0.2, pos: [0, 2.6, 16.8] },
    {
      name: "whisker",
      bone: "head",
      shape: "tube",
      color: "steel",
      r: [0.9, 0.7, 0.3],
      path: [
        [7, 3.4, 13],
        [15, 3.4, 13.6],
        [23, 5.4, 9],
      ],
      copies: { n: 2, step: [0, -2.6, -0.6], scale: 0.86 },
      mirror: true,
    },
    // One gold band on one ear, for the jump it is proud of.
    { name: "earband", bone: "head", shape: "free", color: "moon", mesh: free(group(inlay(shell, bandage), inlay(lining, bandage, 0.9))) },
    // ---- chest
    {
      name: "breast",
      bone: "chest",
      shape: "loft",
      color: "fur",
      corner: 0.4,
      rings: [
        { y: 0, w: 22.4, d: 17 },
        { y: 7, w: 27, d: 19.4, z: 0.6 },
        { y: 14, w: 29, d: 20 },
        { y: 18, w: 23, d: 15 },
      ],
    },
    { name: "collar", bone: "chest", shape: "cyl", color: "night", r: 9.5, r2: 8.5, h: 5, sides: 16, pos: [0, 17.4, -0.5] },
    {
      name: "bib",
      bone: "chest",
      shape: "plate",
      color: "night",
      outline: [
        [-10, 7],
        [10, 7],
        [9, -1],
        [0, -9],
        [-9, -1],
      ],
      depth: 4,
      pos: [0, 10, 9.4],
      weld: "breast",
    },
    // The emblem: a hare's mask, two ears and a chin, cut out of one gold plate.
    {
      name: "emblem",
      bone: "chest",
      shape: "plate",
      color: "moon",
      outline: symmetric([
        [0, 0.4],
        [1, 1.4],
        [1.4, 4],
        [3.4, 6.4],
        [5, 3.4],
        [4.2, 0],
        [5, -1.6],
        [3, -4.4],
        [0, -7],
      ]),
      depth: 1.8,
      bevel: 0.4,
      pos: [0, 10.4, 11.8],
    },
    { name: "belt", bone: "hips", shape: "box", color: "night", size: [18, 5, 13.5], pos: [0, 2, 0] },
    { name: "fork", bone: "hips", shape: "box", color: "fur", size: [7, 9, 13], taper: [1.5, 1], pos: [0, -1.5, 0.8] },
    // ---- skirts: ears hanging down
    {
      name: "frontleaf",
      bone: "skirtF.L",
      shape: "plate",
      color: "night",
      outline: leafPlate(5.6, 15),
      depth: 2.6,
      pos: [0.4, 0, 1.4],
      rot: [-6, 6, 0],
      inset: { color: "fur", margin: 1.8 },
    },
    {
      name: "sideleaf",
      bone: "skirtS.L",
      shape: "plate",
      color: "fur",
      outline: leafPlate(6.4, 15),
      depth: 2.6,
      pos: [1.6, 1.2, 0],
      rot: [0, 90, 8],
    },
    { name: "rearleaf", bone: "skirtB", shape: "plate", color: "night", outline: leafPlate(9.5, 14), depth: 2.6, pos: [0, 0, -1], rot: [3, 0, 0] },
    // The scut: a round tail, and the main jet under it.
    { name: "scut", bone: "skirtB", shape: "ball", color: "fur", size: [13, 13, 12], pos: [0, -4, -7.6] },
    {
      name: "scutjet",
      bone: "skirtB",
      shape: "lathe",
      color: "steel",
      sides: 20,
      pos: [0, -9, -8.8],
      profile: [
        [5, -5],
        [5.4, -3.6],
        [4, 0],
        [4, 2],
      ],
    },
    { name: "scutglow", bone: "skirtB", shape: "cyl", color: "amber", r: 4, h: 1, sides: 20, pos: [0, -13.8, -8.8] },
    // ---- arms
    {
      name: "pauldron",
      bone: "shoulder.L",
      shape: "free",
      color: "fur",
      mesh: free(pauldron),
    },
    {
      name: "pauldronleaf",
      bone: "shoulder.L",
      shape: "free",
      color: "night",
      mesh: free(inlay(pauldron, put(extrude(LEAF, 30), [8, 0, 0], [0, 90, 16]))),
    },
    { name: "sleeve", bone: "foreArm.L", shape: "free", color: "fur", mesh: free(sleeve) },
    {
      name: "wristband",
      bone: "foreArm.L",
      shape: "free",
      color: "night",
      mesh: free(inlay(sleeve, put(new BoxGeometry(30, 3.4, 30), [0, -9.4, 0]))),
    },
    {
      name: "armleaf",
      bone: "foreArm.L",
      shape: "plate",
      color: "fur",
      outline: [
        [-4, -12.6],
        [4, -12.6],
        [5, -6],
        [3, 0],
        [0, 4.6],
        [-3, 0],
        [-5, -6],
      ],
      depth: 2.4,
      pos: [6.2, 0, 0],
      rot: [0, 90, 0],
      inset: { color: "blush", margin: 2 },
    },
    // ---- legs
    {
      name: "haunch",
      bone: "upperLeg.L",
      shape: "loft",
      color: "fur",
      corner: 0.42,
      rings: [
        { y: -13, w: 11, d: 12 },
        { y: -7, w: 14, d: 16 },
        { y: -1, w: 11, d: 12 },
      ],
    },
    {
      name: "shin",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "night",
      corner: 0.42,
      rings: [
        { y: -13.6, w: 12, d: 12 },
        { y: -6, w: 14, d: 16, z: -1 },
        { y: 1, w: 11, d: 11, z: 0.6 },
        { y: 5, w: 6, d: 5, z: 3.6 },
      ],
    },
    {
      name: "shinleaf",
      bone: "lowerLeg.L",
      shape: "plate",
      color: "fur",
      outline: [
        [-4.4, -12],
        [4.4, -12],
        [6, -5],
        [4, 3],
        [0, 9.6],
        [-4, 3],
        [-6, -5],
      ],
      depth: 3,
      pos: [0, -0.6, 7.6],
      rot: [-6, 0, 0],
      weld: "shin",
    },
    {
      name: "calfjet",
      bone: "lowerLeg.L",
      shape: "lathe",
      color: "steel",
      sides: 18,
      pos: [0, -9.6, -10],
      profile: [
        [3.8, -4],
        [4, -2.6],
        [3, 0],
        [3, 7],
        [1, 9],
      ],
    },
    { name: "calfglow", bone: "lowerLeg.L", shape: "cyl", color: "amber", r: 3, h: 1, sides: 18, pos: [0, -13.4, -10] },
    // A hare's hind foot, longer than its shin.
    {
      name: "foot",
      bone: "foot.L",
      shape: "free",
      color: "fur",
      mesh: free(
        put(
          body(
            [
              [-13.6, 3, 2, 6],
              [-12, 5.4, 3.4, 4.6],
              [-5, 6.4, 4.4, 3.6],
              [4, 6.6, 3.6, 4.4],
              [13, 7.8, 2.8, 5.2],
              [18, 6.6, 2.2, 5.8],
              [20.4, 3, 1.2, 6.6],
            ],
            0.62,
          ),
          [0.5, 0, 0],
          [90, 0, 0],
        ),
      ),
    },
    {
      name: "sole",
      bone: "foot.L",
      shape: "plate",
      color: "night",
      outline: leafPlate(5, 22),
      depth: 1.4,
      bevel: 0.3,
      pos: [0.5, -7.6, 10],
      rot: [90, 0, 0],
    },
    { name: "toeslit", bone: "foot.L", shape: "box", color: "pit", size: [0.9, 3, 9], chamfer: 0.2, pos: [3, -3.8, 15.4], rot: [8, 6, 0] },
    { name: "toeslit2", bone: "foot.L", shape: "box", color: "pit", size: [0.9, 3, 9], chamfer: 0.2, pos: [-2, -3.8, 15.4], rot: [8, -6, 0] },
    { name: "anklering", bone: "foot.L", shape: "cyl", color: "night", r: 6.4, r2: 5.4, h: 4, sides: 16, pos: [0, 0.6, -3] },
    // ---- pack and moon. The clasp goes through the seam of the moon; when the halves leave, it is the cockpit.
    { name: "pack", bone: "back", shape: "box", color: "night", size: [18, 17, 14], taper: [0.86, 0.9], chamfer: 2, pos: [0, -4, -5.4] },
    {
      name: "clasp",
      bone: "back",
      shape: "plate",
      color: "fur",
      outline: [
        [0, 12],
        [4.4, 6],
        [6.8, -2],
        [5.4, -10],
        [2.4, -14],
        [-2.4, -14],
        [-5.4, -10],
        [-6.8, -2],
        [-4.4, 6],
      ],
      depth: 8,
      bevel: 1.4,
      pos: [0, -2, -14.5],
    },
    { name: "canopy", bone: "back", shape: "ball", color: "glass", size: [9, 18, 7], pos: [0, -3.4, -18] },
    { name: "hinge", bone: "wing.L", shape: "cyl", color: "steel", r: 3.4, h: 9.6, axis: "z", sides: 18, pos: [2, -5, -11] },
    { name: "halfmoon", bone: "wing.L", shape: "free", color: "moon", pos: MOON, mesh: free(halfmoon) },
    {
      name: "craters",
      bone: "wing.L",
      shape: "free",
      color: "ore",
      pos: MOON,
      mesh: free(group(crater(17, -21, 3.8), crater(26.6, -10, 2.7), crater(29.4, 3, 1.9))),
    },
  ],
});
