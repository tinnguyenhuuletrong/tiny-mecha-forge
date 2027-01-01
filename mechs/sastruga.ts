import { BoxGeometry, ExtrudeGeometry, Shape } from "three";
import { cut, defineMech, free, inlay, put, range, sheet, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

const extrude = (points: [number, number][], depth: number) => {
  const s = new Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new ExtrudeGeometry(s, { depth, bevelEnabled: false });
};

// ---- A hard-chined plywood hull, keel up. The helmet and the pauldrons are both cut from it.
// Each station: [z, half width, gunwale y, keel y]
type Station = [number, number, number, number];
const CHINE: [number, number][] = [
  [0.95, 0],
  [1, 0.3],
  [0.9, 0.62],
  [0.56, 0.87],
  [0.1, 1],
];
const hullOf = (stations: Station[]) =>
  skin(
    stations.map(([z, w, b, t]): Vec3[] => [
      ...CHINE.map(([x, y]): Vec3 => [-x * w, b + y * (t - b), z]),
      ...[...CHINE].reverse().map(([x, y]): Vec3 => [x * w, b + y * (t - b), z]),
    ]),
  );

const helm = hullOf([
  [-27.2, 0.7, 4.6, 6.8],
  [-23.5, 3.6, 3.6, 11],
  [-16.5, 8.6, 2.6, 17.6],
  [-7, 14.2, 1.6, 25],
  [3, 17, 1.2, 29.6],
  [11, 16.4, 1, 30],
  [15.5, 14, 1, 27],
]);
const faceHole = put(
  extrude(
    [
      [-12, -8],
      [12, -8],
      [13.4, 19.4],
      [3.6, 14.6],
      [0, 13.4],
      [-3.6, 14.6],
      [-13.4, 19.4],
    ],
    40,
  ),
  [0, 0, 3],
);
// The slot in the crown takes the turned-up toe of the runner when the ship is whole.
const slotBox = put(new BoxGeometry(3.6, 11, 21), [0, 24.4, -8], [-31, 0, 0]);
const shell = cut(helm, faceHole, slotBox);

const pad = hullOf([
  [-17.5, 0.7, -3, 0],
  [-13, 4.6, -5, 4.4],
  [-5, 8, -6.4, 8],
  [3, 8.8, -7, 9],
  [9, 8, -7, 7.6],
  [11.5, 6, -6, 5.4],
]);

// A runner painted on each side of the bow, toe towards the stem. Drawn as [ahead, up on the robot].
const LIVERY = put(
  extrude(
    [
      [-13, 18.4],
      [7, 14.6],
      [14, 11.6],
      [19, 9],
      [15, 13],
      [8, 16.8],
      [-13, 21],
    ],
    60,
  ),
  [30, 0, 0],
  [0, -90, 0],
  [-1, 1, 1],
);

const DECK: [number, number][] = [
  [-13.8, 11],
  [13.8, 11],
  [14.8, 3],
  [12.2, -7],
  [7, -16],
  [2, -23],
  [-2, -23],
  [-7, -16],
  [-12.2, -7],
  [-14.8, 3],
];

// ---- Half a sail: u goes up the mast, v from the mast to the free edge. Drawn as it stands on the ship
// (up = +x, aft = -y) and then lifted by REST degrees, so the robot wears it as a raised wing.
const REST = 26;
const sail = (u: number, v: number, out = 0): Vec3 => {
  const up = 2 + 30.5 * u,
    chord = 30 * (1 - u) ** 0.85 + 5 + 4 * Math.sin(u * Math.PI),
    aft = 28 * u + v * chord,
    belly = 3.2 * Math.sin(Math.PI * v ** 0.75) * (1 - 0.6 * u),
    c = Math.cos((REST * Math.PI) / 180),
    s = Math.sin((REST * Math.PI) / 180);
  return [up * c + aft * s, up * s - aft * c - 4, -6 + belly + out];
};
const cloth = (u0: number, u1: number, v0: number, v1: number, thick: number) =>
  free(
    sheet((u, v) => sail(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v), 14, 12),
    { thick },
  );

export default defineMech({
  name: "sastruga",
  title: "Sastruga",
  concept:
    "An ice yacht that stands up to skate: its helmet is the bow worn upside down, its two wings are the halves of one sail, its arms are the outriggers, and the sword is the steering runner. Everything repeats one shape: a skate runner, long and flat with a turned-up toe.",
  palette: {
    hull: { color: "#e09a12", finish: "gloss" },
    canvas: "#ece8dc",
    red: "#d2392b",
    pitch: { color: "#262b35", finish: "matte" },
    steel: { color: "#b4c0cb", finish: "metal" },
    ice: { color: "#7fe9ff", finish: "glow" },
  },
  omitFrame: ["neck", "wingmount"],
  slots: { "hand.R": "lead-runner", "ship-gun": "lead-runner" },
  mounts: { crest: false, back: false, arm: false, "ship-gun": { pos: [0, 0, -8] } },
  modes: {
    ship: {
      nose: "head",
      bones: {
        // The arms go out like the runner plank, then the forearms turn aft and set their blades on the ice.
        "upperArm.L": { pos: [8, -2, 0], rot: [0, 0, 90], when: 0 },
        "foreArm.L": { pos: [0, 0, 0], rot: [-90, 0, -90], when: 0.03 },
        "shoulder.L": { pos: [0, 0, 0], rot: [90, 0, 0], when: 0.06 },
        // He bows: the point at the back of the helmet comes over the top and becomes the bow.
        head: { pos: [0, 16, -18], rot: [90, 0, 0], when: 0.11, via: { pos: [0, 5, -18] } },
        "upperLeg.L": { pos: [-2, 2, 0], rot: [0, 0, 0], when: 0.17 },
        "foot.L": { pos: [0, 0, 0], rot: [90, 0, 0], when: 0.46 },
        // The two half sails close like a book.
        "wing.L": { pos: [0.4, 0, -3], rot: [0, 91, -REST], when: 0.29 },
      },
    },
  },
  loose: { wing: 0.6 },
  skill: { move: "stomp", title: "White-out" },
  effects: [{ play: "white-out", on: ["stomp@hit"], bone: "root", at: [0, 1, 20] }],
  parts: [
    // ---- head: the bow, keel up
    { name: "helm", bone: "head", shape: "free", color: "hull", mesh: free(shell) },
    {
      name: "keelstripe",
      note: "It ends level with the helm at the slot, where the runner covers it.",
      bone: "head",
      shape: "free",
      color: "canvas",
      mesh: free(
        cut(
          inlay(cut(helm, faceHole), put(new BoxGeometry(8, 40, 60), [0, 26, 0])),
          put(new BoxGeometry(3.1, 11.6, 20.6), [0, 24.4, -8], [-31, 0, 0]),
        ),
      ),
    },
    { name: "slotfloor", bone: "head", shape: "box", color: "pitch", size: [3.4, 3, 19.4], chamfer: 0.1, pos: [0, 19.6, -8.8], rot: [-31, 0, 0] },
    { name: "livery", bone: "head", shape: "free", color: "red", mesh: free(inlay(shell, LIVERY)) },
    { name: "strake", bone: "head", shape: "free", color: "canvas", mesh: free(inlay(shell, put(new BoxGeometry(60, 3.6, 70), [0, 6, 0]))) },
    {
      name: "facewell",
      note: "Only its front shows, as the dark behind the eyes.",
      bone: "head",
      shape: "box",
      color: "pitch",
      size: [27, 19, 12],
      chamfer: 2,
      pos: [0, 10.5, 3],
    },
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "ice",
      outline: [
        [-4.4, -1.6],
        [2.4, -1.6],
        [4.8, 0.6],
        [5.6, 4],
        [3.4, 2],
        [-4, 1.4],
      ],
      depth: 1.6,
      bevel: 0.3,
      pos: [6.2, 11, 9.4],
      mirror: true,
    },
    {
      name: "faceguard",
      bone: "head",
      shape: "loft",
      color: "canvas",
      corner: 0.42,
      rings: [
        { y: 0.6, w: 15, d: 11, z: 8 },
        { y: 4, w: 20, d: 14, z: 8.4 },
        { y: 7.8, w: 17, d: 10, z: 8 },
      ],
    },
    { name: "breath", bone: "head", shape: "box", color: "pitch", size: [1.4, 4.6, 1.6], chamfer: 0.4, pos: [1.8, 3.6, 14.8], mirror: true },
    // The wind gauge: three cups on one side only.
    {
      name: "gaugestem",
      bone: "head",
      shape: "tube",
      color: "steel",
      r: 0.9,
      side: "only",
      path: [
        [14, 13, 2],
        [19, 14, 2],
        [20, 19, 2],
      ],
    },
    { name: "gaugehub", bone: "head", shape: "cyl", color: "steel", r: 1.7, h: 2.4, pos: [20, 19.4, 2] },
    {
      name: "gaugearm",
      bone: "head",
      shape: "box",
      color: "steel",
      size: [6, 0.9, 0.9],
      chamfer: 0.2,
      pos: [23, 19.4, 2],
      copies: { n: 3, step: [0, 0, 0], orbit: [0, 120, 0], orbitAt: [20, 19.4, 2] },
    },
    {
      name: "gaugecup",
      bone: "head",
      shape: "ball",
      color: "red",
      size: [4.6, 4.6, 4.6],
      cut: 0.4,
      rot: [90, 0, 0],
      pos: [26.4, 19.4, 2],
      copies: { n: 3, step: [0, 0, 0], orbit: [0, 120, 0], orbitAt: [20, 19.4, 2] },
    },
    // The deck, seen from below on the robot and from above on the ship.
    {
      name: "deck",
      bone: "head",
      shape: "free",
      color: "canvas",
      mesh: free([
        { geometry: extrude(DECK, 2.4).rotateX(Math.PI / 2) },
        // king plank and seams
        ...range(5, (i) => ({
          geometry: put(new BoxGeometry(i === 2 ? 3 : 0.7, 1, [22, 27, 33, 27, 22][i]!), [(i - 2) * 5, -2.4, [1, -1.6, -4.4, -1.6, 1][i]!]),
          color: i === 2 ? "hull" : "pitch",
        })),
      ]),
      pos: [0, 2.8, 0],
    },
    {
      name: "canopyrail",
      bone: "head",
      shape: "plate",
      color: "red",
      outline: [
        [-4.6, 4],
        [4.6, 4],
        [5, -3],
        [2.6, -8],
        [0, -9.4],
        [-2.6, -8],
        [-5, -3],
      ],
      depth: 2,
      bevel: 0.6,
      pos: [0, -0.4, -12],
      rot: [90, 0, 0],
    },
    { name: "canopy", bone: "head", shape: "ball", color: "ice", size: [7.6, 8, 14], pos: [0, -0.6, -13] },
    { name: "canopyframe", bone: "head", shape: "ring", color: "pitch", r: 3.8, thick: 0.7, axis: "z", pos: [0, -0.8, -13] },
    // ---- body
    {
      name: "hullchest",
      bone: "chest",
      shape: "loft",
      color: "hull",
      corner: 0.4,
      rings: [
        { y: 0, w: 18, d: 15 },
        { y: 7, w: 26, d: 19, z: 0.6 },
        { y: 13.5, w: 30, d: 21, z: 0.6 },
        { y: 18, w: 25, d: 17 },
      ],
    },
    { name: "collar", bone: "chest", shape: "cyl", color: "pitch", r: 9.5, r2: 8.5, h: 5, sides: 16, pos: [0, 17.4, 0] },
    {
      name: "bib",
      bone: "chest",
      shape: "plate",
      color: "canvas",
      outline: [
        [-9, 6],
        [9, 6],
        [7.6, -3],
        [0, -8],
        [-7.6, -3],
      ],
      depth: 4,
      pos: [0, 10, 9.4],
      weld: "hullchest",
    },
    // Emblem: three runners round one kingpin, like the three feet of the ship.
    {
      name: "emblem",
      bone: "chest",
      shape: "plate",
      color: "red",
      outline: [
        [-0.9, 0],
        [0.9, 0],
        [1.1, 4],
        [2.6, 6],
        [0.4, 5.8],
        [-0.9, 4.4],
      ],
      depth: 1.4,
      bevel: 0.2,
      pos: [0, 10, 11.8],
      copies: { n: 3, step: [0, 0, 0], orbit: [0, 0, 120], orbitAt: [0, 10, 11.8] },
    },
    { name: "belt", bone: "hips", shape: "box", color: "pitch", size: [18, 5, 13.5], pos: [0, 2, 0] },
    { name: "forefoot", bone: "hips", shape: "box", color: "hull", size: [8, 9, 13], taper: [1.5, 1], pos: [0, -1.5, 0.8] },
    { name: "winch", bone: "hips", shape: "cyl", color: "steel", r: 3, h: 3, axis: "z", sides: 12, pos: [0, 2.2, 8] },
    // ---- arms: the runner plank and its two outriggers
    { name: "pad", bone: "shoulder.L", shape: "free", color: "hull", pos: [8, 1, 2.5], mesh: free(pad) },
    {
      name: "padstrake",
      bone: "shoulder.L",
      shape: "free",
      color: "canvas",
      pos: [8, 1, 2.5],
      mesh: free(inlay(pad, put(new BoxGeometry(40, 3.4, 60), [0, -3.6, 0]))),
    },
    { name: "plank", bone: "upperArm.L", shape: "box", color: "canvas", size: [7, 15, 9], chamfer: 1.4, pos: [0, -4.6, 0] },
    {
      name: "float",
      bone: "foreArm.L",
      shape: "loft",
      color: "hull",
      corner: 0.4,
      rings: [
        { y: -13, w: 8, d: 9 },
        { y: -9, w: 11.6, d: 13 },
        { y: -3, w: 11, d: 12.4 },
        { y: 3.6, w: 6, d: 7 },
      ],
    },
    // Toe up at the elbow: on the ship that end leads.
    {
      name: "armrunner",
      bone: "foreArm.L",
      shape: "plate",
      color: "steel",
      outline: [
        [2, -13.6],
        [9, -13.6],
        [11.6, -10.6],
        [11.6, -2],
        [10, 2.4],
        [5.6, 4.9],
        [8, 1],
        [8, -3],
        [5, -5.4],
        [2, -5.4],
      ],
      depth: 2.2,
      bevel: 0.5,
      pos: [2, 0, 0],
    },
    // ---- skirts
    {
      name: "skirtblade",
      bone: "skirtF.L",
      shape: "plate",
      color: "hull",
      outline: [
        [-5, 2],
        [5.6, 2],
        [6.4, -9],
        [3, -12.4],
        [-3, -11],
        [-5, -7],
      ],
      depth: 2.6,
      pos: [0, 0, 1.4],
      rot: [-6, 6, 0],
      inset: { color: "canvas", margin: 1.8 },
    },
    {
      name: "sideskirt",
      bone: "skirtS.L",
      shape: "plate",
      color: "hull",
      outline: [
        [-6, 2],
        [6, 2],
        [7.4, -9],
        [4, -12],
        [-5, -8],
      ],
      depth: 2.6,
      pos: [1.6, 0, 0],
      rot: [0, 90, 8],
    },
    {
      name: "rearskirt",
      bone: "skirtB",
      shape: "plate",
      color: "hull",
      outline: [
        [-9, 2],
        [9, 2],
        [8, -8],
        [0, -13],
        [-8, -8],
      ],
      depth: 2.8,
      pos: [0, 0, -1.6],
      rot: [8, 0, 0],
      inset: { color: "canvas", margin: 2.2, face: "back" },
    },
    // ---- legs: the stern
    {
      name: "thigh",
      bone: "upperLeg.L",
      shape: "loft",
      color: "canvas",
      corner: 0.4,
      rings: [
        { y: -12, w: 11, d: 12 },
        { y: -6, w: 12.6, d: 13 },
        { y: -1, w: 10, d: 11 },
      ],
    },
    {
      name: "shin",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "hull",
      corner: 0.4,
      rings: [
        { y: -13.6, w: 12.6, d: 13 },
        { y: -7, w: 15, d: 17, z: -0.6 },
        { y: 0, w: 12, d: 13, z: 0.6 },
        { y: 4.6, w: 7, d: 6, z: 3.4 },
      ],
    },
    {
      name: "calfvent",
      bone: "lowerLeg.L",
      shape: "box",
      color: "pitch",
      size: [7, 1.6, 3],
      chamfer: 0.5,
      pos: [0, -3, -7.7],
      rot: [8, 0, 0],
      copies: { n: 3, step: [0, -3, -0.1], scale: 0.94 },
    },
    { name: "shinstripe", bone: "lowerLeg.L", shape: "box", color: "canvas", size: [4, 13, 3], pos: [0, -5, 7.4], weld: "shin" },
    {
      name: "boot",
      bone: "foot.L",
      shape: "box",
      color: "canvas",
      size: [13, 7, 20],
      taper: [0.84, 0.66],
      shear: [0, -1.8],
      chamfer: 1.6,
      pos: [0.5, -0.6, 1.6],
    },
    { name: "bootcuff", bone: "foot.L", shape: "box", color: "red", size: [13.6, 2, 20.6], chamfer: 0.8, pos: [0.5, -3.6, 1.6] },
    {
      name: "skate",
      bone: "foot.L",
      shape: "plate",
      color: "steel",
      outline: [
        [13, -3],
        [-14, -3],
        [-18, -1],
        [-20.6, 4],
        [-21, 0],
        [-19, -5.4],
        [-15, -8],
        [13, -8],
        [15, -6],
      ],
      depth: 5,
      bevel: 1,
      pos: [0.5, 0, 0],
      rot: [0, 90, 0],
    },
    // ---- pack: the mast step, with twin jets
    {
      name: "maststep",
      bone: "back",
      shape: "box",
      color: "hull",
      size: [18, 16, 9],
      taper: [0.8, 0.8],
      chamfer: 1.8,
      pos: [0, -5, -4],
      inset: { color: "canvas", margin: 3, face: "back" },
    },
    {
      name: "jet",
      bone: "back",
      shape: "lathe",
      color: "steel",
      sides: 20,
      pos: [5, -13, -5],
      mirror: true,
      profile: [
        [4.4, -8],
        [4.8, -6],
        [3.4, 0],
        [3.4, 3],
      ],
    },
    { name: "jetglow", bone: "back", shape: "cyl", color: "ice", r: 3.6, h: 1, sides: 20, pos: [5, -20.6, -5], mirror: true },
    // ---- wings: half a sail each
    { name: "hinge", bone: "wing.L", shape: "cyl", color: "steel", r: 3, h: 10, sides: 16, pos: [1, -6.5, -2] },
    { name: "sail", bone: "wing.L", shape: "free", color: "canvas", mesh: cloth(0, 0.6, 0, 1, 1.4) },
    { name: "sailband", bone: "wing.L", shape: "free", color: "hull", mesh: cloth(0.6, 0.84, 0, 1, 1.4) },
    { name: "sailhead", bone: "wing.L", shape: "free", color: "canvas", mesh: cloth(0.84, 1, 0, 1, 1.4) },
    { name: "mast", bone: "wing.L", shape: "tube", color: "red", r: [2, 1.8, 1.1], path: range(5, (_, t) => sail(t * 1.02 - 0.02, 0)) },
    { name: "boom", bone: "wing.L", shape: "tube", color: "red", r: [1.7, 1.5, 1], path: range(4, (_, t) => sail(0, t * 1.02)) },
    { name: "batten", bone: "wing.L", shape: "tube", color: "pitch", r: 1, path: range(6, (_, t) => sail(0.22, t)) },
    { name: "batten2", bone: "wing.L", shape: "tube", color: "pitch", r: 1, path: range(6, (_, t) => sail(0.44, t)) },
  ],
});
