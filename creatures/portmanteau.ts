import { defineCreature } from "../src/body.ts";
import { MONSTER } from "../bodies/monster.ts";

export default defineCreature(MONSTER, {
  name: "portmanteau",
  title: "Portmanteau",
  concept:
    "Lost luggage that nobody came for, grown together into one hungry monster. Its head is an old suitcase that bites, its body and tail are cases strapped one behind the other, each smaller than the last, and it eats what other travellers leave behind. Every form repeats one shape: a leather case with brass corners and a dark strap.",
  size: 1.6,
  palette: {
    hide: "#9c5a2c",
    canvas: "#3f6660",
    strap: "#3a2419",
    brass: { color: "#cfa447", finish: "metal" },
    velvet: "#a3263a",
    paper: "#efe3c6",
    lamp: { color: "#ffd873", finish: "glow" },
  },
  parts: [
    // The head is the lid. Its front edge is a zip, and the zip is its teeth.
    { name: "lid", bone: "head", shape: "box", size: [30, 13, 32], chamfer: 3, pos: [0, 6.6, 8], color: "hide" },
    { name: "lidrim", bone: "head", shape: "box", size: [31.4, 2.6, 33.4], chamfer: 0.8, pos: [0, 1.5, 8], color: "strap" },
    { name: "lidstrap", bone: "head", shape: "box", size: [4, 13.9, 33], chamfer: 3, pos: [8.6, 6.75, 8], mirror: true, color: "strap" },
    { name: "lidcorner", bone: "head", shape: "box", size: [6, 6, 6], chamfer: 2, pos: [12.8, 10.9, 21.8], mirror: true, color: "brass" },
    { name: "lidcornerback", bone: "head", shape: "box", size: [6, 6, 6], chamfer: 2, pos: [12.8, 10.9, -5.8], mirror: true, color: "brass" },
    { name: "tooth", bone: "head", shape: "box", size: [2.4, 4.2, 2], taper: [1.5, 1], chamfer: 0.4, pos: [-12, -0.9, 23], copies: { n: 7, step: [4, 0, 0] }, color: "brass" }, // prettier-ignore
    { name: "sidetooth", bone: "head", shape: "box", size: [2, 3.6, 2.4], taper: [1, 1.5], chamfer: 0.4, pos: [14.2, -0.7, 18.4], copies: { n: 5, step: [0, 0, -4.4] }, mirror: true, color: "brass" }, // prettier-ignore
    // The two locks are its eyes: a brass plate, and a lamp behind the keyhole.
    { name: "lockplate", bone: "head", shape: "box", size: [7.4, 8, 2], chamfer: 0.7, pos: [8.6, 7.6, 24.4], mirror: true, color: "brass" },
    { name: "eye", bone: "head", shape: "cyl", axis: "z", r: 2.7, h: 1.4, sides: 14, pos: [8.6, 8.2, 25.6], mirror: true, color: "lamp" },
    { name: "keyhole", bone: "head", shape: "box", size: [1.1, 3.4, 0.8], pos: [8.6, 8, 26.5], mirror: true, color: "strap" },
    { name: "eyelid", bone: "head", shape: "box", size: [9, 2.6, 4.4], chamfer: 0.8, pos: [8.6, 12.2, 24.8], rot: [14, 0, -14], mirror: true, color: "strap" }, // prettier-ignore
    // The handle is its crest.
    { name: "handle", bone: "head", shape: "tube", path: [[0, 12.4, -3], [0, 17.6, -0.5], [0, 18.6, 7], [0, 17.6, 14.5], [0, 12.4, 17]], r: [1.8, 2, 2.4, 2, 1.8], color: "strap" }, // prettier-ignore
    {
      name: "handlefoot",
      bone: "head",
      shape: "box",
      size: [6, 2, 5],
      chamfer: 0.6,
      pos: [0, 13.4, -3],
      copies: { n: 2, step: [0, 0, 20] },
      color: "brass",
    },
    { name: "taglace", bone: "head", shape: "tube", path: [[1.4, 17.4, -0.4], [4, 15.6, -3.4], [6, 13.8, -7]], r: 0.6, color: "strap" }, // prettier-ignore
    { name: "tag", bone: "head", shape: "plate", outline: [[-3.4, -10], [3.4, -10], [3.4, -2], [1.6, 0.6], [-1.6, 0.6], [-3.4, -2]], depth: 1.2, bevel: 0.3, pos: [6, 13.6, -7.8], rot: [14, 180, 0], weld: "lid", color: "paper" }, // prettier-ignore

    // The jaw is the other half, with the red lining for a tongue.
    { name: "case", bone: "jaw", shape: "box", size: [28.6, 7, 30.6], chamfer: 2.4, pos: [0, -3.9, 6.2], color: "hide" },
    { name: "caserim", bone: "jaw", shape: "box", size: [30, 2.2, 32], chamfer: 0.7, pos: [0, -1.1, 6.2], color: "strap" },
    { name: "tongue", bone: "jaw", shape: "box", size: [22, 2, 23], chamfer: 0.8, pos: [0, 0.4, 5.6], color: "velvet" },
    { name: "casestrap", bone: "jaw", shape: "box", size: [4, 7.8, 31.6], chamfer: 2, pos: [8.6, -4, 6.2], mirror: true, color: "strap" },
    { name: "casecorner", bone: "jaw", shape: "box", size: [5.4, 5, 5.4], chamfer: 1.6, pos: [12.2, -5.4, 19.4], mirror: true, color: "brass" },
    { name: "undertooth", bone: "jaw", shape: "box", size: [2, 3.4, 1.8], taper: [0.6, 1], chamfer: 0.4, pos: [-10, 1.2, 20.6], copies: { n: 6, step: [4, 0, 0] }, color: "brass" }, // prettier-ignore

    { name: "neckbellows", bone: "neck", shape: "cyl", r: 9.5, r2: 8.6, h: 3, sides: 12, bevel: 1, pos: [0, -4.4, -4.4], rot: [38, 0, 0], copies: { n: 4, step: [0, 2.7, 2.1] }, color: "strap" }, // prettier-ignore

    // The body: a trunk on top, the biggest case under it.
    { name: "trunk", bone: "chest", shape: "box", size: [32, 20, 26], chamfer: 2, pos: [0, 3.6, 1.6], rot: [6, 0, 0], color: "hide" },
    {
      name: "trunkstrap",
      bone: "chest",
      shape: "box",
      size: [4.4, 21, 25],
      chamfer: 3,
      pos: [8.6, 3.6, 1.6],
      rot: [6, 0, 0],
      mirror: true,
      color: "strap",
    },
    {
      name: "trunkcorner",
      bone: "chest",
      shape: "box",
      size: [6, 6, 6],
      chamfer: 2,
      pos: [13.6, 11.4, 12.2],
      rot: [6, 0, 0],
      mirror: true,
      color: "brass",
    },
    { name: "trunkcornerlow", bone: "chest", shape: "box", size: [6, 6, 6], chamfer: 2, pos: [13.6, -5.8, 10.6], rot: [6, 0, 0], mirror: true, color: "brass" }, // prettier-ignore
    {
      name: "buckle",
      bone: "chest",
      shape: "box",
      size: [6.4, 5, 1.6],
      chamfer: 0.6,
      pos: [8.6, 2.4, 14.4],
      rot: [6, 0, 0],
      mirror: true,
      color: "brass",
    },
    { name: "sticker", bone: "chest", shape: "cyl", axis: "z", r: 4.6, h: 1.2, sides: 18, pos: [0, 3.6, 13.9], rot: [6, 0, 0], color: "paper" },
    { name: "stickersun", bone: "chest", shape: "cyl", axis: "z", r: 2.4, h: 0.9, sides: 14, pos: [0, 3.6, 14.6], rot: [6, 0, 0], color: "velvet" },
    // Small bags that ride on its back: the row of spines. Each is smaller than the one before it.
    { name: "backcase", bone: "neck", shape: "box", size: [18, 11, 9], chamfer: 2, pos: [0, 0.4, -17], rot: [-24, 0, 0], color: "velvet" },
    { name: "backstrap", bone: "neck", shape: "box", size: [3.4, 12, 10], chamfer: 2, pos: [0, 0.4, -17], rot: [-24, 0, 0], color: "paper" },
    {
      name: "backhandle",
      bone: "neck",
      shape: "ring",
      axis: "z",
      r: 3.4,
      thick: 1.1,
      arc: 180,
      pos: [0, 5.2, -19.2],
      rot: [-24, 0, 0],
      color: "strap",
    },

    { name: "wardrobe", bone: "hips", shape: "box", size: [32, 25, 29], chamfer: 2, pos: [0, 3, 1], color: "hide" },
    { name: "wardrobestrap", bone: "hips", shape: "box", size: [4.8, 26, 31], chamfer: 4, pos: [9.4, 3, 1], mirror: true, color: "strap" },
    {
      name: "wardrobecorner",
      bone: "hips",
      shape: "box",
      size: [6.6, 6.6, 6.6],
      chamfer: 2.2,
      pos: [14.2, -6.4, 13.2],
      mirror: true,
      color: "brass",
    },
    { name: "wardrobebuckle", bone: "hips", shape: "box", size: [7, 5.4, 1.6], chamfer: 0.6, pos: [9.4, 3, 16.6], mirror: true, color: "brass" },
    { name: "satchel", bone: "tail1", shape: "box", size: [17, 12, 9], chamfer: 2, pos: [0, 9, -5], rot: [-34, 0, 0], color: "canvas" },
    { name: "satchelstrap", bone: "tail1", shape: "box", size: [3.4, 13, 10], chamfer: 2, pos: [0, 9, -5], rot: [-34, 0, 0], color: "strap" },

    // The tail: four cases, one behind the other.
    { name: "case1", bone: "tail1", shape: "box", size: [20, 16, 18], chamfer: 2.6, pos: [0, -3, -6], rot: [-30, 0, 0], color: "canvas" },
    { name: "band1", bone: "tail1", shape: "box", size: [21, 17, 4], chamfer: 2.6, pos: [0, -3, -6], rot: [-30, 0, 0], color: "strap" },
    { name: "case2", bone: "tail2", shape: "box", size: [16, 13, 16], chamfer: 2.4, pos: [0, -3.2, -6], rot: [-28, 0, 0], color: "hide" },
    { name: "band2", bone: "tail2", shape: "box", size: [17, 14, 3.6], chamfer: 2.4, pos: [0, -3.2, -6], rot: [-28, 0, 0], color: "strap" },
    { name: "case3", bone: "tail3", shape: "box", size: [12.4, 10, 14], chamfer: 2, pos: [0, -2.2, -5], rot: [-22, 0, 0], color: "velvet" },
    { name: "band3", bone: "tail3", shape: "box", size: [13.4, 11, 3.2], chamfer: 2, pos: [0, -2.2, -5], rot: [-22, 0, 0], color: "paper" },
    { name: "case4", bone: "tail4", shape: "box", size: [9, 7.4, 13], chamfer: 1.8, pos: [0, -0.8, -4.6], color: "canvas" },
    { name: "tailcap", bone: "tail4", shape: "box", size: [9.8, 8.2, 4.4], chamfer: 1.8, pos: [0, -0.8, -9.6], color: "brass" },

    // Arms: a rolled strap, and three brass hooks.
    { name: "shoulder", bone: "upperArm.L", shape: "box", size: [15.4, 21, 14.6], chamfer: 2, pos: [2.8, -2, 0.4], color: "canvas" },
    { name: "shouldercap", bone: "upperArm.L", shape: "box", size: [6, 6, 6], chamfer: 2, pos: [8, 6.4, 5.4], color: "brass" },
    { name: "sleeve", bone: "upperArm.L", shape: "box", size: [16, 2.4, 15.2], chamfer: 0.8, pos: [2.8, -8.6, 0.4], color: "strap" },
    { name: "cuff", bone: "foreArm.L", shape: "box", size: [15.4, 17.6, 14.6], chamfer: 2, pos: [0.6, -4.4, 1], color: "canvas" },
    { name: "cuffband", bone: "foreArm.L", shape: "box", size: [16, 2.4, 15.2], chamfer: 0.8, pos: [0.6, -8, 1], color: "strap" },
    { name: "fist", bone: "claw.L", shape: "box", size: [8, 5, 8], chamfer: 1.6, pos: [0, -1.4, 0.6], color: "strap" },
    { name: "hook", bone: "claw.L", shape: "tube", path: [[-2.6, -2.4, 1], [-2.6, -6, 2.4], [-2.6, -8.6, 5.6]], r: [1.4, 1.2, 0.5], copies: { n: 3, step: [2.6, 0, 0] }, color: "brass" }, // prettier-ignore

    // Legs: two thick hat boxes, and shoes with a brass toe.
    { name: "thigh", bone: "thigh.L", shape: "box", size: [15.4, 18, 28], chamfer: 2, pos: [2.6, -6.4, 0], color: "canvas" },
    { name: "thighstrap", bone: "thigh.L", shape: "box", size: [16, 18.6, 3.6], chamfer: 2, pos: [2.6, -6.4, 0], color: "strap" },
    { name: "thighstud", bone: "thigh.L", shape: "box", size: [1.6, 5, 6], chamfer: 0.6, pos: [10.8, -6.4, 0], color: "brass" },
    { name: "knee", bone: "shin.L", shape: "box", size: [16, 2.4, 28.6], chamfer: 0.8, pos: [0.2, -1.2, -1], color: "strap" },
    { name: "shin", bone: "shin.L", shape: "box", size: [15.4, 10.6, 26], taper: [1, 0.96], chamfer: 2, pos: [0.2, -5.8, -1.6], color: "canvas" },
    { name: "boot", bone: "foot.L", shape: "box", size: [15.4, 6.6, 27], chamfer: 1.6, pos: [0.2, -2.7, 1], color: "strap" },
    { name: "toecap", bone: "foot.L", shape: "box", size: [16.2, 5.8, 6], chamfer: 1.6, pos: [0.2, -2.9, 13], color: "brass" },
  ],
  forms: {
    suitcase: {
      what: "One big old suitcase on the platform, and nobody near it.",
      mould: [
        { shape: "box", size: [64, 58, 31], pos: [0, 29, 0] },
        { shape: "box", size: [5, 7, 20], pos: [0, 61, 0] },
      ],
      joints: {
        // The tail cases go into each other, the smallest first, and all of them into the wardrobe.
        tail4: { at: [0, 12, 2], when: 0 },
        tail3: { at: [0, 13, 2], when: 0.06 },
        tail2: { at: [0, 14, 3], when: 0.12 },
        tail1: { at: [0, 14, -3.5], turn: [120, 0, 0], when: 0.18 },
        // The legs go to the sides and the body comes down between them.
        "thigh.L": { at: [21.2, 34.4, 0], when: 0.24 },
        "shin.L": { at: [23.6, 19.4, 1], when: 0.24 },
        "foot.L": { at: [23.6, 6, -1], when: 0.24 },
        hips: { at: [0, 10, -0.6], when: 0.36 },
        chest: { at: [0, 23.6, -1], turn: [-6, 0, 0], when: 0.44 },
        neck: { at: [0, 31, 1], turn: [-90, 0, 0], when: 0.5 },
        head: { at: [0, 45, -8], when: 0.5 },
        jaw: { at: [0, 44.6, -6], when: 0.5 },
        // The arms are the two upper corners.
        "upperArm.L": { at: [21, 49.4, 6.4], via: [0, 12, 0], when: 0.3 },
        "foreArm.L": { at: [23.2, 52.6, -8.6], when: 0.3 },
        "claw.L": { at: [23.6, 48, -8.6], when: 0.3 },
      },
      peek: { head: [-13, 0, 0] },
    },
  },
});
