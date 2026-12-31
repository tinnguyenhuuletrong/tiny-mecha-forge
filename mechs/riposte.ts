import { BoxGeometry, CylinderGeometry, SphereGeometry } from "three";
import { cut, defineMech, free, inlay, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

// Level cross-sections, low to high: y, half width, half depth, middle z, middle x. A smooth line runs through them.
type Row = readonly [y: number, w: number, d: number, z: number, x: number];
const smooth = (rows: readonly Row[], steps = 4): Row[] =>
  range((rows.length - 1) * steps + 1, (k): Row => {
    const i = Math.min(Math.floor(k / steps), rows.length - 2),
      t = k / steps - i,
      [a, b, c, d] = [rows[Math.max(i - 1, 0)]!, rows[i]!, rows[i + 1]!, rows[Math.min(i + 2, rows.length - 1)]!],
      at = (n: 0 | 1 | 2 | 3 | 4) =>
        b[n] + 0.5 * t * (c[n] - a[n] + t * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + t * (3 * (b[n] - c[n]) + d[n] - a[n])));
    return [at(0), Math.max(at(1), 0.5), Math.max(at(2), 0.5), at(3), at(4)];
  });
const body = (rows: readonly Row[], pow = 0.85, n = 28) =>
  skin(
    smooth(rows).map(([y, w, d, z, x]) =>
      range(n, (k): Vec3 => {
        const a = (k / n) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a);
        return [x + Math.sign(c) * Math.abs(c) ** pow * w, y, z + Math.sign(s) * Math.abs(s) ** pow * d];
      }),
    ),
  );

// The helmet is a sailfish's head standing on its neck. Its snout hangs over the brow; lying down, it meets the sword.
const fishhead = body([
  [-2, 10, 10, -2, 0],
  [2, 14, 13.4, -1.4, 0],
  [9, 16, 15.4, -0.4, 0],
  [17, 15.6, 15.6, 0, 0],
  [25, 12.8, 13.8, 2, 0],
  [32, 8.6, 10, 6, 0],
  [38, 4.6, 5.8, 10, 0],
  [42.6, 2, 2.6, 12.4, 0],
  [45, 0.5, 0.5, 14, 0],
]);
const face = (grow: number) => put(new SphereGeometry(1, 32, 20), [0, 12.6, 15], [0, 0, 0], [11.6 + grow, 9.4 + grow, 9 + grow]);

// A gill cover with a jet intake on top: on the ship that end looks ahead.
const pauldron = body([
  [9, 6, 6.8, 0, 5.4],
  [6, 8, 9, 0, 6],
  [0, 9.4, 10.2, 0, 7.6],
  [-6, 7.8, 9.4, -1, 10],
  [-12, 4.2, 6, -3.4, 14],
  [-16.4, 0.8, 1.4, -6.4, 18.6],
]);
const intake = put(new CylinderGeometry(4.3, 3.6, 7, 24), [5.4, 8.6, 0]);

const sailRays: readonly (readonly [number, number, number, number])[] = [
  [9, 4, 25, 11],
  [9.5, 9, 31, 23],
  [10.5, 15, 33, 35],
  [12, 23, 33.2, 47],
];

