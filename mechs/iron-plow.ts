import { aim, defineMech, free, range, skin } from "../src/forge.ts";
import type { Part, Vec3 } from "../src/forge.ts";

/*
  Both ends, drawn first. He never lies down: his chest looks ahead in all three forms.

     ROBOT                TRACTOR (tank)                 CROP DUSTER (ship)

      ____                 ____                             ____
     |cab |= roof         |cab |  stack                    |cab |==wing
     [####]               [####]_|_______                __[####]________
    (f)HOOD=o lamps      (fender)  HOOD  =o            \/=legs=  HOOD    =o|  propeller
     | |  | |             (  O  )=arms===) plow       tail         | arm = wheel leg
      legs                 legs under the cab

  hood and grille = chest           cab with roof = head        fenders over the big wheels = shoulders
  arms = the two loader arms        legs = gearbox, or tail     boots = hitch, or tailplane      rear flap = fin
*/

/** A fender: a piece of a wheel arch, `x` to `x + w`, round a wheel of radius `r`. Its top is `lift` over the joint. */
const arch = (x: number, w: number, r: number, thick: number, half: number, lift: number) => {
  const at = (deg: number, q: number, px: number): Vec3 => {
    const a = (deg * Math.PI) / 180;
    return [px, lift - r - thick + q * Math.cos(a), q * Math.sin(a)];
  };
  const cut = (px: number, grow: number) => [
    ...range(9, (_, t) => at(-half + 2 * half * t, r + thick - grow, px)),
    ...range(9, (_, t) => at(half - 2 * half * t, r + grow, px)),
  ];
  return skin([cut(x, 0.9), cut(x + 1, 0), cut(x + w - 1, 0), cut(x + w, 0.9)]);
};

/** Mud round a box of `w` by `d`: level at `low`, and splashed up as high as `tops` says, one after the other round the box. */
const splash = (w: number, d: number, low: number, tops: number[], lean = 1) => {
  const n = tops.length;
  const round = (k: number, y: number, grow: number): Vec3 => {
    const a = (k / n) * Math.PI * 2 + 0.2;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const out = 1 / Math.max(Math.abs(c), Math.abs(q), 0.8 * (Math.abs(c) + Math.abs(q)));
    return [c * out * (w / 2) * grow, y, q * out * (d / 2) * grow];
  };
  return skin([
    range(n, (k) => round(k, low, 1)),
    range(n, (k) => round(k, low + tops[k]! * 0.6, 1)),
    range(n, (k) => round(k, low + tops[k]!, lean)),
  ]);
};

