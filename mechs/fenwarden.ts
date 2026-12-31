import { SphereGeometry, TorusGeometry } from "three";
import { aim, defineMech, each, free, group, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { along, cord, horn, leaf, lobe, plate, teeth, tooth } from "../parts/flytrap.ts";
import type { Surf } from "../parts/flytrap.ts";

const whole = { u: [-1, 1] as [number, number], nu: 5, nv: 8 };

// Head: a trap seen from the front, half open. The upper lobe is the helmet, the lower one the jaw.
const RX = 19.5;
const brow = lobe({ rx: RX, ry: 18.5, rz: 17.5, from: 196, to: (u) => 25 + 24 * Math.abs(u) ** 0.8, full: 0.5, peak: 1.5 });
const jaw = lobe({ rx: RX, ry: 16, rz: 17.5, from: 194, to: () => 326, full: 0.5, peak: 1.7 });

// Shoulder: a trap that bites outward and forward.
const biteUp = lobe({ rx: 14.5, ry: 12.5, rz: 12, from: 185, to: () => 46, flare: 0.3, peak: 1.4 });
const biteLow = lobe({ rx: 13, ry: 11, rz: 11, from: 183, to: () => 322, flare: 0.12, peak: 1.5 });
const BITE: Vec3 = [0, 62, 14];
const bitePos: Vec3 = [8.5, 1.5, 0];

// Chest: a trap that is shut. Its hinge is the spine, its teeth lock over what it swallowed.
// It is drawn upright: u runs up the seam. The seam gapes at the top, and the whole thing is pinched in at the waist.
const rib = (side: 1 | -1): Surf => {
  const half = lobe({ rx: 11, ry: 15, rz: 11, from: 170, to: (u) => 25 + 14 * u, full: 0.26 });
  return (u, v, off = 0) => {
    const [y, x, z] = half(u, v, off),
      k = 0.88 + 0.03 * y;
    return [side * x * k, y, z * (0.96 + 0.012 * y)];
  };
};
// Long leaf blades: the rosette behind the head and the ones that sweep over the shoulders.
const blade = (w: number, l: number, curve: number) => plate(leaf({ w, l, fold: w * 0.4, curve, root: 0.5 }), { ...whole, off: [0, -1.5] });
const bladeRib = (w: number, l: number, curve: number) =>
  plate(leaf({ w, l, fold: w * 0.4, curve, root: 0.5 }), { u: [-0.13, 0.13], v: [0, 0.88], off: [0.5, -0.6], nu: 3, nv: 9 });
const JET = aim([0, 0.44, -0.9], [0.34, -0.85, -0.42]); // the two pitchers pour their fire down and back
const FAN: { at: Vec3; to: Vec3; w: number; l: number }[] = [
  { at: [3, 24, -13], to: [0.1, 1, -0.2], w: 5.6, l: 35 },
  { at: [-6, 23, -13], to: [-0.42, 1, -0.32], w: 5, l: 27 },
  { at: [11, 21, -12], to: [0.72, 1, -0.38], w: 4.8, l: 25 },
  { at: [-12, 16, -12], to: [-1, 0.72, -0.6], w: 4.4, l: 20 },
];

const frontLeaf = leaf({ w: 6, l: 17, fold: 1.8, curve: 1.5, root: 0.7 });
const sideLeaf = leaf({ w: 8, l: 20, fold: 2.6, curve: 2, root: 0.7 });
const tail = leaf({ w: 6.5, l: 30, fold: 2.4, curve: 5, root: 0.6 });
const shinLeaf = leaf({ w: 9, l: 26, fold: 5, curve: 0.5, root: 0.12 });

// Boot: a broad leaf, folded over the foot, with a flat sole.
const boot = (from: number, to: number, off: number) =>
  skin(
    range(9, (_, k): Vec3[] => {
      const t = from + (to - from) * k,
        z = -10 + 27 * t,
        w = off + 8.4 * Math.max(0.16, t < 0.5 ? 0.8 + 0.4 * t : Math.cos((t - 0.5) * Math.PI) ** 0.6),
        top = off + 1 - 6 * t ** 1.8;
      return [
        [w * 0.92, -7.6, z],
        [w, -5, z],
        [w * 0.45, top - 0.6, z],
        [0, top + 0.8, z],
        [-w * 0.45, top - 0.6, z],
        [-w, -5, z],
        [-w * 0.92, -7.6, z],
      ];
    }),
  );

export default defineMech({
  name: "fenwarden",
  title: "Fenwarden",
  concept:
    "A Venus flytrap that got tired of waiting: it walks the edge of the marsh and bites whatever comes to hurt the small things living there. Every plate is a leaf lobe with a row of teeth, and its one white flower stands high above them so that no friend gets bitten.",
  palette: {
    leaf: { color: "#7d9606", finish: "gloss" },
    flesh: { color: "#a30f3c", finish: "armor" },
    ivory: "#f6ecd0",
    vein: { color: "#475806", finish: "armor" },
    bog: { color: "#2b1526", finish: "armor" },
    ink: { color: "#150910", finish: "matte" },
    frame: { color: "#352b3a", finish: "frame" },
    dew: { color: "#7df3ff", finish: "glow" },
    steel: { color: "#a9a4b4", finish: "metal" },
  },
  theme: { main: "leaf", second: "flesh", accent: "ivory" },
  omitFrame: ["neck"],
  slots: { "hand.R": "pitcher-cannon", "arm.L": "trapdoor", hip: "seedpod" },
  mounts: { "arm.L": { pos: [0, -4, 5], rot: [22, -40, 0] }, hip: { pos: [5, -5, 7] } },
  effects: [
    // the big one: `launch`. The ground ahead turns to bog, and a mouth as tall as he is snaps shut over it.
    { play: "maw-bog", on: ["launch"], at: [0, 1, 125], toward: [0, 1, 0] },
    { play: "swamp-maw", on: ["launch"], at: [0, 62, 125] },
    // alive while he stands, guards and walks
    { play: "marsh-life", on: ["idle", "guard", "walk"], at: [0, 55, 0] },
    { play: "bog-mist", on: "always", at: [0, 6, 0], toward: [0, 1, 0] },
    { play: "bog-wade", on: "always", bone: "hips", at: [0, -30, 0], toward: [0, 1, 0] },
    {
      play: "bog-step",
      on: ["jump@land", "dodge-left", "dodge-right", "walk", "run"],
      bone: "foot.L",
      at: [0, -6, 2],
      toward: [0, 1, 0],
      mirror: true,
    },
    { play: "bog-step", on: "land", size: 1.8 },
    { play: "leaf-flinch", on: ["hit"], bone: "chest", at: [0, 8, 9] },
    { play: "bog-break", on: "break" },
    { play: "wilt", on: ["shutdown"], at: [0, 62, 0], toward: [0, 1, 0] },
    { play: "bloom", on: ["victory"], at: [0, 92, 0], toward: [0, 1, 0] },
  ],
  parts: [
    // head
    { name: "gullet", bone: "head", shape: "ball", color: "ink", size: [34, 28, 26], pos: [0, 15, -2.6] },
    { name: "helmet", bone: "head", shape: "free", color: "leaf", pos: [0, 15, 0], mesh: free(plate(brow)) },
    {
      name: "palate",
      bone: "head",
      shape: "free",
      color: "flesh",
      pos: [0, 15, 0],
      mesh: free(plate(brow, { u: [-0.95, 0.95], v: [0.5, 0.985], off: [-1.5, -3.4] })),
    },
    { name: "jaw", bone: "head", shape: "free", color: "leaf", pos: [0, 15, 0], mesh: free(plate(jaw)) },
    {
      name: "gum",
      bone: "head",
      shape: "free",
      color: "flesh",
      pos: [0, 15, 0],
      mesh: free(plate(jaw, { u: [-0.95, 0.95], v: [0.4, 0.985], off: [-1.5, -4] })),
    },
    {
      name: "crown",
      bone: "head",
      shape: "free",
      color: "ivory",
      pos: [0, 15, 0],
      mesh: free(teeth(brow, along(9, 0.88), { long: (u) => 7.5 + 4 * Math.abs(u), r: 1.5, lean: 104, spread: 0.9, bend: 1.5 })),
    },
    {
      name: "fangs",
      bone: "head",
      shape: "free",
      color: "ivory",
      pos: [0, 15, 0],
      mesh: free(teeth(jaw, along(8, 0.78), { long: () => 6, r: 1.3, lean: 24, spread: 0.2, bend: 0.5 })),
    },
    {
      name: "headvein",
      bone: "head",
      shape: "free",
      color: "vein",
      pos: [0, 15, 0],
      mesh: free(
        group(...[-0.52, 0, 0.52].map((u) => plate(brow, { u: [u - 0.03, u + 0.03], v: [0.02, 0.98], off: [0.5, -0.8], nu: u ? 2 : 3, nv: 10 }))),
      ),
    },
    {
      name: "hinge",
      bone: "head",
      shape: "free",
      color: "vein",
      pos: [0, 15, 0],
      mesh: free(
        cord(
          brow,
          range(7, (_, t): [number, number] => [-0.96 + 1.92 * t, 0]),
          1.3,
          0,
          4,
        ),
      ),
    },
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "dew",
      outline: [
        [-4.2, -1.2],
        [-1, -2.6],
        [3.4, -1.6],
        [4.8, 2.6],
        [1, 1.8],
      ],
      depth: 2,
      bevel: 0.4,
      pos: [7, 14.6, 10.6],
      rot: [0, 18, 4],
      weld: "gullet",
      mirror: true,
    },
    ...each(FAN, ({ at, to, w, l }, i) => ({
      name: `rosette${i}`,
      bone: "head",
      shape: "free",
      color: "leaf",
      pos: at,
      rot: aim([-to[0], -to[1], -to[2]], [0, 0.3, 1]),
      mesh: free([{ geometry: blade(w, l, -5) }, { geometry: bladeRib(w, l, -5), color: "flesh" }]),
    })),
    // chest
    {
      name: "core",
      bone: "chest",
      shape: "loft",
      color: "bog",
      corner: 0.35,
      rings: [
        { y: -4, w: 15, d: 13 },
        { y: 5, w: 18, d: 14 },
        { y: 13, w: 20, d: 14 },
        { y: 18, w: 15, d: 11 },
      ],
    },
    { name: "swallowed", bone: "chest", shape: "ball", color: "dew", size: [7, 11, 6], pos: [0, 9, 6.6] },
    {
      name: "ribs",
      bone: "chest",
      shape: "free",
      color: "leaf",
      pos: [0, 7.6, 1.5],
      mesh: free(group(plate(rib(1), { off: [0, -2.4] }), plate(rib(-1), { off: [0, -2.4] }))),
    },
    {
      name: "lock",
      note: "the teeth of a shut trap lock like fingers",
      bone: "chest",
      shape: "free",
      color: "ivory",
      pos: [0, 7.6, 1.5],
      mesh: free(
        group(
          teeth(rib(1), [-0.55, 0, 0.5], { long: (u) => 9 + 3 * u, r: 1.6, lean: 14, bend: -0.6 }),
          teeth(rib(-1), [-0.28, 0.26, 0.74], { long: (u) => 9 + 3 * u, r: 1.6, lean: 14, bend: -0.6 }),
        ),
      ),
    },
    {
      name: "collar",
      bone: "chest",
      shape: "free",
      color: "flesh",
      pos: [12, 16.4, 8],
      rot: aim([1, 1.25, -0.3], [0.2, 0.2, 1]),
      mirror: true,
      mesh: free(blade(4.4, 17, 0)),
    },
    // pack
    {
      name: "bulb",
      bone: "back",
      shape: "loft",
      color: "bog",
      corner: 0.35,
      rings: [
        { y: -13, w: 10, d: 7, z: -3 },
        { y: -5, w: 19, d: 12, z: -4 },
        { y: 4, w: 16, d: 11, z: -4 },
        { y: 8, w: 9, d: 7, z: -3 },
      ],
    },
    {
      name: "pitcher",
      bone: "wing.L",
      shape: "free",
      color: "leaf",
      pos: [3, -3, -6],
      rot: JET,
      mesh: free([
        {
          geometry: horn([
            [0, -12, 1],
            [0, -8, 3.4],
            [0, 0, 4.6],
            [0, 9, 5.4],
            [0, 15, 7.4],
            [0, 13.6, 6],
            [0, 8, 4.4],
          ]),
        },
        { geometry: put(new TorusGeometry(7, 1.3, 6, 14), [0, 0, 15]), color: "flesh" },
        { geometry: put(new SphereGeometry(5, 10, 6), [0, 0, 10.6]), color: "dew" },
      ]),
    },
    {
      name: "pitcherhood",
      bone: "wing.L",
      shape: "free",
      color: "flesh",
      pos: [3, -3, -6],
      rot: JET,
      mesh: free(put(blade(5.6, 12, 3), [0, 4.6, 10], aim([0, -0.6, -1], [0, 1, 0]))),
    },
    {
      name: "stem",
      bone: "wing.L",
      shape: "tube",
      color: "bog",
      r: 2.4,
      path: [
        [-5, -2, 0],
        [-1, 1, -3],
        [2, 0, -5],
      ],
    },
    { name: "packleaf", bone: "back", shape: "free", color: "leaf", pos: [0, 9, -8.6], rot: [8, 180, 0], mesh: free(blade(7.6, 24, -1)) },
    { name: "packrib", bone: "back", shape: "free", color: "flesh", pos: [0, 9, -8.6], rot: [8, 180, 0], mesh: free(bladeRib(7.6, 24, -1)) },
    // shoulders
    {
      name: "wingleaf",
      pos: [1, 0, 0],
      bone: "shoulder.L",
      shape: "free",
      color: "leaf",
      mesh: free(
        group(
          put(blade(6, 25, -4), [3.4, 9, 3], aim([-1, -0.62, 0], [0, 0.3, 1])),
          put(blade(5.2, 23, -4), [3.4, 9, -6], aim([-1, -0.62, 0.34], [0, 0.4, 1])),
        ),
      ),
    },
    { name: "bite", bone: "shoulder.L", shape: "free", color: "leaf", pos: bitePos, rot: BITE, mesh: free(plate(biteUp)) },
    {
      name: "bitelining",
      bone: "shoulder.L",
      shape: "free",
      color: "flesh",
      pos: bitePos,
      rot: BITE,
      mesh: free(plate(biteUp, { u: [-0.92, 0.92], v: [0, 0.97], off: [-1.5, -2.8] })),
    },
    { name: "chop", bone: "shoulder.L", shape: "free", color: "leaf", pos: bitePos, rot: BITE, mesh: free(plate(biteLow)) },
    {
      name: "choplining",
      bone: "shoulder.L",
      shape: "free",
      color: "flesh",
      pos: bitePos,
      rot: BITE,
      mesh: free(plate(biteLow, { u: [-0.92, 0.92], v: [0, 0.97], off: [-1.5, -2.8] })),
    },
    {
      name: "biteteeth",
      bone: "shoulder.L",
      shape: "free",
      color: "ivory",
      pos: bitePos,
      rot: BITE,
      mesh: free(
        group(
          teeth(biteUp, along(5, 0.8), { long: () => 8, r: 1.6, lean: 40, spread: 0.6, bend: -1 }),
          teeth(biteLow, along(4, 0.66), { long: () => 6.6, r: 1.5, lean: 30, spread: 0.5, bend: -1 }),
        ),
      ),
    },
    // arms
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "bog",
      corner: 0.35,
      rings: [
        { y: -11.5, w: 13, d: 13.4 },
        { y: -5, w: 10.4, d: 11 },
        { y: 0.5, w: 8, d: 9 },
      ],
    },
    { name: "cuff", bone: "foreArm.L", shape: "box", color: "flesh", size: [11.4, 2.4, 11.8], chamfer: 1, pos: [0, -11.8, 0] },
    { name: "armleaf", bone: "foreArm.L", shape: "free", color: "leaf", pos: [4.6, 3.6, 0], rot: [0, 90, 8], mesh: free(blade(6.6, 17, 1.4)) },
    // waist
    { name: "belt", bone: "hips", shape: "box", color: "bog", size: [19, 5, 14], chamfer: 1.8, pos: [0, 2.4, 0] },
    {
      name: "crotch",
      bone: "hips",
      shape: "free",
      color: "flesh",
      pos: [0, 2, 5.6],
      mesh: free(plate(leaf({ w: 4.6, l: 12, fold: 2.4, root: 0.8 }), { ...whole, off: [0, -5] })),
    },
    {
      name: "frontleaf",
      bone: "skirtF.L",
      shape: "free",
      color: "leaf",
      pos: [0.6, 2.6, 0.6],
      rot: [-14, 10, 5],
      mesh: free(plate(frontLeaf, whole)),
    },
    {
      name: "frontrib",
      bone: "skirtF.L",
      shape: "free",
      color: "vein",
      pos: [0.6, 2.6, 0.6],
      rot: [-14, 10, 5],
      mesh: free(plate(frontLeaf, { u: [-0.12, 0.12], v: [0, 0.9], off: [0.6, -0.6], nu: 3, nv: 9 })),
    },
    { name: "sideleaf", bone: "skirtS.L", shape: "free", color: "leaf", pos: [2.1, 3, 0], rot: [0, 90, 14], mesh: free(plate(sideLeaf, whole)) },
    {
      name: "siderib",
      bone: "skirtS.L",
      shape: "free",
      color: "vein",
      pos: [2.1, 3, 0],
      rot: [0, 90, 14],
      mesh: free(plate(sideLeaf, { u: [-0.12, 0.12], v: [0, 0.9], off: [0.6, -0.6], nu: 3, nv: 9 })),
    },
    { name: "tail", bone: "skirtB", shape: "free", color: "leaf", pos: [6, 3, -1], rot: [14, 180, -8], mesh: free(plate(tail, whole)), mirror: true },
    // legs
    {
      name: "thigh",
      bone: "upperLeg.L",
      shape: "loft",
      color: "bog",
      corner: 0.4,
      rings: [
        { y: -12, w: 10.4, d: 11 },
        { y: -7, w: 13, d: 13.6 },
        { y: -1, w: 10, d: 11 },
      ],
    },
    {
      name: "calf",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "bog",
      corner: 0.35,
      rings: [
        { y: -13, w: 15, d: 15, z: -1 },
        { y: -5, w: 13, d: 14, z: -0.6 },
        { y: 1.5, w: 10, d: 10 },
      ],
    },
    {
      name: "shinleaf",
      bone: "lowerLeg.L",
      shape: "free",
      color: "leaf",
      pos: [0, 10, 5.4],
      mesh: free(plate(shinLeaf, { ...whole, off: [0, -2.4] })),
    },
    {
      name: "shinrib",
      bone: "lowerLeg.L",
      shape: "free",
      color: "flesh",
      pos: [0, 10, 5.4],
      mesh: free(plate(shinLeaf, { u: [-0.12, 0.12], v: [0.04, 0.86], off: [0.6, -0.8], nu: 3, nv: 8 })),
    },
    { name: "boot", bone: "foot.L", shape: "free", color: "bog", pos: [0.5, 0, 0], mesh: free(boot(0, 1, 0)) },
    { name: "sole", bone: "foot.L", shape: "box", color: "flesh", size: [15, 1.6, 19], chamfer: 0.5, pos: [0.5, -7.2, -0.6] },
    {
      name: "toes",
      bone: "foot.L",
      shape: "free",
      color: "ivory",
      pos: [0.5, 0, 0],
      mesh: free(group(...[-1, 0, 1].map((i) => tooth([i * 4.4, -5.6, 14 - Math.abs(i) * 3], [i * 0.35, -0.1, 1], [0, -0.8, 0], 5.6, 1.8)))),
    },
  ],
});
