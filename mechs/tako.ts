import { defineMech, range } from "../src/forge.ts";
import type { Part, Vec3 } from "../src/forge.ts";

// A point part of the way along a tentacle's path (0 = first point, 1 = last), so suckers follow the curve.
function pointOn(path: Vec3[], t: number): Vec3 {
  const at = t * (path.length - 1);
  const seg = Math.min(path.length - 2, Math.floor(at));
  const f = at - seg;
  const a = path[seg];
  const b = path[seg + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// Suckers down the outer side of a tentacle: `out` pushes each one off the tube.
function suckers(name: string, bone: Part["bone"], path: Vec3[], n: number, out: Vec3, weld: string, from = 0.15, to = 0.85): Part<"sucker">[] {
  return range(n, (i): Part<"sucker"> => {
    const p = pointOn(path, from + ((to - from) * i) / Math.max(1, n - 1));
    return { name: `${name}${i}`, bone, shape: "ball", color: "sucker", size: [2, 2, 1.4], pos: [p[0] + out[0], p[1] + out[1], p[2] + out[2]], weld };
  });
}

const armPath: Vec3[] = [
  [0, 3, 0],
  [1, -4, 1],
  [2, -9, 2],
  [1, -13, 4],
  [-2, -14, 6],
  [-4, -11, 7],
];
const skirtFrontPath: Vec3[] = [
  [0, 2, 0],
  [1, -7, 1],
  [2, -13, 2],
  [0, -17, 5],
  [-3, -16, 7],
  [-4, -12, 8],
];
const skirtSidePath: Vec3[] = [
  [0, 2, -1],
  [3, -5, -1],
  [6, -10, 0],
  [7, -14, 3],
  [5, -17, 5],
  [2, -16, 6],
];
const footPath: Vec3[] = [
  [0, -1, -6],
  [0, -4.5, 0],
  [0, -5, 7],
  [3, -5, 12],
  [7, -4.5, 14],
  [9, -3, 11],
];

export default defineMech({
  name: "tako",
  title: "Tako",
  concept:
    "An octopus guard: a round purple mantle for a head, big friendly eyes, a siphon under the chin, and eight tentacles (two arms, four skirt tentacles, two feet). In ship form the mantle is the nose and the ink jet is the engine; in tank form the mantle is the turret.",
  palette: {
    mantle: "#8c5fb3",
    pale: "#f3e3ef",
    sucker: "#f49ac1",
    deep: { color: "#241a33", finish: "matte" },
    steel: { color: "#8d97a6", finish: "metal" },
    eye: { color: "#ffe27a", finish: "glow" },
  },
  omitFrame: ["neck"],
  skill: { move: "stomp", title: "Eight arms" },
  effects: [
    { play: "dust", on: "land", size: 1.5 },
    { play: "eight-arms", on: ["stomp@hit"], bone: "root", at: [0, 1, 75], toward: [0, 1, 0] },
  ],
  slots: {
    "hand.R": "ink-cannon",
    "ship-gun": "ink-cannon",
    "ship-wing": "tentacle-fin",
    "ship-engine": "ink-jet",
    "tank-gun": "ink-cannon",
    "tank-wheel": "sucker-track",
    "tank-top-gun": "siphon-gun",
    "tank-plate": "tentacle-plow",
  },
  mounts: { "tank-gun": { pos: [0, 9, 24] } },
  modes: {
    ship: {
      nose: "head",
      bones: {
        "foreArm.L": { when: 0.09, pos: [4, 0, 0] },
        "skirtS.L": { when: 0.06 },
      },
    },
    tank: {
      bones: {
        hips: { pos: [0, -20, 2] },
        head: { pos: [0, 3, 22] },
        back: { via: { pos: [0, 8, 0] } },
        "skirtF.L": { pos: [0, 0, -5] },
      },
    },
  },
  parts: [
    // The ring on which the turret turns. As a robot it is in his chest.
    { name: "neck", bone: "head", shape: "cyl", color: "deep", r: 9, h: 16, sides: 20, pos: [0, -5, 0] },
    {
      name: "mantle",
      bone: "head",
      shape: "loft",
      color: "mantle",
      corner: 0.2,
      pos: [0, -4.5, 2.5],
      rings: [
        { y: 4, w: 34, d: 32 },
        { y: 10, w: 44, d: 42 },
        { y: 17, w: 48, d: 44, z: -1 },
        { y: 23, w: 46, d: 42, z: -2 },
        { y: 28, w: 36, d: 34, z: -2 },
        { y: 32, w: 22, d: 22, z: -3 },
        { y: 35, w: 10, d: 10, z: -3 },
      ],
    },
    { name: "spot", bone: "head", shape: "ball", color: "sucker", size: [3.2, 3.2, 2], pos: [0, 17, 22.5], weld: "mantle" },
    { name: "spotside", bone: "head", shape: "ball", color: "sucker", size: [3.2, 3.2, 2], pos: [12, 18, 22], weld: "mantle", mirror: true },
    // Big friendly eyes: a round pupil and a small shine, set forward on the face.
    { name: "eye", bone: "head", shape: "ball", color: "eye", size: [13, 14, 10], pos: [13, 10, 19], rot: [0, 30, -6], mirror: true, weld: "mantle" },
    { name: "pupil", bone: "head", shape: "ball", color: "deep", size: [6, 7, 3.4], pos: [14.4, 10, 24], rot: [0, 30, -6], mirror: true },
    { name: "shine", bone: "head", shape: "ball", color: "pale", size: [2.4, 2.4, 1.6], pos: [16.2, 13, 25.2], mirror: true },
    {
      name: "smile",
      bone: "head",
      shape: "tube",
      color: "deep",
      r: 0.9,
      path: [
        [-8, 2, 18],
        [-4, 0, 20],
        [0, -0.5, 20.6],
        [4, 0, 20],
        [8, 2, 18],
      ],
    },
    {
      name: "siphon",
      bone: "head",
      shape: "tube",
      color: "mantle",
      path: [
        [0, -1, 12],
        [0, -4, 17],
        [0, -6, 20],
        [0, -7, 24],
      ],
      r: [4, 3, 2.4],
    },
    {
      name: "chest",
      bone: "chest",
      shape: "loft",
      color: "mantle",
      corner: 0.4,
      rings: [
        { y: 0, w: 22, d: 18 },
        { y: 10, w: 28, d: 22 },
        { y: 17, w: 24, d: 18 },
      ],
    },
    {
      name: "chestsucker",
      bone: "chest",
      shape: "ball",
      color: "sucker",
      size: [2.4, 2.4, 1.6],
      weld: "chest",
      pos: [7, 8, 13],
      mirror: true,
    },
    { name: "inksac", bone: "back", shape: "ball", color: "deep", size: [22, 24, 18], pos: [0, 6, -8] },
    { name: "sacring", bone: "back", shape: "ring", color: "sucker", axis: "y", r: 10.2, thick: 1.4, pos: [0, 6, -8] },
    { name: "inknozzle", bone: "back", shape: "cyl", color: "steel", axis: "y", r: 3, r2: 2, h: 5, sides: 14, pos: [0, -8, -8] },
    { name: "waist", bone: "hips", shape: "box", color: "mantle", size: [24, 8, 16], chamfer: 3, pos: [0, 0, 0] },
    { name: "shoulderball", bone: "shoulder.L", shape: "ball", color: "mantle", size: [14, 12, 14], pos: [6, 0, 0] },
    { name: "shoulderring", bone: "shoulder.L", shape: "ring", color: "sucker", axis: "y", r: 7.6, thick: 1.2, pos: [6, -1, 0] },
    {
      name: "sleeve",
      bone: "upperArm.L",
      shape: "loft",
      color: "mantle",
      corner: 0.4,
      rings: [
        { y: 0, w: 11, d: 11 },
        { y: -8, w: 10, d: 10 },
      ],
    },
    {
      name: "armtentacle",
      bone: "foreArm.L",
      shape: "tube",
      color: "pale",
      path: armPath,
      r: [4, 3.2, 1.4],
    },
    ...suckers("armsucker", "foreArm.L", armPath, 4, [0, 0, 3.8], "armtentacle"),
    { name: "handcup", bone: "hand.L", shape: "ball", color: "sucker", size: [7, 5, 7], pos: [0, -2, 0] },
    {
      name: "skirtfront",
      bone: "skirtF.L",
      shape: "tube",
      color: "mantle",
      path: skirtFrontPath,
      r: [3.2, 2.6, 1.1],
    },
    ...suckers("skirtfrontsucker", "skirtF.L", skirtFrontPath, 2, [0, 0, 3.2], "skirtfront", 0.25, 0.75),
    {
      name: "skirtside",
      bone: "skirtS.L",
      shape: "tube",
      color: "mantle",
      path: skirtSidePath,
      r: [2.8, 2.2, 1],
    },
    ...suckers("skirtsidesucker", "skirtS.L", skirtSidePath, 2, [3.2, 0, 0], "skirtside", 0.25, 0.75),
    {
      name: "skirtfin",
      bone: "skirtB",
      shape: "plate",
      color: "mantle",
      outline: [
        [-6, 4],
        [6, 4],
        [4, -14],
        [0, -18],
        [-4, -14],
      ],
      depth: 2.4,
      pos: [0, -4, -2],
      inset: { color: "pale", margin: 1.6 },
    },
    {
      name: "thigh",
      bone: "upperLeg.L",
      shape: "loft",
      color: "mantle",
      corner: 0.4,
      rings: [
        { y: -12, w: 11, d: 12 },
        { y: -6, w: 12, d: 13 },
        { y: -1, w: 10, d: 11 },
      ],
    },
    {
      name: "stalk",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "mantle",
      corner: 0.4,
      rings: [
        { y: -13, w: 14, d: 15 },
        { y: -6, w: 11, d: 12 },
        { y: 2, w: 9, d: 9 },
      ],
    },
    { name: "stalkring", bone: "lowerLeg.L", shape: "ring", color: "sucker", axis: "y", r: 6.4, thick: 1, pos: [0, -6, 0], weld: "stalk" },
    {
      name: "footlimb",
      bone: "foot.L",
      shape: "tube",
      color: "pale",
      path: footPath,
      r: [3.4, 2.4, 1],
    },
    ...suckers("footsucker", "foot.L", footPath, 2, [0, 2.2, 0], "footlimb", 0.3, 0.8),
  ],
});
