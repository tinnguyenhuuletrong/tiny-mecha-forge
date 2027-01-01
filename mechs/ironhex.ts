import { BoxGeometry } from "three";
import { cut, defineMech, free, inlay, polygon, put, range, skin } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";

// Smooth ring loft builder for organic hooded armor and gothic pauldrons.
type Row = readonly [y: number, w: number, d: number, z?: number, x?: number];
const smooth = (rows: readonly Row[], steps = 3): Row[] =>
  range((rows.length - 1) * steps + 1, (k): Row => {
    const i = Math.min(Math.floor(k / steps), rows.length - 2),
      t = k / steps - i,
      at = (n: number, idx: number) => rows[Math.max(0, Math.min(idx, rows.length - 1))]![n] ?? 0,
      v = (n: number) => {
        const [a, b, c, d] = [at(n, i - 1), at(n, i), at(n, i + 1), at(n, i + 2)];
        return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      };
    return [v(0), Math.max(v(1), 0.5), Math.max(v(2), 0.5), v(3), v(4)];
  });
const body = (rows: readonly Row[], pow = 0.72, n = 24, steps = 3) =>
  skin(
    smooth(rows, steps).map(([y, w, d, z, x]) =>
      range(n, (k): Vec3 => {
        const a = (k / n) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a);
        return [x! + Math.sign(c) * Math.abs(c) ** pow * w, y, z! + Math.sign(s) * Math.abs(s) ** pow * d];
      }),
    ),
  );

// ---- Hood: a pointed gothic emerald cowl. Sweeps back & up to a sleek prow point for ship mode.
const hoodOuter = body(
  [
    [-1, 18, 17, -1, 0],
    [4, 20, 19, -0.5, 0],
    [13, 20.5, 19.8, 0, 0],
    [22, 17.5, 18, -1, 0],
    [30, 11.4, 13.4, -3.5, 0],
    [37, 5.4, 6.8, -7.2, 0],
    [43.5, 1.6, 2, -10.8, 0],
  ],
  0.74,
  24,
  3,
);
// Deep angled face opening cut out of the front of the hood. Slightly bigger cutters for inlays prevent z-fighting caps.
const faceCut = put(new BoxGeometry(25, 25, 24), [0, 10.5, 17.5], [10, 0, 0]);
const faceCutInlay = put(new BoxGeometry(25.8, 25.8, 24.8), [0, 10.5, 17.8], [10, 0, 0]);
const hoodShell = cut(hoodOuter, faceCut);
// Gold gothic brow/spine ridge inlaid straight onto the hood skin so it follows the curve cleanly.
const hoodSpine = cut(inlay(hoodOuter, put(new BoxGeometry(4.2, 58, 62), [0, 30, -4]), 1.15), faceCutInlay);
const hoodBrim = cut(
  inlay(hoodOuter, put(new BoxGeometry(48, 29, 9.2), [0, 12.6, 8.8], [10, 0, 0]), 0.9),
  put(new BoxGeometry(26.6, 26.6, 26.6), [0, 10.5, 18.6], [10, 0, 0]),
);

// ---- Mask: a faceted iron sovereign faceplate with dark recess and sharp cheek ridges.
const maskRow = (y: number, w: number, cheek: number, nose: number): Vec3[] => [
  [-w, y, 2],
  [-w * 0.8, y, cheek],
  [0, y, nose],
  [w * 0.8, y, cheek],
  [w, y, 2],
  [w * 0.85, y, -3],
  [-w * 0.85, y, -3],
];
const maskBase = skin([
  maskRow(-1.5, 7, 12.2, 15),
  maskRow(4, 11.4, 14, 16.4),
  maskRow(10, 13.6, 14.4, 16.6),
  maskRow(16, 13.8, 14, 16.2),
  maskRow(21.5, 12.4, 12.6, 14.6),
]);
const eyeSlit = put(new BoxGeometry(26, 7.6, 14), [0, 13, 16.8], [0, 0, 0]);
const maskShell = cut(maskBase, eyeSlit);

// ---- Gothic iron pauldron: broad flared armored shoulder shell.
const pauldronShell = body(
  [
    [10, 3.5, 5, 0, 4],
    [7, 8.8, 10, 0, 6.2],
    [1, 10.6, 11.6, 0, 8.2],
    [-4.8, 9.2, 10.6, 0, 10.6],
    [-9.2, 5.8, 7.2, -0.4, 13.2],
  ],
  0.66,
  20,
  2,
);
const pauldronBand = inlay(pauldronShell, put(new BoxGeometry(36, 2.8, 36), [10, -4.4, 0], [0, 0, -14]), 0.72);
const pauldronCrest = inlay(pauldronShell, put(new BoxGeometry(32, 32, 3.2), [8, 2, 0]), 1.15);

