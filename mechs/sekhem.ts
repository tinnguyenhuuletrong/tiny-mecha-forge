import { BoxGeometry } from "three";
import { type Vec2, type Vec3, arc, defineMech, free, inlay, join, put, range, skin } from "../src/forge.ts";

/**
 * One level of the headcloth, `w` wide to each side and `back` deep: round behind, flat in front, where the face looks out.
 * It starts at one front corner and goes round the back to the other.
 */
const level = (y: number, w: number, back: number, front: number) => {
  const round = range(13, (i): Vec3 => {
    const a = (Math.PI * i) / 12;
    return [w * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7, y, front - (front + back) * Math.sin(a) ** 0.8];
  });
  return [...round, [-w * 0.5, y, front + 1.5] as Vec3, [w * 0.5, y, front + 1.5] as Vec3];
};
const cloth = skin([
  level(5.5, 22, 11, 2),
  level(10, 20.8, 13, 4),
  level(16, 19.5, 14.5, 7),
  level(25, 18, 14.5, 11),
  level(34, 14, 12, 9),
  level(39, 7, 7, 4),
]);
/** Gold stripes that lie round the cloth like folds. */
const stripes = inlay(cloth, join(...range(5, (i) => put(new BoxGeometry(70, 2, 70), [0, 8 + i * 5, 0]))), 0.7);
/** An eye that slants up to the temple. */
const eye: Vec2[] = [
  [-4, -1.6],
  [1.5, -2.2],
  [5, 0.6],
  [5.6, 2.6],
  [-1, 1.6],
];

/** The middle of the sun: over his shoulders, and behind the reach of his own sword. */
const SUN: Vec3 = [0, 37, -19];

