import type { BufferGeometry } from "three";
import { aim, defineMech, free, group, lerp, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { axe, claw, flame, ladder } from "../parts/axe.ts";

const TURN = Math.PI * 2;

// Helmet: eight ridges run up the crown, the brim dips over the eyes and runs out into a long tail behind.
const dome = (k: number, grow = 0): Vec3[] =>
  range(32, (i) => {
    const a = (i / 32) * TURN,
      r = Math.cos(k * 1.42) ** 0.62 * (i % 4 === 0 ? 1.05 : 0.985);
    return [Math.sin(a) * (15.6 * r + grow), 17 + 19 * Math.sin(k * 1.5), Math.cos(a) * (17 * r + grow) - 1];
  });
const crown = skin(range(7, (_, k) => dome(k)));
const hatband = skin([dome(0.2, 0.9), dome(0.33, 0.9)]);
const rim = (reach: number, drop: number): Vec3[] =>
  range(40, (i) => {
    const a = (i / 40) * TURN,
      c = Math.cos(a),
      back = Math.max(0, -c) ** 1.6,
      beak = Math.exp(-((Math.min(a, TURN - a) / 0.42) ** 2));
    const out = lerp(14, c > 0 ? 20 + 2.6 * beak : 20 + 7.4 * back, reach);
    return [Math.sin(a) * lerp(14, 21, reach) * (1 - 0.12 * back), 20.4 + drop - reach * (4.2 * beak + 13 * back), c * out - 0.6];
  });
const brim = skin([rim(0, -2.4), rim(0.55, -1.8), rim(1, -1.4), rim(1, 0.4), rim(0.5, 1.8), rim(0, 3)]);

// The comb: an axe head let into the crown, its edge to the sky, leaning back.
const comb = axe({ length: 27, neck: 17, flare: 39, thick: 7, thin: 1, bulge: 9, curve: 1.7 });
const COMB = (g: BufferGeometry) => put(g, [0, 0, 0], [0, 90, 0]);

// Shoulder: the axe faces the front, its edge out and up.
const bit = axe({ length: 25, neck: 14, flare: 27, thick: 17, thin: 1.4, bulge: 5, curve: 2 });
const SHOULDER: Vec3 = aim([1, 0.8, -0.1], [0, 0.1, 1]);

const front = axe({ length: 15.4, neck: 8.6, flare: 14, thick: 3.6, thin: 1.8, bulge: 3 });
const side = axe({ length: 15, neck: 12, flare: 17, thick: 4.4, thin: 1.8, bulge: 3 });
const rear = axe({ length: 22, neck: 17, flare: 28, thick: 3.6, thin: 1.8, bulge: 4 });
const knee = axe({ length: 10.4, neck: 6.4, flare: 13, thick: 4.4, thin: 1.6, bulge: 3 });

const steps = ladder({ length: 46, width: 11, rungs: 7, rail: 2.4 });
const hook = put(claw(6.4, 1.9), [-3, 44, 0]);

export default defineMech({
  name: "tocsin",
  title: "Tocsin",
  concept:
    "A fire captain who brought the whole engine with him: when the alarm bell rings he goes in first and comes out last. Every plate is the head of a fire axe, a thick neck that flares to one bright curved edge.",
  palette: {
    chrome: { color: "#e6aa00", finish: "gloss" },
    coat: { color: "#1d2c4e", finish: "armor" },
    signal: { color: "#c42318", finish: "gloss" },
    steel: { color: "#c3ccd6", finish: "metal" },
    band: { color: "#eef1ea", finish: "matte" },
    ink: { color: "#10131b", finish: "matte" },
    brass: { color: "#c98a2c", finish: "metal" },
    eye: { color: "#7fe6ff", finish: "glow" },
  },
  theme: { main: "chrome", second: "coat", accent: "signal" },
  omitFrame: ["neck"],
  slots: { "hand.R": "firebranch", "arm.L": "double-bit" },
  mounts: { "arm.L": { pos: [0, -4, 4], rot: [28, -34, 0] } },
  loose: { wing: 0.6 },
  skill: { move: "call", title: "Geyser" },
  effects: [
    { play: "geyser", on: ["call"], bone: "root", at: [0, 1, 80], toward: [0, 1, 0] },
    { play: "ember-breath", on: "always", bone: "head", at: [0, 30, -4], toward: [0, 1, 0] },
    { play: "bell-toll", on: ["run", "boost"], bone: "head", at: [20.8, 4, 2], toward: [1, 0, 0] },
    { play: "steam-burst", on: "hit" },
  ],
  parts: [
    // head
    {
      name: "skullbase",
      bone: "head",
      shape: "loft",
      color: "ink",
      corner: 0.3,
      rings: [
        { y: -2, w: 16, d: 18, z: -1 },
        { y: 5, w: 25, d: 25, z: -1 },
        { y: 18.4, w: 25, d: 26, z: -0.6 },
      ],
    },
    { name: "crown", bone: "head", shape: "free", color: "chrome", mesh: free(crown) },
    { name: "brim", bone: "head", shape: "free", color: "chrome", mesh: free(brim) },
    { name: "hatband", bone: "head", shape: "free", color: "coat", mesh: free(hatband) },
    { name: "comb", bone: "head", shape: "free", color: "signal", pos: [0, 28, -2], rot: [-10, 0, 0], mesh: free(COMB(comb.body(0.84))) },
    { name: "combedge", bone: "head", shape: "free", color: "steel", pos: [0, 28, -2], rot: [-10, 0, 0], mesh: free(COMB(comb.edge(0.8))) },
    {
      name: "frontpiece",
      bone: "head",
      shape: "plate",
      color: "steel",
      outline: [
        [-3.4, -4],
        [3.4, -4],
        [4.2, 1],
        [6.8, 6.4],
        [0, 9],
        [-6.8, 6.4],
        [-4.2, 1],
      ],
      depth: 2.2,
      bevel: 0.5,
      pos: [0, 25.4, 15.8],
      rot: [-24, 0, 0],
      inset: { color: "coat", margin: 1.3, lift: 0.5 },
      weld: "crown",
    },
    { name: "badge", bone: "head", shape: "free", color: "signal", pos: [0, 27.4, 15.8], rot: [-24, 0, 0], mesh: free(flame(1, 0.33)) },
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "eye",
      outline: [
        [-3.6, -1.8],
        [3, -2],
        [4.6, 2.4],
        [-3.4, 0.6],
      ],
      depth: 2,
      bevel: 0.3,
      pos: [6.4, 11.6, 13.4],
      rot: [0, 18, 0],
      mirror: true,
    },
    {
      name: "cheek",
      bone: "head",
      shape: "free",
      color: "chrome",
      mirror: true,
      mesh: free(
        skin([
          [
            [12, 19, 10],
            [16.4, 19, 7],
            [16.4, 19, -9],
            [12, 19, -9],
          ],
          [
            [12, 11, 12],
            [16.8, 11, 9],
            [16.8, 11, -9],
            [12, 11, -9],
          ],
          [
            [8, 4, 16.4],
            [14.6, 4, 12],
            [15.4, 4, -8],
            [9, 4, -8],
          ],
          [
            [5, -2.4, 17],
            [10, -2.4, 12.4],
            [11, -2.4, -5],
            [6, -2.4, -5],
          ],
        ]),
      ),
    },
    // the cloth that keeps sparks off the neck
    {
      name: "neckcape",
      bone: "head",
      shape: "loft",
      color: "coat",
      corner: 0.3,
      rings: [
        { y: 2.4, w: 22, d: 8, z: -11.4 },
        { y: 7, w: 24.6, d: 10, z: -10.6 },
        { y: 16, w: 26, d: 12, z: -9 },
      ],
    },
    {
      name: "capeband",
      bone: "head",
      shape: "loft",
      color: "band",
      corner: 0.3,
      rings: [
        { y: 4, w: 23.8, d: 9.8, z: -11 },
        { y: 6.8, w: 25.4, d: 10.6, z: -10.7 },
      ],
    },
    // the breathing mask
    {
      name: "mask",
      bone: "head",
      shape: "loft",
      color: "coat",
      corner: 0.3,
      rings: [
        { y: -3.6, w: 9, d: 8, z: 14 },
        { y: 2, w: 13, d: 10, z: 14.4 },
        { y: 7.4, w: 9, d: 7, z: 13.6 },
      ],
    },
    {
      name: "filter",
      bone: "head",
      shape: "cyl",
      color: "steel",
      r: 3.5,
      h: 4,
      axis: "z",
      sides: 12,
      pos: [6, 0.4, 18],
      rot: [8, 34, 0],
      mirror: true,
    },
    {
      name: "filterface",
      bone: "head",
      shape: "cyl",
      color: "signal",
      r: 2.3,
      h: 1,
      axis: "z",
      sides: 12,
      pos: [7.3, 0.1, 19.9],
      rot: [8, 34, 0],
      mirror: true,
    },
    {
      name: "grille",
      bone: "head",
      shape: "box",
      color: "steel",
      size: [4.4, 1, 2],
      chamfer: 0.3,
      pos: [0, 0, 19.4],
      copies: { n: 3, step: [0, 2, -0.1] },
    },
    // the bell that gives him his name, on the left of the helmet only
    { name: "bellarm", bone: "head", shape: "box", color: "steel", size: [8, 2, 3], chamfer: 0.5, pos: [19, 14, 2] },
    {
      name: "bell",
      bone: "head",
      shape: "lathe",
      color: "brass",
      sides: 16,
      profile: [
        [0, 5],
        [1.6, 4.8],
        [2.8, 3],
        [3.2, -1],
        [4.6, -3.6],
        [3.8, -3.6],
        [0, -1],
      ],
      pos: [20.8, 9.4, 2],
    },
    { name: "clapper", bone: "head", shape: "ball", color: "signal", size: [2.6, 3.4, 2.6], pos: [20.8, 6.4, 2], weld: "bell" },

    // chest
    {
      name: "jacket",
      bone: "chest",
      shape: "loft",
      color: "chrome",
      corner: 0.24,
      rings: [
        { y: -3, w: 19, d: 15 },
        { y: 4, w: 25, d: 20, z: 0.5 },
        { y: 13, w: 30, d: 22, z: 0.5 },
        { y: 17, w: 24, d: 18 },
      ],
    },
    {
      name: "placket",
      weld: "jacket",
      bone: "chest",
      shape: "plate",
      color: "coat",
      outline: [
        [-4.4, -6.4],
        [4.4, -6.4],
        [5.4, 2],
        [9, 9],
        [-9, 9],
        [-5.4, 2],
      ],
      depth: 2.4,
      pos: [0, 6, 11.6],
      rot: [-6, 0, 0],
    },
    {
      name: "clasp",
      bone: "chest",
      shape: "box",
      color: "steel",
      size: [9.4, 2.4, 2.4],
      chamfer: 0.6,
      pos: [0, 2, 12.9],
      copies: { n: 3, step: [0, 4.7, 0.2] },
    },
    {
      name: "chestband",
      weld: "jacket",
      bone: "chest",
      shape: "box",
      color: "band",
      size: [7, 3, 2],
      pos: [9.6, 4.6, 9.8],
      rot: [0, 22, 0],
      mirror: true,
    },
    {
      name: "collar",
      bone: "chest",
      shape: "free",
      color: "coat",
      mirror: true,
      mesh: free(
        skin([
          [
            [4, 14, 11],
            [10, 14, 9],
            [12, 14, -9],
            [0, 14, -11],
            [0, 14, -7],
            [5, 14, 4],
          ],
          [
            [6, 17, 11.4],
            [12, 17, 8.4],
            [14, 17, -10],
            [0, 18.6, -13],
            [0, 18.6, -10],
            [7, 18, 4],
          ],
        ]),
      ),
    },
    // shoulders and arms
    { name: "shoulderhead", bone: "shoulder.L", shape: "free", color: "chrome", pos: [0, -3, 0], rot: SHOULDER, mesh: free(bit.body(0.88)) },
    { name: "shoulderedge", bone: "shoulder.L", shape: "free", color: "steel", pos: [0, -3, 0], rot: SHOULDER, mesh: free(bit.edge(0.84)) },
    {
      name: "shoulderfield",
      bone: "shoulder.L",
      shape: "free",
      color: "coat",
      pos: [0, -3, 0],
      rot: SHOULDER,
      mesh: free(group(bit.field(0.66, 0.34, 0.72, 0.5, 1), bit.field(0.66, 0.34, 0.72, 0.5, -1))),
    },
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "chrome",
      corner: 0.3,
      pos: [1, 0, 0],
      rings: [
        { y: -12, w: 10, d: 10.6 },
        { y: -5, w: 11, d: 11.6 },
        { y: 1, w: 13.4, d: 14 },
      ],
    },
    {
      name: "armband",
      bone: "foreArm.L",
      shape: "loft",
      color: "band",
      corner: 0.3,
      pos: [1, 0, 0],
      rings: [
        { y: -6.6, w: 11.8, d: 12.4 },
        { y: -3.8, w: 12.4, d: 13 },
      ],
    },
    // hips
    { name: "belt", bone: "hips", shape: "box", color: "coat", size: [20, 5, 15], chamfer: 1.6, pos: [0, 2.4, 0] },
    {
      name: "buckle",
      bone: "hips",
      shape: "box",
      color: "steel",
      size: [8, 5.4, 3],
      chamfer: 0.8,
      pos: [0, 1.4, 8.6],
      inset: { color: "signal", margin: 1.2 },
    },
    { name: "crotch", bone: "hips", shape: "box", color: "coat", size: [8, 9, 12], taper: [1.3, 1], pos: [0, -3, 0] },
    { name: "frontskirt", bone: "skirtF.L", shape: "free", color: "chrome", pos: [1.7, 1.6, 1.8], rot: [167, 0, -7], mesh: free(front.body()) },
    {
      name: "sideskirt",
      bone: "skirtS.L",
      shape: "free",
      color: "coat",
      pos: [-0.6, 2, 0],
      rot: aim([0.1, -1, 0], [1, 0.2, 0]),
      mesh: free(side.body()),
    },
    {
      name: "rearskirt",
      bone: "skirtB",
      shape: "free",
      color: "chrome",
      pos: [0, 3, -1],
      rot: aim([0, -1, -0.24], [0, -0.24, 1]),
      mesh: free(rear.body()),
    },
    {
      name: "rearband",
      bone: "skirtB",
      shape: "free",
      color: "band",
      pos: [0, 3, -1],
      rot: aim([0, -1, -0.24], [0, -0.24, 1]),
      mesh: free(rear.field(1, 0.5, 0.68, 0.4, -1)),
    },
    {
      name: "frontband",
      bone: "skirtF.L",
      shape: "free",
      color: "band",
      pos: [1.7, 1.6, 1.8],
      rot: [167, 0, -7],
      mesh: free(front.field(1, 0.52, 0.72, 0.4, -1)),
    },
    // legs
    {
      name: "trouser",
      bone: "upperLeg.L",
      shape: "loft",
      color: "coat",
      corner: 0.3,
      rings: [
        { y: -12, w: 12, d: 13 },
        { y: -7, w: 13.4, d: 14 },
        { y: -1, w: 10.6, d: 11 },
      ],
    },
    {
      name: "shin",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "chrome",
      corner: 0.26,
      rings: [
        { y: -14, w: 18.4, d: 19, z: -0.6 },
        { y: -9, w: 15, d: 16, z: -0.4 },
        { y: 1.5, w: 12.4, d: 12, z: 0.6 },
      ],
    },
    { name: "kneeaxe", bone: "lowerLeg.L", shape: "free", color: "signal", pos: [0, -7.4, 7.4], rot: [-9, 0, 0], mesh: free(knee.body()) },
    {
      name: "boot",
      bone: "foot.L",
      shape: "box",
      color: "coat",
      size: [17, 7.6, 24],
      taper: [0.8, 0.66],
      shear: [0, -2.4],
      chamfer: 1.6,
      pos: [0.5, -3.8, 2.4],
    },
    { name: "toecap", bone: "foot.L", shape: "ball", color: "chrome", size: [16.4, 12, 15], cut: 0.5, pos: [0.5, -3.6, 11.6] },
    { name: "sole", bone: "foot.L", shape: "box", color: "ink", size: [18.4, 2, 27.4], chamfer: 0.6, pos: [0.5, -7, 4] },
    // back: hose reel over two pump outlets
    { name: "packframe", bone: "back", shape: "box", color: "coat", size: [22, 18, 9], chamfer: 2, pos: [0, -3, -3] },
    { name: "drum", bone: "back", shape: "cyl", color: "ink", r: 6, h: 18, axis: "x", sides: 20, pos: [0, -2, -12] },
    {
      name: "hose",
      bone: "back",
      shape: "ring",
      color: "signal",
      r: 7,
      thick: 3,
      axis: "x",
      pos: [-6.6, -2, -12],
      copies: { n: 6, step: [2.65, 0, 0] },
    },
    { name: "flange", bone: "back", shape: "cyl", color: "steel", r: 11, h: 1.8, axis: "x", sides: 24, pos: [9.4, -2, -12], mirror: true },
    { name: "hub", bone: "back", shape: "cyl", color: "signal", r: 4, h: 2, axis: "x", sides: 6, pos: [10.8, -2, -12], mirror: true },
    {
      name: "outlet",
      bone: "back",
      shape: "lathe",
      color: "steel",
      profile: [
        [0, 3],
        [2.6, 3],
        [2.8, 0],
        [4.8, -6],
        [4, -6],
        [0, -2],
      ],
      pos: [6, -14, -5],
      rot: [16, 0, 0],
      mirror: true,
    },
    // two scaling ladders for wings
    {
      name: "ladderarm",
      bone: "wing.L",
      shape: "tube",
      color: "steel",
      r: 2,
      straight: true,
      path: [
        [-3, -3, 0],
        [5, -5, -3],
        [9, -4.5, -7],
      ],
    },
    {
      name: "ladder",
      bone: "wing.L",
      shape: "free",
      color: "steel",
      pos: [5, -10, -9],
      rot: aim([0.62, 1, -0.12], [0, 0, 1]),
      mesh: free([{ geometry: steps.rails }, { geometry: steps.rungs, color: "signal" }, { geometry: hook }]),
    },
  ],
});