export default defineMech({
  name: "iron-plow",
  title: "Iron Plow",
  concept:
    "An old green tractor that stands up at sundown. Its hood is his chest, its cab with the pale roof is his head, the fenders are his shoulders, the loader arms are his arms. The same hood leads the tractor and the crop duster.",
  palette: {
    field: "#1f6b3f",
    cream: "#f1e4c4",
    lamp: { color: "#ffb02e", finish: "glow" },
    rust: { color: "#a8502a", finish: "matte" },
    iron: { color: "#2b2f36", finish: "metal" },
    mud: { color: "#6b4a2f", finish: "matte" },
    steel: { color: "#9aa3ab", finish: "metal" },
    team: { color: "#2f7be0", finish: "gloss" },
  },
  omitFrame: ["neck", "core", "wingmount", "backplate", "footcore", "knee"],
  slots: {
    "hand.R": "night-share",
    shoulder: "diesel-stack",
    "tank-gun": "diesel-stack",
    "tank-wheel": "field-tyre",
    "tank-plate": "dozer-share",
    "ship-gun": "duster-prop",
    "ship-wing": "duster-wing",
  },
  mounts: {
    crest: false,
    "tank-wheel": { pos: [0, 0, 0] },
    "ship-gun": { pos: [0, 0, 19.6] },
    shoulder: { pos: [12.5, 8, -7] },
    "tank-gun": { pos: [0, 0, 44] },
  },
  modes: {
    tank: {
      turret: "gun", // the cab is where he sits, so only the gun on the hood turns
      bones: {
        hips: { pos: [0, -22, 2], rot: [0, 0, 0] },
        chest: { pos: [0, -6, 20], rot: [0, 0, 0], when: 0.02 },
        back: { pos: [0, 0, 0], rot: [0, 0, 0] },
        head: { pos: [0, -16, -40], rot: [0, 0, 0], when: 0.05, via: { pos: [0, 12, -26] } },
        "shoulder.L": { pos: [-10.5, -2, -40], rot: [0, 0, 0], when: 0.15 },
        "upperArm.L": { pos: [-16.6, -19, -6], rot: [-90, 0, 0], when: 0.2, via: { rot: [0, 0, 0] } },
        "foreArm.L": { pos: [0, 0, 0], rot: [0, 0, 0] },
        "hand.L": { pos: [0, 0, 0], rot: [0, 0, 0] },
        "upperLeg.L": { pos: [-2, 0, 0], rot: [90, 0, 0], when: 0.1 },
        "lowerLeg.L": { pos: [0, 0, 0], rot: [0, 0, 0] },
        "foot.L": { pos: [0, 0, 0], rot: [0, 180, 0], when: 0.3 },
        skirtB: { pos: [0, 0, 0], rot: [0, 0, 0] },
      },
    },
    ship: {
      nose: "head",
      bones: {
        hips: { pos: [0, 13, -24], rot: [0, 0, 0] },
        chest: { pos: [0, -15, 52], rot: [0, 0, 0], when: 0.02 },
        back: { pos: [0, 0, 0], rot: [0, 0, 0] },
        head: { pos: [0, -17, -39], rot: [0, 0, 0], when: 0.05, via: { pos: [0, 2, -19] } },
        "shoulder.L": { pos: [-6, -13, -15], rot: [0, 0, 0], when: 0.15 },
        "upperArm.L": { pos: [-16.6, -19, -23], rot: [-90, 0, 0], when: 0.2, via: { rot: [0, 0, 0] } },
        "foreArm.L": { pos: [0, 0, 0], rot: [0, 0, 0] },
        "hand.L": { pos: [0, 0, 0], rot: [0, 0, 0] },
        "upperLeg.L": { pos: [-4, 0, 0], rot: [90, 0, 0], when: 0.1 },
        "lowerLeg.L": { pos: [0, 0, 0], rot: [0, 0, 0] },
        "foot.L": { pos: [4, 0, 0], rot: aim([0, 0, -1], [1, 0, 0]), when: 0.22 },
        skirtB: { pos: [0, 5, -20], rot: aim([0, -1, 0], [1, 0, 0]), when: 0.25 },
        "wing.L": { rot: [0, 0, 0] },
      },
    },
  },
  effects: [
    // the two headlights of the hood: they look ahead in all three forms
    { play: "high-beam-cone", on: "always", bone: "chest", at: [11, 14, 17.4], toward: [0, -0.12, 1], mirror: true },
    { play: "boot-clods", on: ["walk", "run"], bone: "foot.L", at: [0.5, -7, -9], toward: [0, 1, -0.5], mirror: true },
    {
      play: "tyre-rooster",
      on: ["boost", "dodge-left", "dodge-right"],
      bone: "foot.L",
      at: [0.5, -6, -10],
      toward: [0, 0.6, -1],
      mirror: true,
      size: 0.8,
    },
    // the change: the hydraulics let go when he leaves the ground, the field flies up when he is back on it
    { play: "ram-hiss", on: ["to-tank@leap", "from-tank@leap", "to-ship@leap", "from-ship@leap"], bone: "hips", toward: [0, 1, 0] },
    { play: "chaff-ring", on: "land", at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "bolt-rattle", on: ["hit", "tank-hit"], bone: "chest", at: [0, 2, 18] },
    { play: "barn-wreck", on: "break" },
    { play: "harvest-home", on: ["victory"], at: [0, 1, 0], toward: [0, 1, 0] },
  ],
  parts: [
    // ---- The cab: his head
    {
      name: "jaw",
      bone: "head",
      shape: "loft",
      color: "field",
      corner: 0.16,
      rings: [
        { y: -0.4, w: 18, d: 21, z: 0 },
        { y: 5, w: 23, d: 28, z: 0.6 },
        { y: 11, w: 30, d: 29, z: 0.5 },
      ],
    },
    {
      name: "glass",
      bone: "head",
      shape: "loft",
      color: "iron",
      corner: 0.12,
      rings: [
        { y: 10.5, w: 27, d: 26 },
        { y: 23, w: 28.4, d: 27 },
      ],
    },
    {
      name: "post",
      bone: "head",
      shape: "box",
      color: "field",
      size: [4, 14, 4],
      chamfer: 0.8,
      pos: [13, 17, 12],
      mirror: true,
      copies: { n: 2, step: [0, 0, -24] },
    },
    {
      name: "roof",
      bone: "head",
      shape: "loft",
      color: "cream",
      corner: 0.2,
      rings: [
        { y: 22, w: 33, d: 35, z: 1.6 },
        { y: 24, w: 36, d: 39, z: 1.6 },
        { y: 28.4, w: 35, d: 37, z: 1.2 },
        { y: 31, w: 28, d: 29, z: 0 },
      ],
    },
    { name: "teamroof", bone: "head", shape: "box", color: "team", size: [18, 2, 18], chamfer: 0.7, pos: [0, 31, 0] },
    {
      name: "chip",
      bone: "head",
      shape: "plate",
      color: "rust",
      outline: [
        [-3, 1.4],
        [2.6, 1.8],
        [3.4, -0.4],
        [1, -1.8],
        [-0.6, -0.8],
        [-2.4, -1.6],
      ],
      depth: 1.2,
      bevel: 0,
      pos: [9.4, 24.6, 20.6],
      note: "here the paint is gone: a branch, a barn door",
    },
    {
      name: "chipside",
      bone: "head",
      shape: "plate",
      color: "rust",
      outline: [
        [-3.4, 1.2],
        [2, 1.8],
        [3.6, 0],
        [0.4, -1.4],
        [-2.6, -1.8],
      ],
      depth: 1.2,
      bevel: 0,
      pos: [-17.4, 26, -6],
      rot: [0, 90, 0],
    },
    { name: "brow", bone: "head", shape: "box", color: "field", size: [15, 5, 7], chamfer: 1, pos: [7, 21.4, 15.4], rot: [12, 0, 12], mirror: true },
    { name: "eyerim", bone: "head", shape: "cyl", color: "steel", axis: "z", r: 5.4, r2: 5.8, h: 4, sides: 20, pos: [6.9, 15.2, 14.2], mirror: true },
    { name: "eye", bone: "head", shape: "ball", color: "lamp", size: [9, 9, 4], pos: [6.9, 15.2, 15.8], mirror: true },
    {
      name: "moustache",
      bone: "head",
      shape: "tube",
      color: "cream",
      r: [2.7, 2.6, 2, 0.6],
      path: [
        [0.4, 9.6, 15.6],
        [5, 9.2, 17.4],
        [10, 6.6, 16.8],
        [14.4, 7.6, 13.6],
      ],
      mirror: true,
    },
    { name: "mouth", bone: "head", shape: "box", color: "iron", size: [13, 3, 3], chamfer: 0.6, pos: [0, 5.2, 14.6] },
    { name: "bumper", bone: "head", shape: "box", color: "steel", size: [18, 2.8, 3], chamfer: 0.8, pos: [0, 2, 15] },
    {
      name: "bumperbolt",
      bone: "head",
      shape: "cyl",
      color: "rust",
      axis: "z",
      r: 0.9,
      h: 1.4,
      sides: 6,
      pos: [-6.6, 2, 16.6],
      copies: { n: 4, step: [4.4, 0, 0] },
    },
    {
      name: "straw",
      bone: "head",
      shape: "tube",
      color: "cream",
      r: 0.6,
      path: [
        [5, 4.8, 15.4],
        [8.6, 3.8, 18.6],
        [12.6, 5, 19.6],
      ],
    },
    ...range(6, (i): Part<"lamp"> => {
      const [side, k] = [i % 2 ? 1 : -1, Math.floor(i / 2)];
      return {
        name: `grain${i}`,
        bone: "head",
        shape: "ball",
        color: "lamp",
        size: [1.5, 3, 1.5],
        pos: [12.4 + k * 1.7 + side * 0.7, 5.2 + k * 1.1 - side * 1.1, 19.6],
        rot: [0, 0, -57 - side * 34],
      };
    }),
    { name: "handle", bone: "head", shape: "box", color: "steel", size: [1.4, 1.6, 5], chamfer: 0.4, pos: [13.9, 8.6, 5], mirror: true },
    {
      name: "farmsign",
      bone: "head",
      shape: "cyl",
      color: "rust",
      axis: "z",
      r: 5.4,
      h: 2,
      sides: 3,
      pos: [0, 5.4, -14.4],
      note: "the slow vehicle triangle",
    },
    { name: "farmsignin", bone: "head", shape: "cyl", color: "lamp", axis: "z", r: 2.8, h: 1, sides: 3, pos: [0, 5.4, -15.6] },
    { name: "beacon", bone: "head", shape: "cyl", color: "lamp", r: 2, r2: 1.5, h: 4, sides: 12, bevel: 0.5, pos: [-12, 30.6, -13] },
    // ---- The hood: his chest. Lofts climb +y, so it is drawn standing and laid forward.
    {
      name: "hood",
      bone: "chest",
      shape: "loft",
      color: "field",
      corner: 0.18,
      pos: [0, 9.6, 0],
      rot: [90, 0, 0],
      rings: [
        { y: -10, w: 22, d: 19.5 },
        { y: 13, w: 21, d: 19 },
        { y: 16.4, w: 19, d: 17.4, z: 0.4 },
      ],
    },
    { name: "hoodstripe", bone: "chest", shape: "box", color: "cream", size: [8, 1.6, 25], chamfer: 0.5, pos: [0, 19.2, 1.6] },
    { name: "grille", bone: "chest", shape: "box", color: "iron", size: [15, 14, 2], chamfer: 0.6, pos: [0, 8.8, 16.6] },
    {
      name: "bar",
      bone: "chest",
      shape: "box",
      color: "steel",
      size: [1.3, 13, 1.4],
      chamfer: 0.3,
      pos: [-5.6, 8.8, 17.8],
      copies: { n: 5, step: [2.8, 0, 0] },
    },
    { name: "lampcan", bone: "chest", shape: "cyl", color: "steel", axis: "z", r: 3.4, r2: 4.7, h: 5, sides: 20, pos: [11, 14, 13], mirror: true },
    { name: "headlight", bone: "chest", shape: "ball", color: "lamp", size: [8, 8, 3.6], pos: [11, 14, 15.4], mirror: true },
    { name: "sump", bone: "chest", shape: "box", color: "iron", size: [17, 5, 18], chamfer: 1.4, pos: [0, -0.2, 0] },
    {
      name: "louvre",
      bone: "chest",
      shape: "box",
      color: "iron",
      size: [2, 7, 1.8],
      chamfer: 0.4,
      pos: [10.2, 10, 6],
      copies: { n: 4, step: [0, 0, -3.8] },
      mirror: true,
    },
    { name: "cap", bone: "chest", shape: "cyl", color: "steel", r: 2.2, r2: 1.6, h: 3.4, sides: 12, bevel: 0.5, pos: [0, 20, 13.6] },
    { name: "wornedge", bone: "chest", shape: "box", color: "rust", size: [3, 1.6, 22], chamfer: 0.4, pos: [9.6, 0.6, 1], mirror: true },
    {
      name: "lip",
      bone: "chest",
      shape: "box",
      color: "field",
      size: [15, 2.6, 7],
      taper: [0.8, 0.8],
      chamfer: 0.6,
      pos: [0, 18.2, 17.8],
      note: "a cap brim over the grille. The propeller hangs from it",
    },
    {
      name: "patch",
      bone: "chest",
      shape: "box",
      color: "rust",
      size: [5, 1.2, 7],
      chamfer: 0.3,
      pos: [6.8, 19, -4],
      rot: [0, 14, 0],
      note: "an old hole, mended in the barn",
    },
    {
      name: "patchbolt",
      bone: "chest",
      shape: "cyl",
      color: "steel",
      r: 0.6,
      h: 1.8,
      sides: 6,
      pos: [5.6, 19.2, -6.6],
      copies: { n: 2, step: [2.6, 0, 5] },
    },
    // ---- The engine room: his back. It makes the hood long.
    { name: "engine", bone: "back", shape: "box", color: "field", size: [22, 18, 13], chamfer: 1.6, pos: [0, -1.6, -6.4] },
    {
      name: "backvent",
      bone: "back",
      shape: "box",
      color: "iron",
      size: [14, 1.8, 2],
      chamfer: 0.4,
      pos: [0, -7, -12.8],
      copies: { n: 4, step: [0, 3.6, 0] },
    },
    // ---- Fenders, and the loader arms
    { name: "fender", bone: "shoulder.L", shape: "free", color: "field", mesh: free(arch(-0.6, 21, 17, 3.8, 55, 10.6)) },
    { name: "fendertop", bone: "shoulder.L", shape: "free", color: "cream", mesh: free(arch(0, 17.4, 18, 3.8, 38, 11.6)) },
    { name: "socket", bone: "shoulder.L", shape: "cyl", color: "iron", axis: "x", r: 7.8, h: 16, sides: 18, bevel: 1, pos: [6, 0, 0] },
    { name: "ram", bone: "upperArm.L", shape: "cyl", color: "steel", r: 3.4, h: 10, sides: 14, pos: [0, -5, 0] },
    { name: "cuff", bone: "foreArm.L", shape: "box", color: "field", size: [12.6, 15, 13], taper: [0.86, 0.86], chamfer: 1.8, pos: [0, -5, -1] },
    { name: "cuffband", bone: "foreArm.L", shape: "box", color: "steel", size: [13.6, 2.6, 14], chamfer: 0.6, pos: [0, -10, 0] },
    {
      name: "cuffbolt",
      bone: "foreArm.L",
      shape: "cyl",
      color: "rust",
      axis: "x",
      r: 1.2,
      h: 1.6,
      sides: 6,
      pos: [6.6, -10, -4.4],
      copies: { n: 3, step: [0, 0, 4.4] },
    },
    {
      name: "hose",
      bone: "foreArm.L",
      shape: "tube",
      color: "iron",
      r: 1,
      path: [
        [2, 2, 3],
        [3, 0, 6.6],
        [3, -5, 7],
        [2, -9, 5.4],
      ],
    },
    { name: "cuffplate", bone: "foreArm.L", shape: "box", color: "cream", size: [2, 6, 8], chamfer: 0.6, pos: [5.6, -3, 0], rot: [0, 0, 3.4] },
    // ---- Waist
    {
      name: "flap",
      bone: "skirtF.L",
      shape: "box",
      color: "field",
      size: [10, 10, 3],
      taper: [1.1, 1],
      chamfer: 0.8,
      pos: [2, -3, 1.4],
      inset: { color: "iron", margin: 2.2 },
    },
    { name: "belt", bone: "hips", shape: "box", color: "iron", size: [29, 8, 17], chamfer: 1.6, pos: [0, 1, 0] },
    {
      name: "axle",
      bone: "hips",
      shape: "box",
      color: "iron",
      size: [28.6, 9, 9],
      chamfer: 1,
      pos: [0, -7, 0],
      note: "the back wheels plug in here",
    },
    { name: "bow", bone: "hips", shape: "box", color: "field", size: [10, 9, 15], taper: [1.4, 1.1], chamfer: 1.4, pos: [0, -5, 0] },
    { name: "dial", bone: "hips", shape: "cyl", color: "steel", axis: "z", r: 5, h: 3, sides: 20, bevel: 0.6, pos: [0, 0.6, 8] },
    { name: "dialface", bone: "hips", shape: "cyl", color: "cream", axis: "z", r: 3.8, h: 1, sides: 20, pos: [0, 0.6, 9.6] },
    {
      name: "needle",
      bone: "hips",
      shape: "box",
      color: "rust",
      size: [0.9, 4, 0.8],
      chamfer: 0.2,
      pos: [0.9, 1.6, 10.2],
      rot: [0, 0, -32],
      note: "in the red",
    },
    { name: "beltbolt", bone: "hips", shape: "cyl", color: "steel", axis: "z", r: 1.1, h: 1.4, sides: 6, pos: [10.6, 1, 8.6], mirror: true },
    {
      name: "fin",
      bone: "skirtB",
      shape: "plate",
      color: "field",
      outline: [
        [-10, 3],
        [10, 3],
        [8, -15],
        [-3, -15],
      ],
      depth: 3,
      pos: [0, 0, -1.6],
      inset: { color: "cream", margin: 2.4, face: "both" },
    },
    // ---- Legs: the gearbox of the tractor, the tail of the plane
    { name: "thigh", bone: "upperLeg.L", shape: "box", color: "field", size: [13, 12, 14], chamfer: 2, pos: [0, -6.4, 0] },
    { name: "shin", bone: "lowerLeg.L", shape: "box", color: "field", size: [15.4, 14, 17], taper: [0.84, 0.84], chamfer: 2, pos: [0, -6.6, 0] },
    {
      name: "shinmud",
      bone: "lowerLeg.L",
      shape: "free",
      color: "mud",
      mesh: free(splash(16.2, 17.8, -13.8, [4, 7, 3.4, 5.4, 2.6, 6, 8.6, 4.4, 5.8, 2.8, 5, 7.6, 3.2, 4.6], 0.95)),
    },
    { name: "kneetyre", bone: "lowerLeg.L", shape: "ring", color: "iron", r: 5, thick: 3, pos: [1, 0, 7.6] },
    { name: "kneerim", bone: "lowerLeg.L", shape: "cyl", color: "rust", axis: "z", r: 4.6, h: 3, sides: 16, pos: [1, 0, 7.2] },
    { name: "kneehub", bone: "lowerLeg.L", shape: "cyl", color: "cream", axis: "z", r: 2.2, h: 4.4, sides: 12, bevel: 0.5, pos: [1, 0, 7.6] },
    { name: "boot", bone: "foot.L", shape: "box", color: "iron", size: [17, 7, 27], taper: [0.88, 0.84], chamfer: 1.6, pos: [-0.6, -4.5, 3] },
    { name: "gaiter", bone: "foot.L", shape: "box", color: "field", size: [12, 6, 13], taper: [0.86, 0.86], chamfer: 1.4, pos: [0, 1, -1] },
    {
      name: "bootmud",
      bone: "foot.L",
      shape: "free",
      color: "mud",
      pos: [0.5, 0, 3],
      mesh: free(splash(17.8, 27.8, -7.6, [2, 3.6, 1.8, 3, 4.4, 2, 3.4, 1.6, 2.6, 4, 2.2, 3.2], 0.95)),
    },
    { name: "toecap", bone: "foot.L", shape: "box", color: "cream", size: [15.4, 5, 10], taper: [0.86, 0.8], chamfer: 1.4, pos: [0.5, -1.6, 10.4] },
  ],
});