// The sail swings over on its hinge drum. The fins hang from the same drum, so they undo its turn by themselves.
const SWING = -110;
const turnX = ([x, y, z]: Vec3, deg: number): Vec3 => {
  const a = (deg * Math.PI) / 180;
  return [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
};
const finAt = turnX([13, -1, -5], -SWING); // from the drum, in the ship: out, ahead, down

export default defineMech({
  name: "riposte",
  title: "Riposte",
  concept:
    "A sailfish, the fastest fish in the sea, that stood up to fence: it salutes with its sword before its face, and the salute is the change, because the sword's basket is the fish's jaw and its blade the bill. Every plate is a swept-back sickle fin.",
  palette: {
    cobalt: { color: "#1746b8", finish: "gloss" },
    pearl: "#e9ebe6",
    citron: "#f6b71a",
    ink: { color: "#141a2b", finish: "matte" },
    glass: { color: "#123a4d", finish: "gloss" },
    steel: { color: "#8793a3", finish: "metal" },
    jet: { color: "#7fe9ff", finish: "glow" },
  },
  omitFrame: ["neck", "wingmount", "backplate"],
  slots: { "hand.R": "rostrum", "ship-gun": "rostrum" },
  mounts: { crest: false, back: false, "ship-gun": { pos: [0, 0, 26.8] } },
  modes: {
    ship: {
      nose: "head",
      bones: {
        head: { pos: [0, -3, 0], rot: [0, 0, 0], when: 0 },
        "shoulder.L": { pos: [-3, -2, 0], rot: [0, 0, 0], when: 0 },
        "upperArm.L": { pos: [-3, -2, 0], rot: [0, 0, 0], when: 0 },
        back: { pos: [0, -7, 2], rot: [SWING, 0, 0], when: 0.21 },
        "skirtS.L": { when: 0 },
        "wing.L": { pos: [finAt[0] - 7, finAt[1] - 4, finAt[2] + 4], rot: [-SWING, 0, 46], when: 0.21 },
        "upperLeg.L": { pos: [-2, 2, 0], rot: [0, 0, 0], when: 0.09 },
        "foot.L": { pos: [0, 0, 0], rot: [84, 20, 0], when: 0.46 },
      },
    },
  },
  // The sea goes with him. "lowerLeg.L" carries the calf jets, "back" the sail, "wing.L" the pectoral fins,
  // "head" is the bow of the ship, where +y looks ahead.
  effects: [
    // The fastest fish: from the calf jets all the more when he dashes, and the air parts before him.
    { play: "hydro-jet", on: ["boost", "ship-boost"], bone: "lowerLeg.L", at: [0, -13, -9.4], toward: [0, -1, 0], mirror: true, size: 1.8 },
    { play: "bow-wave", on: ["boost"], bone: "chest", at: [0, 4, 24], toward: [0, 0, 1], size: 1.2 },
    // Victory: the sea stands up round him.
    { play: "waterspout", on: ["victory"], at: [0, 1, 0], toward: [0, 1, 0] },
    // Armour that breaks off him does it as a wave does.
    { play: "breaker", on: "break" },
    {
      play: "sea-wake",
      on: ["walk", "run", "dodge-left", "dodge-right", "boost"],
      bone: "foot.L",
      at: [0, -7, -8],
      toward: [0, 0.6, -1],
      mirror: true,
    },
    { play: "gill-breath", on: ["idle", "walk", "guard"], bone: "shoulder.L", at: [5.4, 11, 0], toward: [0, 1, 0], mirror: true },
    {
      play: "hydro-jet",
      on: ["jump", "ship", "ship-roll", "ship-fire", "ship-fire-side"],
      bone: "lowerLeg.L",
      at: [0, -13, -9.4],
      toward: [0, -1, 0],
      mirror: true,
    },
    ...sailRays.flatMap(([a, b, c, d], i) => ({
      play: "sail-flash",
      on: ["guard", "slash", "sweep", "thrust", "chop", "victory", "ship", "ship-boost"],
      bone: "back" as const,
      at: [1.8, b, -a] as Vec3,
      toward: [0, d - b, a - c] as Vec3,
      mirror: true,
      size: [1, 1.23, 1.45, 1.72][i]!,
    })),
    {
      play: "fin-trail",
      on: ["ship", "ship-roll", "ship-boost", "ship-fire"],
      bone: "wing.L",
      at: [18.7, -45.3, -2],
      toward: [0, -1, 0],
      mirror: true,
    },
    { play: "bow-wave", on: ["ship-boost"], bone: "head", at: [0, 46, 14], toward: [0, 1, 0] },
    { play: "sea-splash", on: ["jump@leap", "to-ship@leap"], at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "sea-splash", on: "land", at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "waterspout", on: ["to-ship", "from-ship"], at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "shed", on: ["to-ship@land", "from-ship@land"], bone: "chest", at: [0, 6, 0], toward: [0, 1, 0] },
  ],
  parts: [
    // ---- head: fish outside, fencing mask inside
    { name: "helmet", bone: "head", shape: "free", color: "cobalt", mesh: free(cut(fishhead, face(0))) },
    { name: "mask", bone: "head", shape: "ball", color: "ink", size: [24, 19, 12], pos: [0, 12.4, 7.4] },
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "jet",
      outline: [
        [-3.6, 0.6],
        [4.6, 3],
        [4, -1.4],
        [-2.4, -1.8],
      ],
      depth: 1.6,
      bevel: 0.3,
      pos: [5, 13, 13],
      rot: [0, 18, 0],
      mirror: true,
    },
    {
      name: "breather",
      bone: "head",
      shape: "box",
      color: "steel",
      size: [9, 1, 2],
      chamfer: 0.3,
      pos: [0, 9.4, 13],
      copies: { n: 3, step: [0, -1.9, -0.3], scale: 0.82 },
      note: "The mesh of a fencing mask, and the only gills the face shows.",
    },
    { name: "rim", bone: "head", shape: "free", color: "pearl", mesh: free(cut(inlay(fishhead, face(2.2), 0.9), face(0.2))) },
    {
      name: "bib",
      bone: "head",
      shape: "free",
      color: "pearl",
      mesh: free(cut(inlay(fishhead, put(new BoxGeometry(26, 9, 20), [0, 0.6, 14]), 0.9), face(1.8))),
    },
    // The cockpit: glass at the back of the helmet, on deck when the ship lies flat.
    {
      name: "canopy",
      bone: "head",
      shape: "free",
      color: "glass",
      mesh: free(inlay(fishhead, put(new SphereGeometry(1, 28, 18), [0, 22, -14], [28, 0, 0], [7, 11, 9]), 1.6)),
    },
    {
      name: "canopyframe",
      bone: "head",
      shape: "free",
      color: "steel",
      mesh: free(
        cut(
          inlay(fishhead, put(new SphereGeometry(1, 28, 18), [0, 22, -14], [28, 0, 0], [8.4, 12.6, 9.6]), 1.1),
          put(new SphereGeometry(1, 28, 18), [0, 22, -14], [28, 0, 0], [6.8, 10.8, 12]),
        ),
      ),
    },
    { name: "fisheye", bone: "head", shape: "cyl", color: "citron", r: 5, h: 4, axis: "x", sides: 24, pos: [14.4, 20, 1], mirror: true },
    { name: "pupil", bone: "head", shape: "cyl", color: "ink", r: 2.9, h: 1.4, axis: "x", sides: 20, pos: [16.6, 20, 1], mirror: true },
    // ---- chest: a fencing jacket
    {
      name: "jacket",
      bone: "chest",
      shape: "loft",
      color: "pearl",
      corner: 0.4,
      rings: [
        { y: 0, w: 18, d: 15 },
        { y: 7, w: 25, d: 18, z: 0.4 },
        { y: 14, w: 29, d: 20 },
        { y: 18.5, w: 23, d: 15 },
      ],
    },
    { name: "jacketback", bone: "chest", shape: "box", color: "cobalt", size: [25, 17, 8], taper: [1.06, 0.8], chamfer: 2.4, pos: [0, 9.4, -7] },
    {
      name: "lapel",
      bone: "chest",
      shape: "plate",
      color: "cobalt",
      outline: [
        [3, 9],
        [13.6, 8],
        [12.6, -2],
        [8, -9],
        [9, -1],
      ],
      depth: 4,
      pos: [0, 9, 9],
      mirror: true,
    },
    {
      name: "badge",
      bone: "chest",
      shape: "plate",
      color: "citron",
      outline: [
        [0, 1.4],
        [4, 4.4],
        [6.4, 5],
        [4.6, 1],
        [1.4, -3],
        [0, -5.6],
        [-1.4, -3],
        [-4.6, 1],
        [-6.4, 5],
        [-4, 4.4],
      ],
      depth: 2,
      bevel: 0.4,
      pos: [0, 8.4, 10],
      weld: "jacket",
    },
    // ---- waist
    { name: "belt", bone: "hips", shape: "box", color: "ink", size: [17, 5, 13], pos: [0, 2, 0] },
    { name: "keel", bone: "hips", shape: "box", color: "pearl", size: [7, 9, 13], taper: [1.4, 1], pos: [0, -1.5, 0.4] },
    {
      name: "tasset",
      bone: "skirtF.L",
      shape: "plate",
      color: "cobalt",
      outline: [
        [-4.6, 2],
        [5.6, 2],
        [7, -5],
        [6, -13],
        [0, -8],
        [-4.6, -5],
      ],
      depth: 2.4,
      pos: [0, 0, 0.8],
      rot: [-6, 6, 0],
    },
    {
      name: "sidefin",
      bone: "skirtS.L",
      shape: "plate",
      color: "pearl",
      outline: [
        [-6, 2],
        [6, 2],
        [8, -6],
        [9, -14],
        [0, -10],
        [-6, -5],
      ],
      depth: 2.4,
      pos: [1.6, 0, 0],
      rot: [0, 90, 8],
    },
    {
      name: "tailplate",
      bone: "skirtB",
      shape: "plate",
      color: "cobalt",
      outline: [
        [0, 2],
        [8, 2],
        [9, -8],
        [7, -22],
        [3, -14],
        [0, -11],
        [-3, -14],
        [-7, -22],
        [-9, -8],
        [-8, 2],
      ],
      depth: 2.6,
      pos: [0, 0, -1.6],
      rot: [5, 0, 0],
    },
    // ---- arms
    { name: "pauldron", bone: "shoulder.L", shape: "free", color: "cobalt", mesh: free(cut(pauldron, intake)) },
    { name: "intakerim", bone: "shoulder.L", shape: "ring", color: "steel", r: 4.6, thick: 1, axis: "y", pos: [5.4, 9, 0] },
    { name: "intakefan", bone: "shoulder.L", shape: "cyl", color: "ink", r: 4.4, h: 1.6, sides: 24, pos: [5.4, 5.8, 0] },
    { name: "intakehub", bone: "shoulder.L", shape: "cyl", color: "citron", r: 1.5, r2: 0.4, h: 2.6, sides: 16, pos: [5.4, 7.6, 0] },
    {
      name: "gillslit",
      bone: "shoulder.L",
      shape: "free",
      color: "citron",
      mesh: free(inlay(pauldron, put(new BoxGeometry(40, 2.2, 40), [8, -4, 0], [0, 0, -24]))),
    },
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "pearl",
      corner: 0.42,
      rings: [
        { y: -11, w: 9.4, d: 10 },
        { y: -4, w: 11, d: 12 },
        { y: 2, w: 13, d: 14 },
      ],
    },
    {
      name: "wristband",
      bone: "foreArm.L",
      shape: "loft",
      color: "cobalt",
      corner: 0.42,
      rings: [
        { y: -11.6, w: 11, d: 11.6 },
        { y: -8.6, w: 11.4, d: 12 },
      ],
    },
    // ---- legs
    {
      name: "thigh",
      bone: "upperLeg.L",
      shape: "loft",
      color: "pearl",
      corner: 0.45,
      rings: [
        { y: -12, w: 11, d: 12 },
        { y: -1, w: 11, d: 12 },
      ],
    },
    {
      name: "shin",
      bone: "lowerLeg.L",
      pos: [0.6, 0, 0],
      shape: "loft",
      color: "cobalt",
      corner: 0.45,
      rings: [
        { y: -13.5, w: 14, d: 15 },
        { y: -5, w: 14.6, d: 15.6 },
        { y: 3, w: 10, d: 10, z: 1.5 },
      ],
    },
    {
      name: "kneefin",
      bone: "lowerLeg.L",
      shape: "plate",
      color: "pearl",
      outline: [
        [-4.6, 4],
        [0, 6.4],
        [4.6, 4],
        [5.4, -3],
        [0, -12],
        [-3.6, -4],
      ],
      depth: 4,
      bevel: 1,
      pos: [0.4, -1, 7],
      weld: "shin",
    },
    {
      name: "calfjet",
      bone: "lowerLeg.L",
      shape: "lathe",
      color: "steel",
      sides: 22,
      pos: [0, -5, -9.4],
      profile: [
        [4, -7],
        [5, -6.4],
        [4, -2],
        [4.8, 1],
        [4.2, 5],
        [1.6, 8],
      ],
    },
    { name: "calfglow", bone: "lowerLeg.L", shape: "cyl", color: "jet", r: 3.6, h: 1, sides: 18, pos: [0, -11.8, -9.4] },
    {
      name: "boot",
      bone: "foot.L",
      shape: "box",
      color: "cobalt",
      size: [14, 7, 18],
      taper: [0.8, 0.7],
      shear: [0, -1.4],
      chamfer: 1.4,
      pos: [0.4, -3.8, 0],
    },
    {
      name: "fluke",
      bone: "foot.L",
      shape: "plate",
      color: "pearl",
      outline: [
        [-6, -10],
        [7, -10],
        [10, 4],
        [11.6, 20],
        [5, 13],
        [-1, 11],
        [-8, 13],
        [-7.4, 2],
      ],
      depth: 3,
      bevel: 0.7,
      inset: { color: "cobalt", margin: 2.6, face: "both" },
      pos: [0.2, -6.4, 0],
      rot: [90, 0, 0],
    },
    // ---- back: the drum the sail turns on
    { name: "drum", bone: "back", shape: "cyl", color: "steel", r: 6.4, h: 18, axis: "x", sides: 24, pos: [0, 0, -2.6] },
    { name: "drumcap", bone: "back", shape: "cyl", color: "cobalt", r: 7.2, h: 3, axis: "x", sides: 24, pos: [9, 0, -2.6], mirror: true },
    {
      name: "sail",
      bone: "back",
      shape: "plate",
      color: "citron",
      outline: [
        [2, 0],
        [8, 5],
        [9.6, 14],
        [10.4, 28],
        [13, 42],
        [19, 53],
        [30, 61],
        [30, 54],
        [33.4, 48],
        [30, 42],
        [33.2, 36],
        [29, 30],
        [31, 24],
        [24, 17],
        [25, 11],
        [16, 4],
        [8, -4],
      ],
      depth: 2.2,
      bevel: 0.5,
      rot: [0, 90, 0],
    },
    ...sailRays.map(([a, b, c, d], i) => ({
      name: `ray${i}`,
      bone: "back" as const,
      shape: "tube" as const,
      color: "cobalt" as const,
      r: [1.7, 1.2],
      straight: true,
      path: [
        [0, b, -a],
        [0, d, -c],
      ] as Vec3[],
    })),
    // ---- pectoral fins: coat tails on the robot, wings on the ship
    {
      name: "fin",
      bone: "wing.L",
      shape: "plate",
      color: "cobalt",
      outline: [
        [-3, 5],
        [5, 6],
        [12, -5],
        [15, -20],
        [13, -36],
        [5, -49],
        [6, -34],
        [4, -20],
        [-2, -8],
      ],
      depth: 2.6,
      pos: [2, 1, -2],
      rot: [0, 0, 14],
      inset: { color: "pearl", margin: 2.6, face: "both" },
    },
    { name: "finhinge", bone: "wing.L", shape: "cyl", color: "steel", r: 4, h: 5.4, axis: "z", sides: 18, pos: [2, 0, -2] },
  ],
});
