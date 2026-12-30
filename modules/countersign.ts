import { defineModule, free, range } from "../src/forge.ts";
import { lay, nib } from "../parts/nib.ts";
import type { Vec3 } from "../src/forge.ts";

const AXIS = 7; // height of the barrel over the grip

const point = nib({ length: 24, width: 14, curve: 3.4, thick: 1.6, tail: 0.7, belly: 0.36, sweep: -1.5 });
const AHEAD = (g: Parameters<typeof lay>[0]) => lay(g, [0, 0, 1], [0, 1, 0], [0, AXIS + 0.6, 13.4] as Vec3);

export default defineModule({
  name: "countersign",
  title: "Countersign",
  concept: "A fountain pen the size of a cannon, with its ink bottle for a magazine: whatever it signs is final.",
  fits: ["hand"],
  size: "L",
  hold: "gun",
  muzzles: [[0, AXIS - 0.4, 37]],
  palette: {
    ink: "@main",
    paper: "@second",
    gilt: "@accent",
    ebonite: { color: "#1a1a22", finish: "gloss" },
    dark: { color: "#24272e", finish: "matte" },
    wet: { color: "#7df3ff", finish: "glow" },
  },
  parts: [
    { name: "grip", shape: "box", color: "dark", size: [2.8, 8, 3.6], pos: [0, -0.6, 0] },
    {
      name: "barrel",
      shape: "lathe",
      color: "ink",
      axis: "z",
      sides: 20,
      profile: [
        [0, -21],
        [3.2, -21],
        [4.8, -17],
        [5.6, -8],
        [5.6, 2],
        [0, 2],
      ],
      pos: [0, AXIS, 0],
    },
    {
      name: "finial",
      shape: "lathe",
      color: "gilt",
      axis: "z",
      sides: 20,
      profile: [
        [0, -23.6],
        [1.8, -23.2],
        [3, -22.6],
        [3.9, -20.4],
        [3.9, -19.4],
        [0, -19.4],
      ],
      pos: [0, AXIS, 0],
    },
    {
      name: "capband",
      shape: "lathe",
      color: "gilt",
      axis: "z",
      sides: 20,
      profile: [
        [0, 1],
        [6.2, 1],
        [6.4, 1.6],
        [6.4, 4.4],
        [6.2, 5],
        [0, 5],
      ],
      pos: [0, AXIS, 0],
    },
    {
      name: "section",
      note: "the finned black grip of the pen; the fins cool the shot",
      shape: "lathe",
      color: "ebonite",
      axis: "z",
      sides: 20,
      profile: [
        [0, 4.6],
        ...range(5, (i): [number, number][] => [
          [5.2 - i * 0.15, 5 + i * 2.2],
          [5.2 - i * 0.15, 6.4 + i * 2.2],
          [4 - i * 0.1, 6.5 + i * 2.2],
          [4 - i * 0.1, 7.1 + i * 2.2],
        ]).flat(),
        [4.6, 16],
        [0, 16],
      ],
      pos: [0, AXIS, 0],
    },
    // nib over feed: the feed is the gun barrel
    { name: "feed", tuck: true, shape: "cyl", color: "ebonite", r: 3.1, r2: 2.4, h: 21, axis: "z", sides: 18, pos: [0, AXIS - 0.6, 24.6] },
    { name: "muzzlering", tuck: true, shape: "ring", color: "gilt", r: 2.1, thick: 1.2, axis: "z", pos: [0, AXIS - 0.6, 35] },
    { name: "bore", tuck: true, shape: "cyl", color: "wet", r: 1.5, h: 1, axis: "z", sides: 16, pos: [0, AXIS - 0.6, 35.2] },
    { name: "nib", tuck: true, shape: "free", color: "gilt", mesh: free(AHEAD(point.hull)) },
    { name: "nibslit", tuck: true, shape: "free", color: "dark", mesh: free(AHEAD(point.slit(0.8, 0.42, 0.97, 0.18))) },
    { name: "nibhole", tuck: true, shape: "free", color: "dark", mesh: free(AHEAD(point.hole(1.6, 0.4, 0.4))) },
    // the pocket clip is the sight
    {
      name: "clip",
      shape: "tube",
      color: "gilt",
      r: 1.1,
      path: [
        [0, AXIS + 3, -18],
        [0, AXIS + 8, -17],
        [0, AXIS + 8.2, -8],
        [0, AXIS + 6.6, 1],
      ],
    },
    { name: "clipball", shape: "ball", color: "gilt", size: [3, 3, 3], pos: [0, AXIS + 7, 2.4] },
    // ink bottle
    {
      name: "bottle",
      shape: "loft",
      color: "wet",
      corner: 0.28,
      pos: [0, -9.4, 10],
      rings: [
        { y: 0, w: 9, d: 9.6 },
        { y: 6, w: 9.6, d: 10.2 },
        { y: 8.4, w: 5, d: 5.4 },
      ],
    },
    { name: "bottleneck", shape: "cyl", color: "gilt", r: 3.4, h: 3.6, sides: 12, pos: [0, 0.6, 10] },
    { name: "bottlebase", shape: "box", color: "ebonite", size: [10.4, 2, 11], chamfer: 0.8, pos: [0, -9.4, 10] },
    { name: "bottlelabel", shape: "box", color: "paper", size: [10.6, 4, 5.6], chamfer: 0.3, pos: [0, -5.6, 10] },
  ],
});
