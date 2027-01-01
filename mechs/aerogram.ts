import { aim, cut, defineMech, free, hull, inlay, lerp, put, range } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

// Everything here is folded from flat triangles, so nearly every form is a hull round a few corners.
const both = (list: readonly Vec3[]): Vec3[] => list.flatMap(([x, y, z]): Vec3[] => (x === 0 ? [[x, y, z]] : [[x, y, z], [-x, y, z]])); // prettier-ignore

// ---- the paper hat. Lying down it is the nose of the dart.
const hat = hull(both([[0, 44, -5], [22, 16, 0], [0, 12.5, 16], [0, 15, -13], [10, 15, -8.4]])); // prettier-ignore
const brim = hull(both([[26.6, 21, 1.6], [0, 19.4, 15], [0, 19, -12], [21, 13.4, 0], [0, 10.6, 18], [0, 14, -14.4], [14, 14, 8.4], [11, 14, -10.6]])); // prettier-ignore

// ---- one half of the dart: a flat sheet, `u` out from the fold along the back, `y` up. -z is its upper side on the ship.
const HEM: Vec3 = [1, 0, -2.4];
const LEAN = 27; // how far the cape is swept back on the robot; the fold opens by exactly this much
const DIHEDRAL = -0.07;
const lead = (y: number) => lerp(4, 44, (20 - y) / 66); // the leading edge
const sheetOf = (points: readonly Vec2[], from: number, to: number) =>
  put(hull(points.flatMap(([u, y]): Vec3[] => [[u, y, DIHEDRAL * u + from], [u, y, DIHEDRAL * u + to]])), HEM, [0, LEAN, 0]); // prettier-ignore
const hem = (t: number, up: number): Vec2 => [lerp(0, 44, t), lerp(-31, -46, t) + up];

const vane = (r: number): Vec2[] => [[0, 0], [0, r], [-r * 0.56, r * 0.5]]; // prettier-ignore
const pinwheel = (r: number) =>
  free([
    ...range(4, (i) => ({
      geometry: put(hull(vane(r).flatMap(([x, y], k): Vec3[] => [[x, y, k === 2 ? 1.4 : 0], [x, y, k === 2 ? 2 : 1]])), [0, 0, 0], [0, 0, i * 90]), // prettier-ignore
      color: "sun" as const,
    })),
    { geometry: hull(range(8, (i): Vec3 => [Math.cos(i * 0.785) * r * 0.17, Math.sin(i * 0.785) * r * 0.17, i % 2 ? 0 : 2.2]).flatMap(([x, y]): Vec3[] => [[x, y, 0], [x, y, 2.2]])), color: "ink" as const }, // prettier-ignore
  ]);

const breast = hull(both([[9, -1, 8], [9, -1, -7], [14.5, 9, 10], [14.5, 9, -9], [12.5, 17.5, 8], [12.5, 17.5, -9], [0, 9, 12.6], [0, 17.5, 9.4], [0, -1, 9.4]])); // prettier-ignore

const roof = hull([[25.6, -4, 0], [-5, 9, 0], [7, 10, 0], [-5, -8, 11], [-5, -8, -11], [8, -8, 12], [8, -8, -12]]); // prettier-ignore
const hollow = hull([[17, -5, 0], [-9, 5.6, 0], [7, 6.4, 0], [-9, -9, 8.6], [-9, -9, -8.6], [8, -9, 9.6], [8, -9, -9.6], [18, -9, 0]]); // prettier-ignore
const shin = hull(both([[5.4, 0.6, 6], [5.4, 0.6, -5], [7.6, -5, 6], [7.6, -5, -8.5], [6.6, -13, 5], [6.6, -13, -7], [0, 1, 8.2], [0, -5, 10], [0, -13, 7.4]])); // prettier-ignore
const boat = hull(both([[0, 3.4, 21], [0, 2, -13.5], [7.2, 0, 1], [7, 0.4, -5], [4.6, -8, 6], [4.6, -8, -7], [0, -8, 11], [0, -8, -9]])); // prettier-ignore