// A duel-card guardian: a lapis and gold sun-king in a striped headcloth, who steps out of his card
// when a duelist calls him. The sun behind his head is the spell effect that is still hanging in the air.
export default defineMech({
  name: "sekhem",
  title: "Sekhem",
  concept:
    "A painted guardian from a tomb wall who steps out of his card when a duelist calls him: a striped headcloth, the sun that called him still burning behind his head, and his own card on his arm as a shield. The sun comes back in his core, his shield and his sword.",
  palette: {
    main: { color: "#1f4e9a", finish: "gloss" },
    second: { color: "#e9d8b0", finish: "matte" },
    accent: { color: "#d6a43a", finish: "metal" },
    dark: { color: "#22262e", finish: "matte" },
    sun: { color: "#ffb347", finish: "glow" },
    eye: { color: "#7ff5e6", finish: "glow" },
  },
  slots: { "hand.R": "khopesh", "arm.L": "stela-shield" },
  mounts: { arm: { pos: [4, -3, 6] } },
  loose: { back: 0.3 },
  // The sun behind him is the spell that called him: it burns in every move but "shutdown", where it runs out.
  effects: [
    {
      play: "sun-corona",
      on: ["idle", "walk", "run", "boost", "jump", "dodge-left", "dodge-right", "slash", "sweep", "thrust", "chop", "guard", "hit", "victory"],
      bone: "back",
      at: SUN,
    },
    { play: "sunset", on: ["shutdown"], bone: "back", at: SUN },
    // And goes dark: one black disc just before the sun and one just behind it.
    { play: "sun-eclipse", on: ["shutdown"], bone: "back", at: [SUN[0], SUN[1], SUN[2] + 1.2] },
    { play: "sun-eclipse", on: ["shutdown"], bone: "back", at: [SUN[0], SUN[1], SUN[2] - 1.2] },
    // Destroyed: the sun breaks. The sand goes out along the ground, so the ring lies flat.
    { play: "sun-fall", on: ["shutdown"], bone: "back", at: SUN, toward: [0, 1, 0] },
    {
      play: "sand-wake",
      on: ["walk", "run", "boost", "dodge-left", "dodge-right"],
      bone: "foot.L",
      at: [0, -5, -6],
      toward: [0, 0.5, -1],
      mirror: true,
    },
    { play: "summoning", on: ["victory"], bone: "root", at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "sunburst", on: ["victory"], bone: "back", at: SUN },
    { play: "sun-charge", on: ["chop"], bone: "back", at: SUN },
    // The finishing move, on his heaviest blow only: the ray strikes down into the ground before him and brands it.
    // "root" does not lean with him, so the ray goes the way he faces.
    { play: "sun-verdict", on: ["chop"], bone: "root", at: [0, 34, 48], toward: [0, -0.36, 1] },
    { play: "sun-brand", on: ["chop@hit"], bone: "root", at: [0, 1, 140], toward: [0, 1, 0] },
    { play: "sun-seal", on: "land", at: [0, 1, 0], toward: [0, 1, 0] },
  ],
  parts: [
    // Headcloth: one cloth that falls from the crown and flares to the shoulders, with gold folds.
    { name: "cloth", bone: "head", shape: "free", color: "main", mesh: free(cloth) },
    { name: "folds", bone: "head", shape: "free", color: "accent", mesh: free(stripes) },
    {
      name: "face",
      bone: "head",
      shape: "loft",
      color: "second",
      corner: 0.5,
      rings: [
        { y: -2, w: 13, d: 11, z: 6 },
        { y: 4, w: 23, d: 17, z: 6 },
        { y: 12, w: 28, d: 21, z: 5 },
        { y: 21, w: 27, d: 19, z: 4 },
      ],
    },
    { name: "browband", bone: "head", shape: "box", color: "accent", size: [31, 3.6, 22], chamfer: 1.2, pos: [0, 21.5, 4.6] },
    // The eyes sit in a dark recess that runs out to the temples, under a gold brow.
    { name: "recess", bone: "head", shape: "box", color: "dark", size: [25, 7.5, 6], chamfer: 1.6, pos: [0, 12.6, 13.6] },
    { name: "eye", bone: "head", shape: "plate", color: "eye", outline: eye, depth: 1.6, pos: [6, 12, 17], mirror: true },
    {
      name: "brow",
      bone: "head",
      shape: "box",
      color: "accent",
      size: [12, 1.8, 3],
      chamfer: 0.6,
      pos: [7, 16.6, 16.4],
      rot: [0, 0, 12],
      mirror: true,
    },
    { name: "kohl", bone: "head", shape: "box", color: "dark", size: [1.6, 7, 1.6], chamfer: 0.4, pos: [8, 7, 15.2], rot: [-12, 0, 8], mirror: true },
    {
      name: "uraeus",
      bone: "head",
      shape: "tube",
      color: "accent",
      path: [
        [0, 20, 14.6],
        [0, 24, 18.4],
        [0, 28, 17],
        [0, 32, 19],
      ],
      r: [2.4, 2, 2.6, 0.8],
    },
    { name: "beard", bone: "head", shape: "box", color: "accent", size: [4, 9, 4], taper: [1.3, 1.3], chamfer: 1, pos: [0, -5, 11.5] },

    // Chest: a broad collar in three rows, like the bands of a painted king, over a lapis breastplate.
    { name: "breastplate", bone: "chest", shape: "box", color: "main", size: [27, 15, 17], taper: [1.1, 1], chamfer: 1.6, pos: [0, 8, 0.5] },
    ...(["accent", "main", "accent"] as const).map((color, i) => ({
      name: `collar${i + 1}`,
      bone: "chest" as const,
      shape: "plate" as const,
      color,
      outline: [...arc(17 - i * 3.6, 98 + i * 3, 262 - i * 3, 13), ...arc(4, 250, 110, 5)] as Vec2[],
      depth: 3,
      bevel: 0.3,
      pos: [0, 15.4, 7.4 + i * 0.8] as Vec3,
      rot: [-8, 0, 0] as Vec3,
    })),
    { name: "core", bone: "chest", shape: "ball", color: "sun", size: [7, 7, 5], pos: [0, 11.4, 11.4] },

    // Back: a low pack with a mast, and on it the sun. Behind: a ring, a hub and spokes, for the camera of a game.
    { name: "pack", bone: "back", shape: "box", color: "main", size: [20, 17, 9], chamfer: 2, pos: [0, 0, -3.5] },
    { name: "packplate", bone: "back", shape: "box", color: "accent", size: [12, 9, 3], chamfer: 1, pos: [0, -1, -8] },
    { name: "mast", bone: "back", shape: "box", color: "dark", size: [7, 24, 5], chamfer: 1, pos: [0, 13, -14.5], rot: [-14, 0, 0] },
    { name: "halo", bone: "back", shape: "ring", color: "accent", r: 23, thick: 3, axis: "z", pos: SUN },
    { name: "sundisc", bone: "back", shape: "cyl", color: "sun", r: 22, h: 1.4, axis: "z", sides: 40, pos: SUN },
    { name: "backring", bone: "back", shape: "ring", color: "main", r: 12.5, thick: 2.6, axis: "z", pos: [0, SUN[1], SUN[2] - 1] },
    { name: "hub", bone: "back", shape: "cyl", color: "main", r: 6, r2: 4, h: 4, axis: "z", sides: 8, pos: [0, SUN[1], SUN[2] - 2.4] },
    {
      name: "spoke",
      bone: "back",
      shape: "box",
      color: "main",
      size: [2.4, 18, 1.6],
      pos: [0, SUN[1] + 13, SUN[2] - 1],
      copies: { n: 8, orbit: [0, 0, 45], orbitAt: SUN },
    },
    {
      name: "ray",
      bone: "back",
      shape: "cyl",
      color: "accent",
      axis: "y",
      r: 1.8,
      r2: 0.3,
      h: 10,
      sides: 4,
      pos: [0, SUN[1] + 28, SUN[2]],
      copies: { n: 12, orbit: [0, 0, 30], orbitAt: SUN },
    },

    // Shoulders and arms: round lapis plates with a gold edge, like the rows of his collar.
    {
      name: "pauldron",
      bone: "shoulder.L",
      shape: "loft",
      color: "main",
      corner: 0.35,
      rings: [
        { y: -6, w: 18, d: 19, x: 1.5 },
        { y: 0, w: 17, d: 18 },
        { y: 6, w: 12, d: 13, x: -1 },
        { y: 8.5, w: 6, d: 7, x: -2 },
      ],
      pos: [9, 1, 0],
    },
    { name: "pauldronband", bone: "shoulder.L", shape: "box", color: "accent", size: [19.6, 2.6, 20.4], chamfer: 1.2, pos: [10.4, -4.4, 0] },
    { name: "gauntlet", bone: "foreArm.L", shape: "box", color: "second", size: [11, 11.6, 12], taper: [0.86, 0.86], chamfer: 1.4, pos: [0, -6, 0] },
    { name: "cuff", bone: "foreArm.L", shape: "box", color: "accent", size: [12.6, 3, 13.6], chamfer: 0.8, pos: [0, -10, 0] },
    { name: "cuff-top", bone: "foreArm.L", shape: "box", color: "main", size: [12.2, 2.4, 13], chamfer: 0.8, pos: [0, -2.4, 0] },

    // Kilt: a stiff linen apron with a gold hem. It hangs loose and swings.
    { name: "belt", bone: "hips", shape: "box", color: "accent", size: [23, 4, 16], chamfer: 1, pos: [0, 1.6, 0] },
    {
      name: "apron",
      bone: "skirtF.L",
      shape: "plate",
      color: "second",
      outline: [
        [-4.6, 2],
        [4.6, 2],
        [6.4, -12],
        [0, -14],
        [-5.4, -12],
      ],
      depth: 2.4,
      bevel: 0.5,
      pos: [0.4, 0, 1.6],
      inset: { color: "main", margin: 1.7, lift: 0.4, face: "front" },
    },
    {
      name: "side-linen",
      bone: "skirtS.L",
      shape: "box",
      color: "second",
      size: [3, 13, 13],
      taper: [1, 0.8],
      pos: [2, -5, 0],
      inset: { color: "accent", margin: 2.4, lift: 0.4, face: "both" },
    },
    { name: "rear-linen", bone: "skirtB", shape: "box", color: "second", size: [18, 13, 3], taper: [0.8, 1], pos: [0, -5, -1] },
    { name: "rear-hem", bone: "skirtB", shape: "box", color: "accent", size: [18.6, 2.4, 3.8], pos: [0, -10.2, -1] },

    // Legs: gold greaves that end in a point at the knee, and linen sandals.
    { name: "thighplate", bone: "upperLeg.L", shape: "box", color: "second", size: [10, 9, 11], chamfer: 1.4, pos: [0.5, -7, 0] },
    { name: "shinplate", bone: "lowerLeg.L", shape: "box", color: "main", size: [13, 14, 14], taper: [0.8, 0.8], chamfer: 1.6, pos: [0, -7, 0] },
    {
      name: "greave",
      bone: "lowerLeg.L",
      shape: "plate",
      color: "accent",
      outline: [
        [-4.6, -7],
        [4.6, -7],
        [5.2, 2],
        [0, 8],
        [-5.2, 2],
      ],
      depth: 3,
      bevel: 0.6,
      pos: [0, -5.4, 7],
      rot: [-6, 0, 0],
    },
    { name: "sandal", bone: "foot.L", shape: "box", color: "second", size: [14, 6, 23], taper: [0.8, 0.7], chamfer: 1.2, pos: [0, -4.6, 3] },
    { name: "sandalstrap", bone: "foot.L", shape: "box", color: "accent", size: [14.6, 3, 3], pos: [0, -2.4, 6] },
  ],
});
