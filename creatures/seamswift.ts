import { CylinderGeometry, TorusGeometry } from "three";
import { defineCreature } from "../src/body.ts";
import { BIRD } from "../bodies/bird.ts";
import { free, group, put } from "../src/forge.ts";

type Points = [number, number][];
/** How far back a line is, `s` units out from the shoulder. */
const at = (line: Points, s: number): number => {
  const i = Math.max(
      1,
      line.findIndex(([x]) => x >= s),
    ),
    [a, b] = [line[i - 1]!, line[i]!];
  return a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]);
};
// Under each wing lies one blade in three pieces: its back is the front edge of the wing, its cutting edge has the feathers.
const BACK: Points = [[-3, -1.2], [31, -1], [40, -0.4], [50, 1.2], [57, 3.5]]; // prettier-ignore
const EDGE: Points = [[-3, 15.5], [31, 9.8], [46, 6.7], [57, 3.5]]; // prettier-ignore
/** One piece of the blade, from `a` to `b`, with the teeth of pinking shears: on the bird they are its feathers. */
const blade = (a: number, b: number, from: number, teeth: number): Points => {
  const spine = [a, ...BACK.map(([x]) => x).filter((x) => x > a && x < b), b].map((x): [number, number] => [x - from, at(BACK, x)]),
    pitch = (b - a) / teeth,
    edge = Array.from({ length: teeth }, (_, i) => b - i * pitch).flatMap((x, i): Points => {
      const deep = Math.min(2.2, (at(EDGE, x) - at(BACK, x)) * 0.3);
      return [
        ...(i || b < 57 ? [[x - from - 0.2, at(EDGE, x) - (i ? 0 : deep)] as [number, number]] : []),
        [x - from - pitch + 0.5, at(EDGE, x - pitch) - deep],
      ];
    });
  return [...spine, ...edge, [a - from, at(EDGE, a)]];
};
/** One handle of the shut shears, for the mould: a shank and its loop. */
const loop = (s: 1 | -1) =>
  free(
    group(
      put(new TorusGeometry(6.4, 1.8, 10, 28), [s * 8.4, 3.6, -38], [90, 0, s * 12], [1, 1.3, 1]),
      put(new CylinderGeometry(2.2, 1.9, 13, 10), [s * 3.2, 5.6, -25], [-80, 0, s * 14]),
    ),
  );