export default defineMech({
  name: "aerogram",
  title: "Aerogram",
  concept:
    "An air letter that delivers itself: too important for any bag, it wears its own paper hat, and when the road ends it folds into a paper dart. The hat is the dart's nose, the cape its two halves, the shoulders its lower folds and the sword its keel. Every plate is one folded triangle with a turned-over white corner.",
  palette: {
    rose: "#b8154f",
    paper: "#ece7dc",
    sun: "#ffb81c",
    ink: { color: "#1c2350", finish: "matte" },
    lamp: { color: "#ffd84a", finish: "glow" },
    steel: { color: "#8a93a8", finish: "metal" },
  },
  omitFrame: ["neck", "wingmount", "backplate", "footcore", "knee", "shoulderball"],
  slots: { "hand.R": "papercut", "ship-gun": "papercut" },
  mounts: { crest: false, back: false, "ship-gun": { pos: [0, 0, -10] } },
  modes: {
    ship: {
      nose: "head",
      bones: {
        head: { pos: [0, 4, -5], rot: [0, 0, 0], when: 0 },
        // The two shoulders swing in front of the face and close under the hat.
        "shoulder.L": { pos: [-7, 9, 8], rot: aim([0, 0, 1], [1, 0, 0]), when: 0.17, via: { pos: [3, 9, 13] } },
        "skirtS.L": { pos: [-5, 3, 0], when: 0 },
        "upperArm.L": { pos: [-5, -3, -4], rot: [0, 0, 0], when: 0 },
        "upperLeg.L": { pos: [-2, 3, 0], rot: [0, 0, 0], when: 0.05 },
        "foot.L": { pos: [0, 0, 0], rot: [84, 0, 0], when: 0.46 },
        // The cape opens along its fold, like a sheet laid flat on a table.
        "wing.L": { pos: [-3, 0, 4], rot: [0, -LEAN, 0], when: 0.35 },
      },
    },
  },
  loose: { wing: 0.3, skirtF: 0.6 },
  skill: { move: "call", title: "Return to sender" },
  effects: [{ play: "return-to-sender", on: ["call"], bone: "root", at: [0, 78, -16] }],
  parts: [
    // ---- head
    { name: "hat", bone: "head", shape: "free", color: "rose", mesh: free(hat) },
    { name: "brim", bone: "head", shape: "free", pos: [0, 1, 0], color: "paper", mesh: free(brim) },
    {
      name: "hatfold",
      bone: "head",
      shape: "free",
      color: "paper",
      mesh: free(hull(both([[0, 14.6, 16.6], [19.6, 16, 2], [0, 32, 5.2], [0, 14, -2]]))), // prettier-ignore
    },
    { name: "mask", bone: "head", shape: "free", color: "ink", mesh: free(hull(both([[13.4, 14, 8], [13.4, 14, -11], [11, 0, 7], [11, 0, -9], [0, 14, 12.6], [0, 0, 10.4]]))) }, // prettier-ignore
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "lamp",
      outline: [
        [-4.4, 0.4],
        [4.6, 3.6],
        [4.2, -1.8],
        [-2.6, -2.2],
      ],
      depth: 2,
      bevel: 0.3,
      pos: [6.6, 7.6, 11],
      rot: [0, 18, 0],
      mirror: true,
    },
    { name: "cheek", bone: "head", shape: "free", color: "rose", mirror: true, mesh: free(hull([[17, 15, 5], [17, 15, -9], [13, 15, 9], [15, 3, 7], [14, 1, -9], [9.4, -2, 11], [11, 4, 11], [11, 0, -6]])) }, // prettier-ignore
    { name: "chin", bone: "head", shape: "free", color: "paper", mesh: free(hull(both([[9.5, 3.4, 10.6], [0, 5, 15], [8, -3, 9], [0, -4, 12.4], [8, -3, 0], [9, 3, 0]]))) }, // prettier-ignore
    { name: "nape", bone: "head", shape: "free", color: "rose", mesh: free(hull(both([[14, 15, -7], [12, 15, -10], [0, 15, -13], [10, -1, -7], [8, -2, -9], [0, -4, -10.6]]))) }, // prettier-ignore
    {
      name: "hatwheel",
      bone: "head",
      shape: "free",
      color: "sun",
      side: "only",
      pos: [15.8, 18.4, 7.4],
      rot: aim([-0.35, 1, -0.3], [0.62, 0.2, 0.8]),
      mesh: pinwheel(9),
      note: "The odd feature: a paper windmill stuck to one side of the hat.",
    },

    // ---- chest: an envelope with its flap closed
    { name: "envelope", bone: "chest", shape: "free", color: "rose", mesh: free(breast) },
    {
      name: "letter",
      bone: "chest",
      shape: "free",
      color: "paper",
      mesh: free(inlay(breast, hull(both([[10.6, 15.4, 0], [10.6, 15.4, 20], [10.6, 5, 0], [10.6, 5, 20], [7, 1, 0], [7, 1, 20]])), 0.7)), // prettier-ignore
    },
    {
      name: "flap",
      bone: "chest",
      shape: "free",
      color: "rose",
      mesh: free(inlay(breast, hull(both([[10.6, 15.5, 0], [10.6, 15.5, 20], [0, 6, 0], [0, 6, 20]])), 1.2)), // prettier-ignore
    },
    { name: "collar", bone: "chest", shape: "loft", color: "ink", corner: 0.3, rings: [{ y: 12, w: 19, d: 17 }, { y: 19.8, w: 17, d: 16, z: -1 }] }, // prettier-ignore
    {
      name: "seal",
      bone: "chest",
      shape: "free",
      color: "sun",
      pos: [0, 8, 12.9],
      rot: [4, 0, 0],
      weld: "letter",
      mesh: pinwheel(5.4),
    },

    // ---- shoulders
    { name: "roof", bone: "shoulder.L", shape: "free", pos: [1.4, 0, 0], color: "rose", mesh: free(cut(roof, hollow)) },
    {
      name: "roofcorner",
      pos: [1.4, 0, 0],
      bone: "shoulder.L",
      shape: "free",
      color: "paper",
      mesh: free(inlay(roof, hull([[16, -20, -20], [15, -20, 20], [15, 20, -20], [15, 20, 20], [40, -20, -20], [40, -20, 20], [40, 20, -20], [40, 20, 20]]), 0.4)), // prettier-ignore
    },

    // ---- arms: rolled sleeves
    { name: "armfold", bone: "upperArm.L", shape: "free", color: "rose", mesh: free(hull([[-4, -4, 3.4], [-4, -4, -3.8], [1, -5.5, 3.4], [1, -5.5, -3.8], [4.4, -9.5, 0], [3.8, -11, 3.2], [3.8, -11, -3.8], [-4, -11, 3.4], [-4, -11, -3.8]])) }, // prettier-ignore
    { name: "sleeve", bone: "foreArm.L", shape: "free", color: "rose", mesh: free(hull(both([[4, 1, 4.6], [4, 1, -4.6], [6.4, -9, 6], [6.4, -9, -6], [0, -9, 8], [0, -9, -8], [0, 1, 6]]))) }, // prettier-ignore
    { name: "cuff", bone: "foreArm.L", shape: "free", color: "paper", mesh: free(hull(both([[6.8, -7, 6.4], [6.8, -7, -6.4], [7.4, -11.9, 6.8], [7.4, -11.9, -6.8], [0, -5, 8.6], [0, -11.9, 9.2], [0, -7, -8.6], [0, -11.9, -9.2]]))) }, // prettier-ignore

    // ---- waist
    { name: "belt", bone: "hips", shape: "box", color: "ink", size: [18, 5, 13], pos: [0, 3, 0] },
    { name: "tongue", bone: "hips", shape: "free", color: "paper", mesh: free(hull(both([[5, 5, 8.6], [5, 5, -7], [0, 5, 10], [0, -8, 7], [0, -7, -6], [3, -3, 7], [3, -3, -6]]))) }, // prettier-ignore
    { name: "skirtfold", bone: "skirtF.L", shape: "free", color: "rose", mesh: free(hull([[-5, 1, 0.4], [6, 1, 0], [6, 1, 2.6], [-5, 1, 3], [6.4, -8, 0.4], [6.4, -8, 3], [1, -13, 1], [1, -13, 3], [-1, -4, 4.4]])) }, // prettier-ignore
    { name: "sidefold", bone: "skirtS.L", shape: "free", color: "rose", mesh: free(hull([[0.6, 1, -7], [0.6, 1, 7], [3, 1, -7], [3, 1, 7], [2, -14, 1], [4, -14, 1], [5.4, -4, 0], [3.4, -6, 6], [3.4, -6, -6]])) }, // prettier-ignore
    { name: "rearfold", bone: "skirtB", shape: "free", color: "rose", mesh: free(hull(both([[9, 1, 0], [9, 1, -2.6], [9, -6, -0.4], [9, -6, -3], [0, -14, -1], [0, -14, -3], [0, -4, -5]]))) }, // prettier-ignore

    // ---- legs, and paper boats for shoes
    { name: "thigh", bone: "upperLeg.L", shape: "loft", color: "paper", corner: 0.3, rings: [{ y: -12, w: 11, d: 12 }, { y: -6, w: 12, d: 13 }, { y: -1, w: 10, d: 11 }] }, // prettier-ignore
    { name: "shin", bone: "lowerLeg.L", shape: "free", color: "rose", mesh: free(shin) },
    { name: "kneefold", bone: "lowerLeg.L", shape: "free", color: "paper", mesh: free(hull(both([[6, 3.4, 5.4], [6, 3, -1], [0, 4.2, 9], [0, 3.6, -1], [4.4, -1, 9], [0, -8, 11], [0, -8, 6]]))) }, // prettier-ignore
    { name: "boat", bone: "foot.L", shape: "free", color: "paper", mesh: free(boat) },
    { name: "boathull", pos: [0, 0, 1], bone: "foot.L", shape: "free", color: "rose", mesh: free(inlay(boat, hull(both([[12, -7.9, -20], [12, -7.9, 24], [12, -4, -20], [12, -4, 24]])), 0.7)) }, // prettier-ignore

    // ---- pack: a glass canopy ahead, a paper cone for an engine
    { name: "spine", bone: "back", shape: "free", color: "rose", mesh: free(hull(both([[7, 8, 1], [7, -10, 1], [5, 6, -9], [5, -8, -10], [0, 12, -4]]))) }, // prettier-ignore
    { name: "canopy", bone: "back", shape: "free", color: "ink", mesh: free(hull(both([[0, 20, -8], [4.4, 10, -8], [4.4, 0, -9], [0, 9, -15], [0, -3, -12], [3.4, 6, -4]]))) }, // prettier-ignore
    {
      name: "cornet",
      bone: "back",
      shape: "lathe",
      color: "paper",
      profile: [
        [3, 4],
        [8, -20],
        [6.8, -20],
        [4.4, -10],
        [0, -9],
      ],
      sides: 12,
      pos: [0, 0, -10],
    },
    { name: "flame", bone: "back", shape: "cyl", color: "lamp", r: 5.2, r2: 4, h: 4, sides: 12, pos: [0, -13, -10], weld: "cornet" },

    // ---- the cape: rose outside, paper inside, with the striped hem of an air letter
    {
      name: "cape",
      bone: "wing.L",
      shape: "free",
      color: "rose",
      mesh: free([
        { geometry: sheetOf([[0, 20], [lead(20), 20], hem(1, 0), hem(0, 0)], -1.6, 0) }, // prettier-ignore
        { geometry: sheetOf([[0.4, 19], [lead(20) - 0.6, 19], hem(0.98, 0.6), hem(0.01, 0.6)], -0.2, 0.7), color: "paper" }, // prettier-ignore
      ]),
    },
    {
      name: "foldover",
      bone: "wing.L",
      shape: "free",
      color: "paper",
      mesh: free(sheetOf([[lead(20) + 0.4, 21], hem(1.01, -0.4), [lead(-30) - 11, -30]], -2.6, -1)), // prettier-ignore
      note: "The first fold of every dart: the leading edge turned over, white side up.",
    },
    {
      name: "earmark",
      bone: "wing.L",
      shape: "free",
      color: "rose",
      mesh: free(
        put(
          hull([[lead(-24) - 0.6, -24, -2.6], [lead(-24) + 0.8, -24, -2.6], [43, -46, -2], [44.6, -46, -2], [44.4, -47.6, -11.6], [45.4, -47.6, -11.6], [42.6, -41, -11.6], [43.4, -41, -11.6]]), // prettier-ignore
          HEM,
          [0, LEAN, 0],
        ),
      ),
      note: "The turned-up tip that keeps a paper dart straight; the ship's tail fin.",
    },
    {
      name: "airmail",
      bone: "wing.L",
      shape: "free",
      color: "paper",
      mesh: free(
        range(11, (i) => ({
          geometry: sheetOf([hem(i / 11, -1), hem((i + 1) / 11, -1), hem(Math.min((i + 1.5) / 11, 1), 5), hem((i + 0.5) / 11, 5)], -2.2, 1.3), // prettier-ignore
          color: (["ink", "paper", "sun", "paper"] as const)[i % 4]!,
        })),
      ),
    },
    { name: "hinge", bone: "wing.L", shape: "cyl", color: "steel", r: 2, h: 18, sides: 12, pos: [0.6, -4, -2.4] },
  ],
});