// ---- Split cloak-wing: hangs draped behind the shoulders; flares outward into swept delta wings in ship mode.
const capeOutline: Vec2[] = [
  [-2, 7],
  [9, 5],
  [16, -9],
  [17, -28],
  [11, -46],
  [4, -36],
  [-2, -20],
];
const capeTrimOutline: Vec2[] = [
  [9, 5],
  [12, 4],
  [19, -9],
  [19.5, -28],
  [11, -48],
  [17, -28],
  [16, -9],
];
// Crisp pointed gothic hex rune chevron along the cloak back.
const capeRuneOutline: Vec2[] = [
  [6, -7],
  [9.4, -12],
  [10.2, -25],
  [7.2, -33],
  [4, -24],
  [5, -13],
];

// Center of the giant hexagonal arcane halo ring mounted on the back bone.
const HALO: Vec3 = [0, 29, -18];

// Hexagonal shield/tabard leaf reused across skirts and chest emblems for crisp motif repetition.
const hexPlate = (w: number, h: number): Vec2[] => [
  [-w * 0.85, 2],
  [w * 0.85, 2],
  [w, -h * 0.45],
  [0, -h],
  [-w, -h * 0.45],
];

const JETS = ["boost", "jump", "to-ship", "ship", "ship-boost", "ship-roll", "ship-fire", "ship-fire-side"];