export default defineCreature(BIRD, {
  name: "seamswift",
  title: "Seamswift",
  concept:
    "A tailor's shears that flew off the cutting table. A swift for fine work: its beak is the two blades, its forked tail the two handle rings, the screw of the shears sits on its back, and it wears a thimble. Each wing is one blade of pinking shears, and its teeth are the feathers. Shut, it is the shears again: the wings lie ahead on each other, and the head hides under the screw.",
  palette: {
    navy: { color: "#1f3157", finish: "gloss" },
    steel: { color: "#aeb9c4", finish: "metal" },
    lacquer: { color: "#c8342c", finish: "gloss" },
    brass: { color: "#c9a03f", finish: "metal" },
    chalk: "#ece4cf",
    spark: { color: "#ffd65a", finish: "glow" },
  },
  parts: [
    // A plump drop of a body, lying forward: loft y runs ahead, loft z is down.
    {
      name: "body",
      bone: "body",
      shape: "loft",
      rot: [90, 0, 0],
      corner: 0.32,
      color: "navy",
      rings: [
        { y: -13, w: 4, d: 4, z: -2 },
        { y: -8, w: 13, d: 10.5, z: -1 },
        { y: 0, w: 17.5, d: 13.4 },
        { y: 7, w: 16, d: 12, z: -0.6 },
        { y: 11.5, w: 12, d: 9, z: -0.2 },
        { y: 15, w: 7, d: 4.6, z: 0.8 },
      ],
    },
    { name: "bib", bone: "body", shape: "ball", size: [11, 6, 16], pos: [0, -4.6, 1.5], color: "chalk" },
    { name: "screw", bone: "body", shape: "cyl", r: 4.5, h: 3.6, sides: 12, bevel: 0.7, pos: [0, 7.5, 0.6], color: "brass" },
    { name: "screwslot", bone: "body", shape: "box", size: [7, 0.8, 1.2], pos: [0, 9.2, 0.6], rot: [0, 30, 0], color: "navy" },
    { name: "wingroot", bone: "wingA.L", shape: "ball", size: [7.4, 6, 7], pos: [0, 0, 0], color: "navy" },
    // Neck and head, with the thimble.
    { name: "ruff", bone: "neck", shape: "ball", size: [9, 8.5, 10], pos: [0, 0.5, 1], color: "navy" },
    { name: "head", bone: "head", shape: "ball", size: [15.2, 12.2, 15], pos: [0, 2, 1], color: "navy" },
    { name: "cheek", bone: "head", shape: "ball", size: [15.4, 5.6, 9.6], pos: [0, -1, 2.6], color: "chalk" },
    { name: "eye", bone: "head", shape: "cyl", axis: "x", r: 2.7, h: 1.2, sides: 12, pos: [6.95, 2.8, 3.8], mirror: true, color: "spark" },
    { name: "eyerim", bone: "head", shape: "ring", axis: "x", r: 3.1, thick: 0.7, pos: [6.75, 2.8, 3.8], mirror: true, color: "brass" },
    {
      name: "thimble",
      bone: "head",
      shape: "cyl",
      r: 4.4,
      r2: 3.6,
      h: 5.4,
      sides: 12,
      bevel: 0.8,
      pos: [0, 9, -0.4],
      rot: [-7, 0, 0],
      color: "brass",
    },
    { name: "thimblerim", bone: "head", shape: "ring", axis: "y", r: 4.6, thick: 0.8, pos: [0, 6.9, 0.1], rot: [-7, 0, 0], color: "brass" },
    // The two blades. The upper one stays with the head; the lower one is the jaw.
    { name: "bladeroot", bone: "head", shape: "box", size: [4.4, 4.8, 6], chamfer: 1, pos: [0, -0.4, 7], color: "steel" },
    { name: "upperblade", bone: "head", shape: "plate", outline: [[0, 2.4], [15, 1.2], [21, -0.6], [0, -0.8]], depth: 1.5, bevel: 0.4, pos: [0.75, -0.4, 7.5], rot: [0, -90, 0], color: "steel" }, // prettier-ignore
    { name: "pivot", bone: "beak", shape: "cyl", axis: "x", r: 1.7, h: 4.2, sides: 10, pos: [0, 0.6, 0.4], color: "brass" },
    { name: "lowerblade", bone: "beak", shape: "plate", outline: [[-1, 1], [19, 0.6], [14, -1.2], [-1, -2.4]], depth: 1.5, bevel: 0.4, pos: [-0.75, 0, 0.5], rot: [0, -90, 0], color: "steel" }, // prettier-ignore
    // The tail: two shanks, two handle rings.
    { name: "tailcoat", bone: "tail", shape: "ball", size: [7, 5.6, 18], pos: [0, 0, -2.4], color: "navy" },
    { name: "shank", bone: "tail", shape: "tube", path: [[1.6, 0, 0], [2.4, 0, -6], [5, 0, -12]], r: [2.6, 2.2, 1.8], mirror: true, color: "steel" }, // prettier-ignore
    { name: "handle", bone: "tail", shape: "free", mesh: free(put(new TorusGeometry(6.4, 1.8, 10, 28), [8.4, 0, -19], [90, 0, 12], [1, 1.3, 1])), mirror: true, color: "lacquer" }, // prettier-ignore
    // Wings lie flat: the outline's x runs out to the tip, its y back to the trailing edge.
    {
      name: "blade1",
      bone: "wingA.L",
      shape: "plate",
      outline: blade(1, 16.5, 0, 4),
      depth: 1.2,
      bevel: 0.35,
      pos: [0, -1.7, 0],
      rot: [-90, 0, 0],
      color: "steel",
    },
    { name: "cover", bone: "wingA.L", shape: "plate", outline: [[1, 0], [16.3, 0], [16.3, 6], [13, 9.4], [10.4, 7.2], [7, 10.6], [4.2, 8.4], [1.6, 11.4], [1, 9.6]], depth: 1.2, bevel: 0.35, pos: [0, -0.5, 0], rot: [-90, 0, 0], color: "navy" }, // prettier-ignore
    { name: "spar", bone: "wingA.L", shape: "tube", path: [[-1, 0, 0], [16, 0, 0]], r: 2.7, straight: true, color: "steel" }, // prettier-ignore
    { name: "stripe", bone: "wingA.L", shape: "box", size: [13.4, 0.6, 1.8], pos: [8.8, 0.3, -5], rot: [0, 2, 0], color: "chalk" },
    {
      name: "blade2",
      bone: "wingB.L",
      shape: "plate",
      outline: blade(15.2, 31.5, 16, 4),
      depth: 1.1,
      bevel: 0.35,
      pos: [0, -1.7, 0],
      rot: [-90, 0, 0],
      color: "steel",
    },
    { name: "flight", bone: "wingB.L", shape: "plate", outline: [[-0.8, 0], [15.2, 0], [15.2, 4], [12, 6.8], [9.6, 5], [6.4, 8], [3.8, 6], [0.6, 9.2], [-0.8, 7.6]], depth: 1.1, bevel: 0.35, pos: [0, -0.6, 0], rot: [-90, 0, 0], color: "navy" }, // prettier-ignore
    { name: "spar2", bone: "wingB.L", shape: "tube", path: [[-0.5, 0, 0], [15, 0, 0]], r: 2.65, straight: true, color: "steel" }, // prettier-ignore
    { name: "stripe2", bone: "wingB.L", shape: "box", size: [14.5, 0.6, 1.6], pos: [7.4, 0.2, -4.6], rot: [0, 2, 0], color: "chalk" },
    {
      name: "blade3",
      bone: "wingC.L",
      shape: "plate",
      outline: blade(30.2, 57, 31, 6),
      depth: 1,
      bevel: 0.3,
      pos: [0, -1.7, 0],
      rot: [-90, 0, 0],
      color: "steel",
    },
    { name: "spar3", bone: "wingC.L", shape: "tube", path: [[-1, 0, 0], [9, -0.4, -0.4], [19, -1.3, -1.8], [25.4, -1.7, -3.3]], r: [2.5, 2, 1.1, 0.4], color: "steel" }, // prettier-ignore
    { name: "wristcap", bone: "wingC.L", shape: "ball", size: [5.4, 2.6, 5.4], pos: [0, 1.1, 0], color: "brass" },
    // Small red feet.
    { name: "thigh", bone: "leg.L", shape: "ball", size: [5.4, 7, 6], pos: [0, 0.4, 0], color: "navy" },
    { name: "sock", bone: "foot.L", shape: "cyl", r: 1.9, r2: 1.5, h: 3, sides: 8, pos: [0, 1.6, 0], color: "lacquer" },
    { name: "claw", bone: "foot.L", shape: "cyl", axis: "z", r: 0.4, r2: 1.1, h: 5.4, sides: 6, pos: [0, -1, 2.6], rot: [-18, 0, 0], copies: { n: 3, orbit: [0, 32, 0], orbitAt: [0, 0, 0] }, color: "lacquer" }, // prettier-ignore
  ],
  forms: {
    shears: {
      what: "The tailor's pinking shears, shut, on the cutting table.",
      mould: [
        // The two shut blades, one on the other.
        { shape: "plate", outline: [[-10.8, -12], [10.8, -12], [8, 22], [4.4, 36], [0, 48], [-4.4, 36], [-8, 22]], depth: 7.6, pos: [0, 4.2, 0], rot: [90, 0, 0] }, // prettier-ignore
        // The thick root of the handles, with the screw on it.
        { shape: "loft", rot: [90, 0, 0], corner: 0.32, pos: [0, 6.8, -8], rings: [{ y: -14, w: 7, d: 7 }, { y: -8, w: 14, d: 11 }, { y: 0, w: 19, d: 13.6 }, { y: 7, w: 16, d: 12 }, { y: 11.5, w: 12, d: 9, z: -0.2 }, { y: 15, w: 7, d: 4.6, z: 0.8 }] }, // prettier-ignore
        { shape: "cyl", r: 4.5, h: 3, pos: [0, 14.8, -7.4] },
        { shape: "free", mesh: loop(1) },
        { shape: "free", mesh: loop(-1) },
      ],
      joints: {
        // The feet, the neck and the head go into the body. The thimble has just room under the screw.
        "leg.L": { at: [2.6, 7.8, -9], when: 0 },
        "foot.L": { at: [2.6, 7.4, -11], when: 0 },
        body: { at: [0, 7, -8], when: 0.1 },
        neck: { at: [0, 6.4, -9], when: 0.14 },
        head: { at: [0, 4.4, -7.5], turn: [6, 0, 0], when: 0.14, via: [0, -3, 4] },
        tail: { at: [0, 6.6, -19], turn: [-7, 0, 0], when: 0.2 },
        // The wings turn over and lie ahead, the left one on the right one: the two blades.
        "wingA.L": { at: [8.5, 5.9, -9], turn: [180, 95, 0], when: 0.3 },
        "wingA.R": { at: [-8.5, 3, -9], turn: [180, -95, 0], when: 0.3 },
      },
      peek: { "wingA.L": [0, -5, 0] },
    },
  },
});
