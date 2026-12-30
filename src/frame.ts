// The inner frame under every mech: joints, core, skull and fists. Armour goes on top; this is what shows when armour breaks off.
// Drop a piece with `omitFrame: ["name"]`. The skull stays: build.ts makes it as small as the helmet needs.
import type { Part } from "./types.ts";

export const FRAME: readonly Part[] = [
  { name: "pelvis", bone: "hips", shape: "box", size: [13, 7, 10], pos: [0, 0, 0], color: "frame" },
  { name: "waist", bone: "chest", shape: "cyl", r: 5.5, h: 8, pos: [0, -2, 0], color: "frame" },
  { name: "core", bone: "chest", shape: "box", size: [22, 14, 12], pos: [0, 9, 0], color: "frame" },
  { name: "neck", bone: "head", shape: "cyl", r: 4.5, h: 9, pos: [0, -1, 0], color: "frame" },
  {
    name: "skull",
    bone: "head",
    shape: "loft",
    color: "frame",
    corner: 0.45,
    rings: [
      { y: 5, w: 14, d: 17, z: 0 },
      { y: 11, w: 19, d: 20 },
      { y: 19, w: 19, d: 21, z: -0.5 },
      { y: 25, w: 12, d: 14, z: -1 },
    ],
  },
  { name: "skulljaw", bone: "head", shape: "box", color: "frame", size: [10, 6, 8], taper: [1.3, 1.1], pos: [0, 5, 5] },
  { name: "skulleye", bone: "head", shape: "cyl", color: "spark", r: 2.2, h: 2, axis: "z", sides: 8, pos: [4.4, 14, 9.6], mirror: true },
  { name: "backplate", bone: "back", shape: "box", size: [12, 10, 6], pos: [0, 0, 1], color: "frame" },
  { name: "wingmount", bone: "wing.L", shape: "ball", size: [5, 5, 5], color: "frame" },
  { name: "shoulderball", bone: "upperArm.L", shape: "ball", size: [10, 10, 10], color: "frame" },
  { name: "upperarm", bone: "upperArm.L", shape: "cyl", r: 3.6, h: 11, pos: [0.5, -5.5, 0], color: "frame" },
  { name: "elbow", bone: "foreArm.L", shape: "cyl", r: 4, h: 8, axis: "x", color: "frame" },
  { name: "forearm", bone: "foreArm.L", shape: "cyl", r: 3.4, h: 11, pos: [0, -6, 0], color: "frame" },
  { name: "fist", bone: "hand.L", shape: "box", size: [6.5, 6.5, 7.5], chamfer: 1.4, pos: [0, -4, 0], color: "frame" },
  {
    name: "knuckles",
    bone: "hand.L",
    shape: "box",
    size: [3, 2.6, 1.8],
    chamfer: 0.6,
    pos: [2.6, -6.3, -3],
    copies: { n: 4, step: [0, 0, 2] },
    color: "frame",
  },
  { name: "thumb", bone: "hand.L", shape: "box", size: [2.4, 5, 2.6], chamfer: 0.7, pos: [-1.4, -4.6, 4], rot: [0, 0, 25], color: "frame" },
  { name: "hipball", bone: "upperLeg.L", shape: "ball", size: [9, 9, 9], color: "frame" },
  { name: "thigh", bone: "upperLeg.L", shape: "cyl", r: 4.4, h: 13, pos: [0.5, -6, 0], color: "frame" },
  { name: "knee", bone: "lowerLeg.L", shape: "cyl", r: 4.6, h: 9.5, axis: "x", color: "frame" },
  { name: "shin", bone: "lowerLeg.L", shape: "cyl", r: 4.2, h: 13, pos: [0, -7, 0], color: "frame" },
  { name: "ankle", bone: "foot.L", shape: "ball", size: [9, 8, 9], color: "frame" },
  { name: "footcore", bone: "foot.L", shape: "box", size: [8, 4, 16], pos: [0, -5, 2], color: "frame" },
];