export default defineMech({
  name: "ironhex",
  title: "Ironhex",
  concept:
    "An armored sorcerer-monarch who walks in a hooded emerald cloak and iron mask, channeling green hex magic through a floating rune ring; in flight the pointed hood becomes the dreadnought's prow, the split cloak flares into swept wings, and the rune ring rises as a warp halo. Every plate repeats one shape: the pointed gothic hexagon.",
  palette: {
    emerald: { color: "#145c3c", finish: "armor" },
    iron: { color: "#808b96", finish: "metal" },
    gold: { color: "#c89a38", finish: "metal" },
    obsidian: { color: "#151a1f", finish: "matte" },
    magic: { color: "#3eff86", finish: "glow" },
    fel: { color: "#1bc45c", finish: "glow" },
  },
  theme: { main: "emerald", second: "iron", accent: "gold" },
  omitFrame: ["neck", "wingmount", "backplate"],
  slots: {
    hand: "hex-palm",
    "arm.L": "hex-ward",
    "ship-gun": "hex-prow",
    "ship-wing": "hex-wing",
    "ship-side-gun": "hex-pod",
    "ship-engine": "hex-drive",
  },
  mounts: {
    crest: false,
    back: false,
    "arm.L": { pos: [2, -5, 8], rot: [15, -30, 0] },
    "ship-gun": { pos: [0, 0, 18] },
    "ship-side-gun": { pos: [22, 0, -2] },
    "ship-wing": { pos: [0, 2, -8] },
    "ship-engine": { pos: [0, 12, 0] },
  },
  loose: { wing: 0.45, back: 0.25 },
  modes: {
    ship: {
      nose: "head",
      bones: {
        hips: { pos: [0, 10, -4] },
        head: { pos: [0, 1, -2], rot: [0, 0, 0], when: 0.04 },
        "shoulder.L": { pos: [-3, -3, 2], rot: [0, 0, 0], when: 0 },
        "upperArm.L": { pos: [-3, -2, 1], rot: [0, 0, 0], when: 0 },
        "skirtS.L": { pos: [-2, 0, 0], when: 0 },
        back: { pos: [0, -34, 4], rot: [0, 0, 0], when: 0.22 },
        "wing.L": { pos: [5, 16, 8], rot: [0, 0, 74], when: 0.2, via: { pos: [7, 10, -12] } },
        "upperLeg.L": { pos: [-1.5, 2, 2], rot: [0, 0, 0], when: 0.09 },
        "lowerLeg.L": { pos: [2, 0, 0] },
        skirtB: { pos: [0, -12, -1], rot: [0, 0, 0], when: 0.35 },
        "foot.L": { pos: [0, 0, 0], rot: [0, 0, 0], when: 0.46 },
      },
    },
  },
  effects: [
    // Continuous emerald rune aura spinning around his back halo ring.
    {
      play: "hex-halo",
      on: [
        "idle",
        "walk",
        "run",
        "boost",
        "jump",
        "dodge-left",
        "dodge-right",
        "palm",
        "palm-both",
        "guard",
        "hit",
        "victory",
        "ship",
        "ship-boost",
        "ship-fire",
        "ship-fire-side",
        "ship-roll",
      ],
      bone: "back",
      at: HALO,
    },
    // Eldritch lightning arcing across his armor at peak magic moments.
    { play: "hex-surge", on: ["to-ship", "from-ship", "guard", "victory"] },
    // Ground hex circle stamped on leaps, landings, and victory.
    { play: "hex-seal", on: ["jump@leap", "to-ship@leap", "victory"], at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "hex-seal", on: "land", at: [0, 1, 0], toward: [0, 1, 0] },
    // Emerald plasma jets from his sabatons and calves.
    { play: "hex-jet", on: JETS, bone: "lowerLeg.L", at: [0, -12.5, -10.5], toward: [0, -1, 0], mirror: true },
    { play: "hex-jet", on: ["ship", "ship-boost", "ship-roll", "ship-fire"], bone: "foot.L", at: [0.5, -8, -1], toward: [0, -1, 0], mirror: true },
    // Custom magic-spilling armor break effect.
    { play: "hex-shatter", on: "break" },
  ],
  parts: [
    // ---- Head: gothic pointed emerald hood + faceted iron sovereign mask
    { name: "hood", bone: "head", shape: "free", color: "emerald", mesh: free(hoodShell) },
    { name: "hoodspine", bone: "head", shape: "free", color: "gold", mesh: free(hoodSpine) },
    { name: "hoodbrim", bone: "head", shape: "free", color: "gold", mesh: free(hoodBrim) },
    {
      name: "hoodgem",
      bone: "head",
      shape: "plate",
      color: "magic",
      outline: polygon(6, 3),
      depth: 2.2,
      bevel: 0.4,
      pos: [0, 23.4, 14],
      rot: [-26, 0, 0],
    },
    { name: "mask", bone: "head", shape: "free", color: "iron", mesh: free(maskShell) },
    { name: "recess", bone: "head", shape: "ball", color: "obsidian", size: [24, 14, 12], pos: [0, 12.6, 8] },
    // Narrowed fierce glowing emerald eyes set deep inside the dark visor slit.
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "magic",
      outline: [
        [-4.2, -1.3],
        [1.8, -1.6],
        [4.8, 1.4],
        [3.6, 2.6],
        [-2.8, 0.9],
      ],
      depth: 1.8,
      bevel: 0.3,
      pos: [5.4, 12.8, 13.8],
      rot: [0, 18, 8],
      mirror: true,
    },
    {
      name: "browbar",
      bone: "head",
      shape: "box",
      color: "iron",
      size: [11, 2.4, 3.6],
      chamfer: 0.6,
      pos: [5.6, 16.4, 15.6],
      rot: [0, 14, 10],
      mirror: true,
    },
    // Vertical iron mouth-grille slits giving unmistakable armored-monarch presence.
    { name: "mouthwell", bone: "head", shape: "box", color: "obsidian", size: [11.6, 5.2, 2.4], chamfer: 0.5, pos: [0, 5.8, 15] },
    {
      name: "grille",
      bone: "head",
      shape: "box",
      color: "iron",
      size: [1.1, 5.4, 2.6],
      chamfer: 0.25,
      pos: [-4, 5.8, 15.8],
      copies: { n: 5, step: [2, 0, 0] },
    },
    { name: "cheekbolt", bone: "head", shape: "cyl", color: "gold", r: 1.6, h: 2.2, axis: "x", sides: 6, pos: [12.8, 7.6, 10], mirror: true },
    // Hood clasp ear studs connecting cowl to iron face mask, placed proud on the outer hood cheeks.
    {
      name: "cowlpin",
      bone: "head",
      shape: "plate",
      color: "gold",
      outline: polygon(6, 3.8),
      depth: 3.2,
      bevel: 0.5,
      pos: [20.2, 9.5, 5],
      rot: [0, 78, 0],
      mirror: true,
    },

    // ---- Chest: gunmetal cuirass, emerald royal mantle drape, twin gold clasps, hex core
    {
      name: "cuirass",
      bone: "chest",
      shape: "loft",
      color: "iron",
      corner: 0.36,
      rings: [
        { y: -1, w: 20, d: 15 },
        { y: 6, w: 27, d: 19, z: 0.6 },
        { y: 14, w: 30, d: 21, z: 0.4 },
        { y: 18.5, w: 24, d: 16 },
      ],
    },
    { name: "mantle", bone: "chest", shape: "box", color: "emerald", size: [33, 6.2, 22], taper: [0.92, 0.9], chamfer: 2, pos: [0, 15.2, -0.5] },
    { name: "collar", bone: "chest", shape: "cyl", color: "iron", r: 11.2, r2: 12, h: 4, sides: 8, pos: [0, 16.8, -3.2] },
    { name: "collartrim", bone: "chest", shape: "ring", color: "gold", r: 11.8, thick: 1, axis: "y", pos: [0, 17.8, -3.2] },
    // Twin signature round gold cloak clasps connected by a heavy curved gold chain.
    {
      name: "clasp",
      bone: "chest",
      shape: "cyl",
      color: "gold",
      r: 4.4,
      h: 2.8,
      axis: "z",
      sides: 12,
      pos: [10.4, 12.6, 10.6],
      rot: [-8, 16, 0],
      mirror: true,
    },
    {
      name: "claspin",
      bone: "chest",
      shape: "cyl",
      color: "magic",
      r: 2.1,
      h: 1.4,
      axis: "z",
      sides: 6,
      pos: [10.6, 12.6, 11.9],
      rot: [-8, 16, 0],
      mirror: true,
    },
    {
      name: "chain",
      bone: "chest",
      shape: "tube",
      color: "gold",
      r: 0.95,
      path: [
        [-9.8, 12.4, 11.2],
        [-5, 11.9, 12.6],
        [0, 11.6, 13],
        [5, 11.9, 12.6],
        [9.8, 12.4, 11.2],
      ],
    },
    // Glowing emerald hex arc-reactor chest emblem.
    {
      name: "corebezel",
      bone: "chest",
      shape: "plate",
      color: "obsidian",
      outline: polygon(6, 5.4),
      depth: 2.6,
      bevel: 0.4,
      pos: [0, 7.6, 10.2],
      weld: "cuirass",
    },
    { name: "corerim", bone: "chest", shape: "plate", color: "gold", outline: polygon(6, 4.4), depth: 2.4, bevel: 0.3, pos: [0, 7.6, 10.8] },
    { name: "core", bone: "chest", shape: "plate", color: "magic", outline: polygon(6, 3.3), depth: 2.2, bevel: 0.3, pos: [0, 7.6, 11.4] },
    {
      name: "surcoat",
      bone: "chest",
      shape: "plate",
      color: "emerald",
      outline: hexPlate(7.5, 11),
      depth: 2.2,
      bevel: 0.4,
      pos: [0, 7.6, 9.6],
      weld: "cuirass",
    },

    // ---- Shoulders & Arms: layered gothic iron pauldrons, armored gauntlets, emerald emitters
    { name: "pauldron", bone: "shoulder.L", shape: "free", color: "iron", mesh: free(pauldronShell) },
    { name: "pauldronband", bone: "shoulder.L", shape: "free", color: "gold", mesh: free(pauldronBand) },
    { name: "pauldroncrest", bone: "shoulder.L", shape: "free", color: "emerald", pos: [0, 0, -1.5], mesh: free(pauldronCrest) },
    {
      name: "pauldrongem",
      bone: "shoulder.L",
      shape: "plate",
      color: "magic",
      outline: polygon(6, 3.1),
      depth: 2.4,
      bevel: 0.4,
      pos: [19.4, 0.8, 0],
      rot: [0, 90, -10],
      weld: "pauldron",
    },
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "iron",
      corner: 0.34,
      rings: [
        { y: -11.6, w: 11.8, d: 12.6 },
        { y: -5, w: 10.6, d: 11.4 },
        { y: 1, w: 9, d: 9.8 },
      ],
    },
    { name: "cuffrim", bone: "foreArm.L", shape: "box", color: "gold", size: [13.2, 2.5, 14], chamfer: 0.6, pos: [0, -10.8, 0] },
    { name: "armcloth", bone: "foreArm.L", shape: "box", color: "emerald", size: [11.8, 3.2, 12.6], chamfer: 0.7, pos: [0, -2.2, 0] },
    { name: "handrune", bone: "hand.L", shape: "plate", color: "magic", outline: polygon(6, 2.4), depth: 1.8, bevel: 0.3, pos: [0, -1.5, 3.6] },

    // ---- Waist & Skirts: heavy belt, gold hex buckle, emerald royal tabard & tassets
    { name: "belt", bone: "hips", shape: "box", color: "iron", size: [21, 4.8, 15.6], chamfer: 1, pos: [0, 2, 0] },
    { name: "buckle", bone: "hips", shape: "plate", color: "gold", outline: polygon(6, 4.4), depth: 2.8, bevel: 0.4, pos: [0, 2, 7.6] },
    { name: "bucklegem", bone: "hips", shape: "plate", color: "magic", outline: polygon(6, 2.4), depth: 2, bevel: 0.3, pos: [0, 2, 8.6] },
    { name: "pelvisguard", bone: "hips", shape: "box", color: "emerald", size: [8.4, 9.2, 13.2], taper: [1.35, 1], chamfer: 1, pos: [0, -2, 0.2] },
    {
      name: "tabard",
      bone: "skirtF.L",
      shape: "plate",
      color: "emerald",
      outline: hexPlate(5.4, 15.5),
      depth: 2.6,
      bevel: 0.5,
      pos: [0.3, 0.5, 1.5],
      rot: [-5, 5, 0],
      inset: { color: "gold", margin: 1.8, lift: 0.45, face: "front" },
    },
    {
      name: "tasset",
      bone: "skirtS.L",
      shape: "plate",
      color: "iron",
      outline: hexPlate(6.4, 14.5),
      depth: 2.8,
      bevel: 0.5,
      pos: [1.8, 0.6, 0],
      rot: [0, 90, 8],
      inset: { color: "emerald", margin: 2, lift: 0.45, face: "both" },
    },
    {
      name: "rearcloak",
      bone: "skirtB",
      shape: "plate",
      color: "emerald",
      outline: [
        [-10, 2],
        [10, 2],
        [12, -10],
        [0, -18],
        [-12, -10],
      ],
      depth: 2.8,
      bevel: 0.6,
      pos: [0, 0.5, -1.4],
      rot: [6, 0, 0],
      inset: { color: "gold", margin: 2.6, lift: 0.45, face: "back" },
    },

    // ---- Legs: heavy gothic greaves, pointed hex kneecaps, calf jets, armored sabatons
    {
      name: "thigh",
      bone: "upperLeg.L",
      shape: "loft",
      color: "iron",
      corner: 0.38,
      rings: [
        { y: -12, w: 10.6, d: 11.8 },
        { y: -6, w: 12.6, d: 13.4 },
        { y: -1, w: 10.6, d: 11.4 },
      ],
    },
    {
      name: "greave",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "iron",
      corner: 0.34,
      rings: [
        { y: -13.4, w: 14.8, d: 15.8 },
        { y: -6, w: 13.4, d: 14.8 },
        { y: 1.5, w: 10.6, d: 10.6, z: 1.2 },
      ],
    },
    { name: "greaverim", bone: "lowerLeg.L", shape: "box", color: "gold", size: [15.4, 2.2, 16.4], chamfer: 0.7, pos: [0, -11.4, 0] },
    {
      name: "kneecap",
      bone: "lowerLeg.L",
      shape: "plate",
      color: "iron",
      outline: [
        [-4.8, 3],
        [0, 8],
        [4.8, 3],
        [5.4, -3],
        [0, -10.5],
        [-5.4, -3],
      ],
      depth: 3.4,
      bevel: 0.7,
      pos: [0, -0.5, 7.2],
      weld: "greave",
      inset: { color: "gold", margin: 1.6, lift: 0.4 },
    },
    { name: "kneegem", bone: "lowerLeg.L", shape: "plate", color: "magic", outline: polygon(6, 2), depth: 1.8, bevel: 0.3, pos: [0, -0.5, 9.2] },
    // Calf arcane thruster pods visible in both robot back view and ship aft view.
    {
      name: "calfjet",
      bone: "lowerLeg.L",
      shape: "lathe",
      color: "obsidian",
      sides: 6,
      pos: [0, -7, -10.5],
      profile: [
        [4.2, -5.5],
        [5, -4],
        [4, 0],
        [4.2, 5.5],
        [2, 8],
      ],
    },
    { name: "calfglow", bone: "lowerLeg.L", shape: "cyl", color: "magic", r: 3.3, h: 1.2, sides: 6, pos: [0, -12.4, -10.5] },
    // Broad armored medieval sabatons with pointed toes and emerald sole jets.
    {
      name: "boot",
      bone: "foot.L",
      shape: "box",
      color: "iron",
      size: [14.8, 6.8, 22],
      taper: [0.8, 0.65],
      shear: [0, -1.6],
      chamfer: 1.4,
      pos: [0.4, -4.1, 2.8],
    },
    { name: "toeguard", bone: "foot.L", shape: "box", color: "gold", size: [10.4, 3.6, 8], taper: [0.6, 0.6], chamfer: 0.8, pos: [0.4, -4.2, 11.4] },
    { name: "solejet", bone: "foot.L", shape: "cyl", color: "obsidian", r: 4.8, h: 2.2, sides: 6, pos: [0.4, -7.1, -1] },
    { name: "soleglow", bone: "foot.L", shape: "cyl", color: "magic", r: 3.6, h: 1.2, sides: 6, pos: [0.4, -7.8, -1] },

    // ---- Back: arcane reactor pack + massive floating-style hexagonal doom-magic halo ring
    { name: "pack", bone: "back", shape: "box", color: "iron", size: [21, 16, 11], taper: [0.9, 0.9], chamfer: 2, pos: [0, -4.5, -4.5] },
    { name: "packcap", bone: "back", shape: "plate", color: "emerald", outline: polygon(6, 7.2), depth: 3, bevel: 0.5, pos: [0, -4.5, -10] },
    { name: "packcore", bone: "back", shape: "plate", color: "magic", outline: polygon(6, 4.2), depth: 2.2, bevel: 0.4, pos: [0, -4.5, -11.2] },
    { name: "mast", bone: "back", shape: "box", color: "obsidian", size: [6.4, 24, 4.8], chamfer: 1, pos: [0, 12.5, -13.5], rot: [-12, 0, 0] },
    // Outer iron hexagonal frame + burning inner emerald rune ring + six radial gold rune spires.
    { name: "haloring", bone: "back", shape: "ring", color: "iron", r: 22.5, thick: 2.9, axis: "z", pos: HALO },
    { name: "haloglow", bone: "back", shape: "ring", color: "magic", r: 19.6, thick: 1.5, axis: "z", pos: HALO },
    { name: "halogold", bone: "back", shape: "ring", color: "gold", r: 24.4, thick: 1.1, axis: "z", pos: HALO },
    {
      name: "halospoke",
      bone: "back",
      shape: "box",
      color: "obsidian",
      size: [2.4, 15, 2],
      pos: [0, HALO[1] - 11.5, HALO[2]],
      copies: { n: 6, orbit: [0, 0, 60], orbitAt: HALO },
    },
    {
      name: "halospire",
      bone: "back",
      shape: "cyl",
      color: "gold",
      r: 2.2,
      r2: 0.4,
      h: 9.5,
      axis: "y",
      sides: 4,
      pos: [0, HALO[1] + 28, HALO[2]],
      copies: { n: 6, orbit: [0, 0, 60], orbitAt: HALO },
    },
    {
      name: "halonode",
      bone: "back",
      shape: "ball",
      color: "fel",
      size: [4.2, 4.2, 3.6],
      pos: [0, HALO[1] + 23.2, HALO[2]],
      copies: { n: 6, orbit: [0, 0, 60], orbitAt: HALO },
    },
    { name: "halohub", bone: "back", shape: "plate", color: "gold", outline: polygon(6, 5.8), depth: 4, bevel: 0.6, pos: HALO },
    { name: "halocore", bone: "back", shape: "plate", color: "magic", outline: polygon(6, 3.4), depth: 4.8, bevel: 0.4, pos: HALO },

    // ---- Wing.L (mirrored to .R): split emerald royal cloak that swings flat into dreadnought delta wings
    { name: "capehinge", bone: "wing.L", shape: "cyl", color: "gold", r: 4.2, h: 6, axis: "z", sides: 6, pos: [2, -3, -4.5] },
    {
      name: "cape",
      bone: "wing.L",
      shape: "plate",
      color: "emerald",
      outline: capeOutline,
      depth: 2.8,
      bevel: 0.6,
      pos: [2.5, 0, -6],
      rot: [4, 0, 0],
      inset: { color: "obsidian", margin: 2.6, lift: 0.35, face: "front" },
    },
    {
      name: "caperim",
      bone: "wing.L",
      shape: "plate",
      color: "gold",
      outline: capeTrimOutline,
      depth: 3.4,
      bevel: 0.5,
      pos: [2.5, 0, -6],
      rot: [4, 0, 0],
    },
    {
      name: "caperune",
      bone: "wing.L",
      shape: "plate",
      color: "magic",
      outline: capeRuneOutline,
      depth: 3.7,
      bevel: 0.4,
      pos: [2.5, 0, -6],
      rot: [4, 0, 0],
    },
  ],
});
