import { Euler, Vector3 } from "three";
import { add, aim, defineMech, free, hull, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { nib } from "../parts/notary.ts";

// The helmet: a sallet, round in front, drawn out to a point over the nape.
const bowl = skin(
  (
    [
      // y, half width, front, back
      [7, 16.6, 4, -25],
      [11, 18, 9, -23.5],
      [17, 18.6, 14.5, -19.6],
      [23, 17.6, 15.4, -17],
      [28.4, 13.6, 12.6, -13.6],
      [32, 7.6, 7, -9],
      [33.4, 1.6, 1, -3],
    ] as const
  ).map(([y, w, f, b]): Vec3[] =>
    range(20, (i): Vec3 => {
      const a = (i / 20) * Math.PI * 2,
        s = Math.sin(a),
        c = Math.cos(a);
      return [c * w, y, s > 0 ? s * f : -(Math.abs(s) ** (y < 15 ? 1.35 : 1)) * -b];
    }),
  ),
);
const browNib = nib({
  spine: [
    [29.6, 8],
    [26, 14.6],
    [19.6, 18.4],
    [12, 19.6],
    [4.6, 19.4],
  ],
  half: 6.6,
  arch: 2,
  thick: 3,
  tail: 0.56,
  tip: 0.08,
  shoulder: 0.42,
});

// The quill behind the ear. Rows run up the shaft: [y, front vane, back vane, z of the shaft]. Two rows at one height make a notch.
const feather = (rows: [number, number, number, number][]) =>
  skin(
    rows.map(([y, f, b, z]): Vec3[] => [
      [0.9, y, z],
      [0.35, y - 1, z + f],
      [-0.9, y, z],
      [-0.35, y - 3, z - b],
    ]),
  );
const vane = feather([
  [5, 0.6, 0.6, 0],
  [8, 4.4, 6.4, -0.4],
  [17, 6, 10.4, -2],
  [18.4, 6, 6.4, -2.4],
  [26, 6, 10.4, -4.8],
]);
const vaneTip = feather([
  [24, 1.4, 2.4, -4.3],
  [27.4, 4, 6.4, -5.3],
  [36, 5, 8.4, -8],
  [44, 3, 5, -11.6],
  [50, 0.3, 0.3, -15.4],
]);

const cheekNib = nib({
  spine: [
    [13, -2.4],
    [3, 0],
    [-12.4, 0.4],
  ],
  half: 7,
  arch: 2.2,
  thick: 3.4,
  tail: 0.7,
  shoulder: 0.36,
});
const CHEEK: Vec3 = aim([0.4, 0.6, -0.7], [0.86, 0.1, 0.5]); // from the ear down and forward to the chin

const shoulderNib = nib({
  spine: [
    [14, -4],
    [6, 0],
    [-6, 0.6],
    [-20, 2.4],
  ],
  half: 10.8,
  arch: 4.4,
  thick: 2.6,
  tail: 0.72,
  tip: 0.05,
  shoulder: 0.32,
});
const underNib = nib({
  spine: [
    [4, -0.6],
    [-3, 0.6],
    [-15, -1.4],
  ],
  half: 7.6,
  arch: 2.6,
  thick: 2.4,
  tail: 0.7,
});
const skirtNib = nib({
  spine: [
    [3.4, 0],
    [-5, 1.2],
    [-16.4, 0.4],
  ],
  half: 6.6,
  arch: 2,
  thick: 2.2,
  tail: 0.78,
  shoulder: 0.3,
});
const tailNib = nib({
  spine: [
    [3.4, 0],
    [-9, 1.4],
    [-25, 5],
  ],
  half: 8.2,
  arch: 2.4,
  thick: 2.2,
  tail: 0.7,
  shoulder: 0.32,
});
const kneeNib = nib({
  spine: [
    [9, 0],
    [0, 2],
    [-10, 0],
  ],
  half: 6,
  arch: 2.4,
  thick: 2.4,
  tail: 0.6,
  shoulder: 0.42,
});

// Shoe: a broad nib laid flat on a sole, heel first.
const last = nib({
  spine: [
    [10.4, -3.4],
    [2, -2.4],
    [-9, -4.4],
    [-20, -6.2],
  ],
  half: 9,
  arch: 4.6,
  tail: 0.84,
  tip: 0.16,
  shoulder: 0.42,
});
const flat = ([x, y, z]: Vec3): Vec3 => [x, z, -y];
const shoe = (from: number, to: number, off: number) =>
  skin(
    range(from ? 5 : 11, (_, k): Vec3[] => {
      const t = from + (to - from) * k,
        arc = range(7, (_i, q) => flat(last.at(t, 2 * q - 1, off))),
        a = arc[0]!,
        b = arc[6]!;
      return [[a[0] - off, a[1], a[2]], ...arc.slice(1, 6), [b[0] + off, b[1], b[2]], [b[0] + off, -6.8, b[2]], [a[0] - off, -6.8, a[2]]];
    }),
  );
const sole = skin(
  range(12, (_, t): Vec3[] => {
    const a = flat(last.at(t, 1)),
      x = a[0] + 0.5,
      z = -10.9 + 31.6 * t;
    return [
      [-x, -8, z],
      [x, -8, z],
      [x, -6.2, z],
      [-x, -6.2, z],
    ];
  }),
);

// Greave: a trouser leg that flares over the shoe, with a crease down the front.
const greave = skin(
  (
    [
      // y, half width, front, back
      [2, 5.6, 6.4, -5],
      [-3, 6.8, 7.4, -7],
      [-9, 8, 7.6, -9.4],
      [-13.6, 9, 7.2, -11.6],
    ] as const
  ).map(([y, w, f, b]): Vec3[] => [
    [0, y, f + 1.4],
    [w * 0.55, y, f],
    [w * 0.95, y, f * 0.4],
    [w, y, b * 0.3],
    [w * 0.7, y, b * 0.86],
    [0, y - (y < -10 ? 1 : 0), b],
    [-w * 0.7, y, b * 0.86],
    [-w, y, b * 0.3],
    [-w * 0.95, y, f * 0.4],
    [-w * 0.55, y, f],
  ]),
);

const UP_OUT: Vec3 = aim([-0.8, -0.5, 0.28], [-0.35, 0.75, 0.65]); // tip up, out and a little back; face to the front

// Half a coat: it opens in front and is thick at the seam. Rows are [y, half width, front, back, how far round it opens in degrees].
const coat = skin(
  (
    [
      [0.6, 11.6, 10, 9.4, 46],
      [6, 15, 13.4, 11.6, 56],
      [12, 16.8, 15.4, 12.4, 70],
      [16, 15.8, 14, 11, 64],
      [18.6, 13, 10.4, 8.6, 50],
    ] as const
  ).map(([y, w, f, b, open]): Vec3[] => {
    const arc = range(10, (_, t): Vec3 => {
      const a = ((open - (open + 88) * t) * Math.PI) / 180,
        c = Math.cos(a),
        q = Math.sin(a);
      return [w * c ** 0.7, y, q > 0 ? f * q ** 0.8 : -b * (-q) ** 0.8];
    });
    return [...arc, ...arc.toReversed().map(([x, , z]): Vec3 => [x * 0.74, y, z * 0.74])];
  }),
);

const SCROLL: Vec3 = [11.4, -12.4, -6];
const ROLL: Vec3 = [24, 0, 30];
/** A step in the rolled paper's own directions, in the bone's. */
const RAD = Math.PI / 180;
const turn = (v: Vec3): Vec3 => new Vector3(...v).applyEuler(new Euler(ROLL[0] * RAD, ROLL[1] * RAD, ROLL[2] * RAD)).toArray();

export default defineMech({
  name: "rubric",
  title: "Rubric",
  concept:
    "A royal notary who became his own pen: he walks to the border, writes the treaty in red, and stands on it until everybody keeps it. Every plate is the nib of a fountain pen: broad shoulders, one slit, one sharp point.",
  palette: {
    vermilion: { color: "#b5160f", finish: "gloss" },
    ebonite: { color: "#17151c", finish: "gloss" },
    gold: { color: "#cf9732", finish: "metal" },
    ivory: "#ece2cb",
    dark: { color: "#141217", finish: "matte" },
    steel: { color: "#8d949e", finish: "metal" },
    glass: { color: "#123c63", finish: "gloss" },
    ink: { color: "#36c6ff", finish: "glow" },
  },
  theme: { main: "vermilion", second: "ebonite", accent: "gold" },
  omitFrame: ["neck"],
  slots: { "hand.R": "stylograph", "arm.L": "charter" },
  mounts: { "arm.L": { pos: [-1, -5, 8], rot: [20, -40, 0] } },
  skill: { move: "whirl", title: "Red line" },
  effects: [
    { play: "red-line", on: ["whirl@hit"], bone: "root", at: [0, 1, 0] },
    { play: "nib-fence", on: ["whirl@hit"], bone: "root", at: [0, 1.5, 0], toward: [0, 1, 0] },
  ],
  parts: [
    // ---- head ----
    { name: "bowl", bone: "head", shape: "free", color: "vermilion", mesh: free(bowl) },
    {
      name: "underhead",
      bone: "head",
      shape: "loft",
      color: "dark",
      corner: 0.4,
      rings: [
        { y: -1, w: 15, d: 17, z: -1 },
        { y: 5, w: 25, d: 24, z: -2 },
        { y: 15, w: 31, d: 26, z: -2 },
      ],
    },
    { name: "nosenib", bone: "head", shape: "free", color: "gold", mesh: free(browNib.body) },
    { name: "noseslit", bone: "head", shape: "free", color: "dark", mesh: free(browNib.slit(0.5, 1.1, 0.96, 0.5)) },
    { name: "nosehole", bone: "head", shape: "cyl", color: "dark", r: 1.7, h: 2.4, axis: "z", sides: 16, pos: browNib.at(0.48, 0, -0.5) },
    {
      name: "eye",
      weld: "underhead",
      bone: "head",
      shape: "free",
      color: "ink",
      pos: [7.6, 11.6, 11.2],
      rot: [0, 16, 0],
      mirror: true,
      mesh: free(
        hull([
          [-4.4, -1.6, 0],
          [-4, 0.6, 0],
          [4.2, 3.4, 0],
          [3.6, -0.6, 0],
          [0, -1.8, 1.4],
          [0, 1.4, 1.4],
        ]),
      ),
    },
    {
      name: "brow",
      bone: "head",
      shape: "free",
      color: "vermilion",
      mirror: true,
      mesh: free(
        hull([
          [2, 14.4, 18.6],
          [2, 20, 16.4],
          [2, 17, 8],
          [15.6, 18.4, 13.4],
          [16, 22, 10],
          [20.6, 21.6, 5],
          [21, 24.4, 2],
          [17, 18, 2],
        ]),
      ),
    },
    { name: "cheek", bone: "head", shape: "free", color: "vermilion", pos: [13.4, 6, 8.4], rot: CHEEK, mirror: true, mesh: free(cheekNib.body) },
    {
      name: "cheekslit",
      bone: "head",
      shape: "free",
      color: "gold",
      pos: [13.4, 6, 8.4],
      rot: CHEEK,
      mirror: true,
      mesh: free(cheekNib.slit(0.44, 1.1)),
    },
    {
      name: "jaw",
      bone: "head",
      shape: "free",
      color: "ebonite",
      mesh: free(
        hull([
          [-7.4, 6, 12],
          [7.4, 6, 12],
          [0, 5.6, 18],
          [-5, -1.2, 11],
          [5, -1.2, 11],
          [0, -1.4, 16.6],
          [-6, 3, 4],
          [6, 3, 4],
        ]),
      ),
    },
    {
      name: "napeline",
      note: "the back of the helmet is a nib as well",
      bone: "head",
      shape: "tube",
      color: "gold",
      r: [1, 1, 1, 0.8],
      path: [
        [0, 25.4, -15.6],
        [0, 21, -17.6],
        [0, 14, -21.4],
        [0, 7.2, -25],
      ],
    },
    { name: "napehole", bone: "head", shape: "ball", color: "dark", size: [5, 5, 3], pos: [0, 26.4, -14.8], rot: [32, 0, 0] },
    { name: "ear", bone: "head", shape: "cyl", color: "gold", r: 4.4, h: 4, axis: "x", sides: 18, pos: [18.4, 14, -3], mirror: true },
    { name: "earcore", bone: "head", shape: "cyl", color: "ebonite", r: 2.6, h: 5, axis: "x", sides: 18, pos: [18.6, 14, -3], mirror: true },
    { name: "plume", bone: "head", shape: "free", color: "ivory", pos: [-17.6, 8, -5], rot: [0, 76, 0], mesh: free(vane) },
    { name: "plumetip", bone: "head", shape: "free", color: "ivory", pos: [-17.6, 8, -5], rot: [0, 76, 0], mesh: free(vaneTip) },
    {
      name: "shaft",
      bone: "head",
      shape: "tube",
      color: "gold",
      r: [1.7, 1.5, 1.2, 0.9, 0.4],
      pos: [-17.6, 8, -5],
      rot: [0, 76, 0],
      path: [
        [0, -2, 2.4],
        [0, 9, -0.4],
        [0, 27, -5],
        [0, 41, -10.4],
        [0, 47, -13.4],
      ],
    },
    // ---- chest ----
    {
      name: "waistcoat",
      bone: "chest",
      shape: "loft",
      color: "ebonite",
      corner: 0.35,
      rings: [
        { y: -2, w: 14, d: 13 },
        { y: 6, w: 22, d: 19, z: 1 },
        { y: 13, w: 25, d: 21, z: 1 },
        { y: 17.4, w: 19, d: 16 },
      ],
    },
    { name: "coat", bone: "chest", shape: "free", color: "vermilion", mirror: true, mesh: free(coat) },
    {
      name: "bands",
      note: "the two white tabs a notary wears at the neck",
      bone: "chest",
      shape: "plate",
      color: "ivory",
      outline: [
        [-1.6, 3],
        [1.4, 3],
        [2.4, -2.8],
        [-1.6, -3.8],
      ],
      depth: 1.8,
      pos: [2.3, 14.4, 12],
      rot: [-8, 0, 8],
      mirror: true,
    },
    {
      name: "flourish",
      note: "one stroke of the pen",
      bone: "chest",
      shape: "tube",
      color: "gold",
      r: [0.4, 0.8, 1, 0.8, 0.8, 0.6],
      path: [
        [0.4, 0.6, 9.8],
        [3.6, 3.4, 10.8],
        [5.2, 7.4, 11.4],
        [3, 9.8, 12],
        [1.2, 7.8, 12],
        [3, 6.4, 11.6],
      ],
      mirror: true,
    },
    // ---- shoulders and arms ----
    { name: "shoulderpad", bone: "shoulder.L", shape: "ball", color: "ebonite", size: [12, 12, 14], pos: [4.2, -4.4, -0.6] },
    { name: "undernib", bone: "shoulder.L", shape: "free", color: "ebonite", pos: [10, -1, 0], rot: [0, 90, 12], mesh: free(underNib.body) },
    { name: "undernibrim", bone: "shoulder.L", shape: "free", color: "gold", pos: [10, -1, 0], rot: [0, 90, 12], mesh: free(underNib.rim(1.1, 0.4)) },
    { name: "epaulette", bone: "shoulder.L", shape: "free", color: "vermilion", pos: [10.5, 5.5, 0], rot: UP_OUT, mesh: free(shoulderNib.body) },
    {
      name: "epauletteslit",
      bone: "shoulder.L",
      shape: "free",
      color: "gold",
      pos: [10.5, 5.5, 0],
      rot: UP_OUT,
      mesh: free(shoulderNib.slit(0.42, 1.3, 0.97)),
    },
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "vermilion",
      corner: 0.35,
      rings: [
        { y: -11.4, w: 12.4, d: 12.4 },
        { y: -4, w: 11.4, d: 11.6 },
        { y: 0.5, w: 8.4, d: 9 },
      ],
    },
    { name: "cuff", bone: "foreArm.L", shape: "cyl", color: "gold", r: 6.8, h: 2, sides: 8, pos: [0, -10.6, 0] },
    // ---- hips ----
    { name: "belt", bone: "hips", shape: "box", color: "ebonite", size: [18, 5, 14], chamfer: 1.8, pos: [0, 2.6, 0] },
    {
      name: "buckle",
      bone: "hips",
      shape: "box",
      color: "gold",
      size: [7, 5.4, 3],
      chamfer: 1,
      pos: [0, 2.4, 7],
      inset: { color: "ebonite", margin: 1.2 },
    },
    { name: "crotch", bone: "hips", shape: "box", color: "ebonite", size: [8, 9, 12], taper: [1.3, 1], pos: [0, -3, 0] },
    { name: "skirt", bone: "skirtF.L", shape: "free", color: "vermilion", pos: [0.4, 0, 1.6], rot: [-14, 8, 4], mesh: free(skirtNib.body) },
    { name: "skirtslit", bone: "skirtF.L", shape: "free", color: "gold", pos: [0.4, 0, 1.6], rot: [-14, 8, 4], mesh: free(skirtNib.slit(0.4, 1.1)) },
    {
      name: "sideskirt",
      bone: "skirtS.L",
      shape: "free",
      color: "vermilion",
      pos: [2.6, 0.4, 0],
      rot: [0, 90, 14],
      mesh: free(put(skirtNib.body, [0, 0, 0], [0, 0, 0], [1.1, 1, 1])),
    },
    {
      name: "coattail",
      bone: "skirtB",
      shape: "free",
      color: "vermilion",
      pos: [6.4, 0, -1.4],
      rot: [18, 176, 6],
      mesh: free(tailNib.body),
      mirror: true,
    },
    {
      name: "coattailslit",
      bone: "skirtB",
      shape: "free",
      color: "gold",
      pos: [6.4, 0, -1.4],
      rot: [18, 176, 6],
      mesh: free(tailNib.slit(0.4, 1.2)),
      mirror: true,
    },
    // ---- legs ----
    {
      name: "breeches",
      bone: "upperLeg.L",
      shape: "loft",
      color: "ivory",
      corner: 0.4,
      rings: [
        { y: -12, w: 10.4, d: 11.4 },
        { y: -7, w: 13, d: 14 },
        { y: -1, w: 10, d: 11 },
      ],
    },
    { name: "greave", bone: "lowerLeg.L", shape: "free", color: "vermilion", mesh: free(greave) },
    {
      name: "knee",
      bone: "lowerLeg.L",
      shape: "free",
      color: "ebonite",
      pos: [0, 0.6, 7.4],
      rot: [-8, 0, 180],
      weld: "greave",
      mesh: free(kneeNib.body),
    },
    {
      name: "kneeslit",
      bone: "lowerLeg.L",
      shape: "free",
      color: "gold",
      pos: [0, 0.6, 7.4],
      rot: [-8, 0, 180],
      mesh: free(kneeNib.slit(0.46, 1.1)),
    },
    { name: "shoe", bone: "foot.L", shape: "free", color: "vermilion", pos: [0.5, 0, 0], mesh: free(shoe(0, 1, 0)) },
    { name: "toecap", bone: "foot.L", shape: "free", color: "gold", pos: [0.5, 0, 0], mesh: free(shoe(0.74, 1, 0.5)) },
    { name: "shoeslit", bone: "foot.L", shape: "free", color: "gold", pos: [0.5, 0, 0], rot: [-90, 0, 0], mesh: free(last.slit(0.44, 1.3, 0.8)) },
    { name: "sole", bone: "foot.L", shape: "free", color: "ebonite", pos: [0.5, 0, 0], mesh: free(sole) },
    // ---- back: the ink bottle and two rolled treaties ----
    {
      name: "bottle",
      bone: "back",
      shape: "loft",
      color: "glass",
      corner: 0.28,
      rings: [
        { y: -13, w: 23, d: 13, z: -5 },
        { y: -11, w: 25, d: 15, z: -6 },
        { y: 0, w: 25, d: 15, z: -6 },
        { y: 4.6, w: 12, d: 10, z: -5 },
      ],
    },
    {
      name: "level",
      note: "how much ink is left",
      bone: "back",
      shape: "loft",
      color: "ink",
      corner: 0.28,
      rings: [
        { y: -10.4, w: 25.8, d: 15.8, z: -6 },
        { y: -8, w: 25.8, d: 15.8, z: -6 },
      ],
    },
    {
      name: "label",
      bone: "back",
      shape: "plate",
      color: "gold",
      outline: [
        [-6, 4],
        [6, 4],
        [6, -2],
        [0, -4.6],
        [-6, -2],
      ],
      depth: 2,
      pos: [0, -3.4, -13.4],
      inset: { color: "ivory", margin: 1, face: "back" },
    },
    {
      name: "labelnib",
      bone: "back",
      shape: "plate",
      color: "vermilion",
      outline: [
        [-1.4, 3],
        [1.4, 3],
        [2.4, 0.8],
        [1, -1.4],
        [0, -3.4],
        [-1, -1.4],
        [-2.4, 0.8],
      ],
      depth: 1.4,
      pos: [0, -3, -14.6],
    },

    { name: "stopper", bone: "back", shape: "cyl", color: "ebonite", r: 6, h: 3.6, sides: 10, bevel: 0.8, pos: [0, 6.6, -6.4] },
    {
      name: "nozzle",
      bone: "back",
      shape: "lathe",
      color: "steel",
      profile: [
        [0, 3],
        [2.8, 3],
        [3, 0],
        [4.4, -5],
        [3.6, -5],
        [0, -2],
      ],
      pos: [6, -14, -6],
      rot: [16, 0, 0],
      mirror: true,
    },
    {
      name: "scrollrod",
      note: "only its knobs show",
      bone: "wing.L",
      shape: "cyl",
      color: "gold",
      r: 1.7,
      h: 38,
      sides: 12,
      pos: SCROLL,
      rot: ROLL,
    },
    { name: "scroll", bone: "wing.L", shape: "cyl", color: "ivory", r: 4.8, h: 31, sides: 18, pos: SCROLL, rot: ROLL },
    {
      name: "scrollturn",
      note: "the end of a roll of paper",
      bone: "wing.L",
      shape: "ring",
      color: "dark",
      r: 3.2,
      thick: 0.7,
      axis: "y",
      pos: add(SCROLL, turn([0, -15.5, 0])),
      rot: ROLL,
    },
    { name: "ribbon", bone: "wing.L", shape: "cyl", color: "vermilion", r: 5.7, h: 4, sides: 18, pos: SCROLL, rot: ROLL },
    { name: "scrollseal", bone: "wing.L", shape: "ball", color: "vermilion", size: [7, 7, 2.6], pos: add(SCROLL, turn([0, 0, -5.8])), rot: ROLL },
  ],
});
