import { BoxGeometry } from "three";
import type { BufferGeometry } from "three";
import { cut, defineMech, each, free, inlay, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { lay, nib, stroke } from "../parts/nib.ts";

const UP: Vec3 = [0, 1.4, 0]; // the whole head, clear of the ruff

// ---- head: a pen cap with a window cut in it
const capRing = (y: number, w: number, front: number, back: number): Vec3[] =>
  range(24, (i): Vec3 => {
    const a = (i / 24) * Math.PI * 2,
      s = Math.sin(a),
      c = Math.cos(a),
      sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.8;
    return [sq(s) * w, y, c > 0 ? sq(c) * front : sq(c) * back];
  });
const cap = cut(
  skin([
    capRing(0, 14.8, 13, 16),
    capRing(4, 16.4, 15, 18),
    capRing(10, 17.2, 16.6, 18.6),
    capRing(18, 17, 16.8, 18),
    capRing(24, 15.4, 15.4, 16.6),
    capRing(29, 12, 12, 13.6),
    capRing(31.9, 7, 7, 8.4),
    capRing(32.8, 3, 3, 3.6),
  ]),
  put(new BoxGeometry(25, 24, 20), [0, 4.6, 16]),
);
const noseNib = nib({ length: 27, width: 12.5, curve: 3, thick: 1.6, tail: 0.6, belly: 0.36, sweep: -7 });
const nose = (g: BufferGeometry) => lay(g, [0, -1, 0.3], [0, 0.3, 1], [0, 29, 13]);

// ---- the quill behind the ear. Along +y, face to +z; the barbs hang back towards the foot.
const PLUME = 53;
const plumeRow = (t: number): Vec3[] => {
  const y = t * PLUME,
    bend = -11 * t * t, // the whole feather leans over, sideways
    body = t < 0.3 ? 0 : Math.sin((Math.PI * ((t - 0.3) / 0.7) ** 0.62) ** 1) ** 0.75,
    notch = (n: number) => 1 - 0.34 * Math.max(0, 1 - Math.abs(t - n) / 0.035),
    wl = 0.8 + 9.4 * body * notch(0.62),
    wr = 0.8 + 6.4 * body * notch(0.52) * notch(0.78),
    th = 0.75;
  return [
    [bend - wl, y - wl * 0.55, -th],
    [bend - wl, y - wl * 0.55, th * 0.6],
    [bend, y, th + 0.5],
    [bend + wr, y - wr * 0.7, th * 0.6],
    [bend + wr, y - wr * 0.7, -th],
    [bend, y, -th - 0.5],
  ];
};
const plume = skin(range(26, (_, t) => plumeRow(0.22 + 0.78 * t)));
const plumeTip = inlay(plume, put(new BoxGeometry(60, 40, 20), [0, 63, 0]), 0.4);
const spine = stroke(
  range(7, (_, k): Vec3 => {
    const t = 0.06 + 0.88 * k;
    return [-11 * t * t, t * PLUME, 0];
  }),
  1.9,
);
// its cut end is a nib too, wet and ready
const quillNib = put(nib({ length: 13, width: 4.6, curve: 1, thick: 1.4, tail: 0.6, belly: 0.4 }).hull, [0, 10, 0.4], [0, 0, 180]);
const behindEar = (g: BufferGeometry) => lay(g, [-0.1, 0.9, -0.36], [-0.62, 0, 0.78], [-15.4, 1.6, 10.6]);

// ---- chest: the big engraved nib
const bibNib = nib({ length: 19, width: 17, curve: 2, thick: 3, tail: 0.86, belly: 0.3 });
const bibRim = nib({ length: 20.4, width: 20.4, curve: 2, thick: 3, tail: 0.86, belly: 0.3 });
const bib = (z: number) => (g: BufferGeometry) => lay(g, [0, -1, -0.16], [0, -0.16, 1], [0, 15.6 + (z < 1 ? 0.8 : 0), 10 + z]);

// ---- shoulder: a nib that points out and up, over a smaller paper one
const wing = nib({ length: 32, width: 24, curve: 6, thick: 2.4, tail: 0.8, belly: 0.3, sweep: 4 });
const under = nib({ length: 22, width: 20, curve: 5, thick: 2, tail: 0.8, belly: 0.32, sweep: 3 });
const out = (deg: number, at: Vec3) => (g: BufferGeometry) => {
  const a = (deg * Math.PI) / 180;
  return lay(g, [Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], at);
};
const up = out(18, [-2.6, -1.2, 0]),
  lower = out(-4, [-1, -2.2, 0]);

// ---- skirts, knees, tail
const petal = nib({ length: 18, width: 13, curve: 2, thick: 2.2, tail: 0.72, belly: 0.4 });
const petalDown = (g: BufferGeometry) => lay(g, [0.12, -1, 0.26], [0.1, 0.26, 1], [0.2, 2.6, 0]);
const hipDown = (g: BufferGeometry) => lay(g, [0.2, -1, -0.12], [1, 0.2, 0], [-1.4, 3, 0]);
const tail = nib({ length: 27, width: 20, curve: 3.4, thick: 2.2, tail: 0.76, belly: 0.4, sweep: 3 });
const tailDown = (g: BufferGeometry) => lay(g, [0, -1, -0.4], [0, 0.4, -1], [0, 3, 0.6]);
const knee = nib({ length: 17, width: 11, curve: 2.6, thick: 2, tail: 0.6, belly: 0.4 });
const kneeUp = (g: BufferGeometry) => lay(g, [0, 1, 0.12], [0, -0.12, 1], [0, -8, 4.6]);

const emblem = nib({ length: 7.6, width: 6, curve: 0.6, thick: 1.2, tail: 0.7, belly: 0.36 });

// ---- shoe: a nib with a flat sole
const shoe = (t0: number, off: number) =>
  skin(
    range(13, (_, k): Vec3[] => {
      const t = t0 + (1 - t0) * k,
        z = -9.6 + 29 * t + off,
        s = Math.max(0, (t - 0.42) / 0.58),
        w = off + 7.8 * (t < 0.42 ? 0.84 + 0.38 * t : 0.04 + 0.96 * (0.5 + 0.5 * Math.cos(Math.PI * s)) ** 0.8),
        top = off + 0.8 - 7 * s ** 1.15 + (t < 0.2 ? -2 * (0.2 - t) : 0);
      return [
        [w * 0.94, -7.7 - 0.6 * off, z],
        [w, -5.6, z],
        [w * 0.55, (top - 5.6) / 2 + 1.6, z],
        [0, top, z],
        [-w * 0.55, (top - 5.6) / 2 + 1.6, z],
        [-w, -5.6, z],
        [-w * 0.94, -7.7 - 0.6 * off, z],
      ];
    }),
  );

export default defineMech({
  name: "colophon",
  title: "Colophon",
  concept:
    "A royal scribe who guards the treaty it wrote: helmet a pen cap, quill behind the ear, ink bottle on its back, and every plate a nib dipped in gold.",
  palette: {
    ink: { color: "#1c37b8", finish: "gloss" },
    paper: "#ece2cb",
    gilt: { color: "#eab54e", finish: "metal" },
    ebonite: { color: "#17171f", finish: "gloss" },
    dark: { color: "#101018", finish: "matte" },
    wet: { color: "#7df3ff", finish: "glow" },
    frame: { color: "#3a3d49", finish: "frame" },
  },
  theme: { main: "ink", second: "paper", accent: "gilt" },
  omitFrame: ["neck", "wingmount"],
  mounts: { "arm.L": { pos: [2.5, -2, 2], rot: [0, -30, -8] } },
  slots: { "hand.R": "countersign", "arm.L": "broadnib" },
  skill: { move: "open", title: "The last word" },
  effects: [
    { play: "last-word", on: ["open@hit"], bone: "root", at: [0, 56, 4], toward: [0, 0.8, 1] },
    // Without somebody to fall on, it lands in front of him.
    { play: "full-stop", on: ["open@hit"], bone: "root", at: [0, 1, 120], toward: [0, 1, 0] },
  ],
  loose: { skirtS: 0.6 },
  parts: [
    // head
    { name: "cap", bone: "head", shape: "free", color: "ink", pos: UP, mesh: free(cap) },
    { name: "capband", bone: "head", shape: "free", color: "gilt", pos: UP, mesh: free(inlay(cap, put(new BoxGeometry(60, 4, 60), [0, 3.4, 0]))) },
    { name: "recess", bone: "head", shape: "box", color: "dark", size: [27, 19, 16], chamfer: 3, pos: [0, 10, 3.4] },
    { name: "nosenib", bone: "head", shape: "free", color: "gilt", pos: UP, mesh: free(nose(noseNib.hull)) },
    { name: "noseslit", bone: "head", shape: "free", color: "dark", pos: UP, mesh: free(nose(noseNib.slit(0.9, 0.4, 0.97, 0.18))) },
    { name: "nosehole", bone: "head", shape: "free", color: "wet", pos: UP, mesh: free(nose(noseNib.hole(1.7, 0.36, 0.6))) },
    {
      name: "eye",
      bone: "head",
      shape: "plate",
      color: "wet",
      outline: [
        [-3.2, -1.6],
        [2.6, -1.8],
        [4.4, 2.8],
        [-3.2, 0.6],
      ],
      depth: 2,
      bevel: 0.3,
      pos: [7.6, 11.6, 11.8],
      rot: [0, 12, 0],
      mirror: true,
    },
    {
      name: "brow",
      bone: "head",
      shape: "free",
      color: "ink",
      mirror: true,
      mesh: free(
        skin([
          [
            [1, 14.4, 17.6],
            [1, 19, 16.6],
            [1, 19.4, 12],
            [1, 14.8, 12],
          ],
          [
            [8, 16.2, 18.8],
            [8, 20.4, 16],
            [8, 20.4, 11],
            [8, 16.6, 11],
          ],
          [
            [15, 18.4, 13.8],
            [15, 21.6, 11],
            [15, 21.6, 6],
            [15, 18.4, 6],
          ],
          [
            [18.4, 19, 4],
            [18.4, 20.4, 3],
            [16, 20.4, -4],
            [16, 19, -4],
          ],
        ]),
      ),
    },
    {
      name: "jaw",
      bone: "head",
      shape: "loft",
      color: "paper",
      corner: 0.34,
      rings: [
        { y: -1.2, w: 12, d: 13, z: 5.4 },
        { y: 1.6, w: 18, d: 18, z: 5 },
        { y: 6.8, w: 21, d: 19, z: 3.6 },
      ],
    },
    {
      name: "jawline",
      bone: "head",
      shape: "box",
      color: "dark",
      size: [1, 4.4, 3],
      chamfer: 0.2,
      pos: [4.6, 3.6, 13.4],
      rot: [0, 20, 0],
      mirror: true,
      copies: { n: 2, step: [2.6, 0.3, -1.6] },
    },
    { name: "eardisc", bone: "head", shape: "cyl", color: "gilt", r: 5, r2: 4.2, h: 4, axis: "x", sides: 20, pos: [17.4, 10.4, -2], mirror: true },
    {
      name: "clip",
      bone: "head",
      shape: "tube",
      color: "gilt",
      r: [2, 1.9, 1.6, 1.4],
      path: [
        [0, 34.4, 4],
        [0, 37.4, -3],
        [0, 31.4, -17],
        [0, 14.4, -20.6],
      ],
    },
    { name: "clipball", bone: "head", shape: "ball", color: "gilt", size: [4.8, 4.8, 4.8], pos: [0, 12.8, -20] },
    { name: "plume", bone: "head", shape: "free", color: "paper", pos: UP, mesh: free(behindEar(plume)) },
    { name: "plumetip", bone: "head", shape: "free", color: "ink", pos: UP, mesh: free(behindEar(plumeTip)) },
    { name: "quillnib", bone: "head", shape: "free", color: "gilt", pos: UP, mesh: free(behindEar(quillNib)) },
    { name: "plumespine", bone: "head", shape: "free", color: "gilt", pos: UP, mesh: free(behindEar(spine)) },
    // chest
    {
      name: "coat",
      bone: "chest",
      shape: "loft",
      color: "ink",
      corner: 0.32,
      rings: [
        { y: -4, w: 17, d: 14 },
        { y: 5, w: 27, d: 20 },
        { y: 13, w: 29, d: 22 },
        { y: 15, w: 20, d: 15 },
      ],
    },
    { name: "vestrim", bone: "chest", shape: "free", color: "gilt", mesh: free(bib(0.2)(bibRim.hull)) },
    { name: "vest", bone: "chest", shape: "free", color: "ebonite", mesh: free(bib(1.2)(bibNib.hull)) },
    { name: "vestslit", bone: "chest", shape: "free", color: "gilt", mesh: free(bib(1.2)(bibNib.slit(0.9, 0.42, 0.95, 0.5))) },
    { name: "vesthole", bone: "chest", shape: "free", color: "wet", mesh: free(bib(1.2)(bibNib.hole(2, 0.4, 0.8))) },
    {
      name: "ruff",
      note: "a collar of folded paper: every second fold stands out",
      bone: "chest",
      shape: "free",
      color: "paper",
      mesh: free(
        skin(
          each([0, 1, 0.12], (t, k): Vec3[] =>
            range(26, (i): Vec3 => {
              const a = (i / 26) * Math.PI * 2,
                r = 9 + 7 * t + (i % 2 ? -0.8 : 1.6) * t;
              return [Math.sin(a) * r * 1.08, 14 + [0, 3.4, 2.5][k]! + (i % 2 ? -1.1 : 1.1) * t, Math.cos(a) * r * 0.88];
            }),
          ),
        ),
      ),
    },
    // shoulders, arms
    { name: "shoulderball", bone: "shoulder.L", shape: "ball", color: "ebonite", size: [15, 14, 15], pos: [5, -3, 0] },
    {
      name: "wingnib",
      note: "stands open over the paper nib on purpose, like two feathers; its tail is sunk in the shoulder",
      bone: "shoulder.L",
      shape: "free",
      color: "ink",
      mesh: free(up(wing.hull)),
    },
    { name: "wingtip", bone: "shoulder.L", shape: "free", color: "gilt", mesh: free(up(wing.tip(0.72))) },
    { name: "wingslit", bone: "shoulder.L", shape: "free", color: "dark", mesh: free(up(wing.slit(1, 0.4, 0.97))) },
    { name: "winghole", bone: "shoulder.L", shape: "free", color: "dark", mesh: free(up(wing.hole(2, 0.36))) },
    { name: "undernib", bone: "shoulder.L", shape: "free", color: "paper", mesh: free(lower(under.hull)) },
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "ink",
      corner: 0.32,
      rings: [
        { y: -10, w: 12.6, d: 12.6 },
        { y: -4, w: 11, d: 11.4 },
        { y: 1, w: 8.4, d: 9 },
      ],
    },
    { name: "cuff", bone: "foreArm.L", shape: "box", color: "paper", size: [13.4, 2.6, 13.4], chamfer: 1, pos: [0, -10.6, 0] },
    { name: "armpanel", bone: "foreArm.L", shape: "box", color: "ebonite", size: [2, 7, 6], chamfer: 0.6, pos: [5.4, -4.6, 0], rot: [0, 0, 8] },
    // hips
    { name: "belt", bone: "hips", shape: "box", color: "ebonite", size: [19, 5, 14], chamfer: 1.6, pos: [0, 2.4, 0] },
    { name: "crotch", bone: "hips", shape: "box", color: "ebonite", size: [8, 9, 12], taper: [1.3, 1], pos: [0, -3.4, 0] },
    { name: "frontnib", bone: "skirtF.L", shape: "free", color: "ink", mesh: free(petalDown(petal.hull)) },
    { name: "fronttip", bone: "skirtF.L", shape: "free", color: "gilt", mesh: free(petalDown(petal.tip(0.72))) },
    { name: "frontslit", bone: "skirtF.L", shape: "free", color: "dark", mesh: free(petalDown(petal.slit(0.8, 0.4, 0.96))) },
    { name: "sidenib", bone: "skirtS.L", shape: "free", color: "ink", mesh: free(hipDown(petal.hull)) },
    { name: "sidetip", bone: "skirtS.L", shape: "free", color: "gilt", mesh: free(hipDown(petal.tip(0.72))) },
    { name: "tailnib", bone: "skirtB", shape: "free", color: "ink", mesh: free(tailDown(tail.hull)) },
    { name: "tailtip", bone: "skirtB", shape: "free", color: "gilt", mesh: free(tailDown(tail.tip(0.72))) },
    { name: "tailslit", bone: "skirtB", shape: "free", color: "dark", mesh: free(tailDown(tail.slit(0.9, 0.4, 0.97))) },
    // legs
    {
      name: "thigh",
      bone: "upperLeg.L",
      shape: "loft",
      color: "paper",
      corner: 0.34,
      rings: [
        { y: -12, w: 11, d: 11.4 },
        { y: -7, w: 13, d: 13.6 },
        { y: -1, w: 10, d: 11 },
      ],
    },
    {
      name: "shin",
      bone: "lowerLeg.L",
      shape: "loft",
      color: "ink",
      corner: 0.32,
      rings: [
        { y: -13.4, w: 16.4, d: 17, z: -0.6 },
        { y: -7, w: 13.4, d: 14.4 },
        { y: 1, w: 11, d: 10.6, z: 0.6 },
      ],
    },
    { name: "ankleband", bone: "lowerLeg.L", shape: "box", color: "gilt", size: [17, 2, 17.6], chamfer: 0.8, pos: [0, -12, -0.6] },
    { name: "calf", bone: "lowerLeg.L", shape: "box", color: "ebonite", size: [2, 8, 7], chamfer: 0.7, pos: [6.6, -5.4, -1], rot: [0, 0, 8] },
    { name: "kneenib", bone: "lowerLeg.L", shape: "free", color: "paper", mesh: free(kneeUp(knee.hull)) },
    { name: "kneeslit", bone: "lowerLeg.L", shape: "free", color: "dark", mesh: free(kneeUp(knee.slit(0.8, 0.4, 0.96, 0.4))) },
    { name: "shoe", bone: "foot.L", shape: "free", color: "ink", pos: [0.5, 0, 0], mesh: free(shoe(0, 0)) },
    { name: "toe", bone: "foot.L", shape: "free", color: "gilt", pos: [0.5, 0, 0], mesh: free(shoe(0.62, 0.5)) },
    {
      name: "toeslit",
      bone: "foot.L",
      shape: "free",
      color: "dark",
      pos: [0.5, 0, 0],
      mesh: free(inlay(shoe(0, 0.5), put(new BoxGeometry(1, 12, 13), [0, 1.4, 11.6]), 0.7)),
    },
    // back: the ink bottle, and two cartridges for thrust
    {
      name: "bottle",
      bone: "back",
      shape: "loft",
      color: "ebonite",
      corner: 0.28,
      rings: [
        { y: -13, w: 22, d: 13, z: -6 },
        { y: 0, w: 23, d: 14, z: -6 },
        { y: 4, w: 12, d: 9, z: -5 },
      ],
    },
    { name: "inkwindow", bone: "back", shape: "box", color: "wet", size: [18, 3, 3], chamfer: 0.8, pos: [0, -10.6, -12] },
    { name: "label", bone: "back", shape: "box", color: "paper", size: [14, 9, 2.4], chamfer: 0.6, pos: [0, -3.6, -12.4] },
    { name: "labelnib", bone: "back", shape: "free", color: "ink", mesh: free(lay(emblem.hull, [0, -1, 0], [0, 0, -1], [0, 0.2, -13.4])) },
    {
      name: "labelslit",
      bone: "back",
      shape: "free",
      color: "gilt",
      mesh: free(lay(emblem.slit(0.8, 0.3, 0.95, 0.4), [0, -1, 0], [0, 0, -1], [0, 0.2, -13.4])),
    },
    { name: "bottlecap", bone: "back", shape: "cyl", color: "gilt", r: 5.4, h: 5, sides: 16, pos: [0, 6, -6] },
    {
      name: "cartridge",
      bone: "wing.L",
      shape: "lathe",
      color: "paper",
      sides: 20,
      profile: [
        [0, 10],
        [2.6, 10],
        [4.4, 7],
        [4.8, -9],
        [3.6, -12],
        [0, -12],
      ],
      pos: [5.4, -9.4, -4.4],
      rot: [22, 0, 16],
    },
    {
      name: "nozzle",
      bone: "wing.L",
      shape: "lathe",
      color: "gilt",
      sides: 20,
      profile: [
        [0, -11],
        [3.8, -11],
        [3, -13],
        [4.8, -18],
        [3.9, -18],
        [0, -14],
      ],
      pos: [5.4, -9.4, -4.4],
      rot: [22, 0, 16],
    },
    { name: "cartridgeband", bone: "wing.L", shape: "ring", color: "ink", r: 4.6, thick: 1.6, axis: "y", pos: [5.4, -9.4, -4.4], rot: [22, 0, 16] },
  ],
});
