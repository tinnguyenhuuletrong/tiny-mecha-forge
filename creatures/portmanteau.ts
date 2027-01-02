import { defineCreature } from "../src/body.ts";
import { MONSTER } from "../bodies/monster.ts";

export default defineCreature(MONSTER, {
  name: "portmanteau",
  title: "Portmanteau",
  concept:
    "Lost luggage that nobody came for, grown together into one hungry monster. Its head is an old suitcase that bites, its body and tail are cases strapped one behind the other, each smaller than the last, and it eats what other travellers leave behind. When somebody looks, it lies on the floor as one old suitcase. Every form repeats one shape: a leather case with brass corners and a dark strap.",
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
    { name: "lid", bone: "head", shape: "box", size: [30, 13, 27], chamfer: 2.4, pos: [0, 6.6, 8.8], color: "hide" }, // prettier-ignore
    { name: "lidrim", bone: "head", shape: "box", size: [31.4, 2.6, 28], chamfer: 0.8, pos: [0, 1.5, 8.8], color: "strap" }, // prettier-ignore
    { name: "lidstrap", bone: "head", shape: "box", size: [4, 13.9, 28], chamfer: 2.4, pos: [11, 6.75, 8.8], mirror: true, color: "strap" }, // prettier-ignore
    { name: "lidcorner", bone: "head", shape: "box", size: [6, 6, 6], chamfer: 2, pos: [12.8, 10.9, 19.8], mirror: true, color: "brass" }, // prettier-ignore
    { name: "lidcornerback", bone: "head", shape: "box", size: [6, 6, 6], chamfer: 2, pos: [12.8, 10.9, -2.2], mirror: true, color: "brass" },
    { name: "lidseam", bone: "head", shape: "box", size: [30.4, 2, 2.4], chamfer: 0.5, pos: [0, 12.7, 8.4], color: "strap" }, // prettier-ignore
    { name: "tooth", bone: "head", shape: "box", size: [2.4, 4.2, 2], taper: [1.5, 1], chamfer: 0.4, pos: [-12, -0.9, 20], copies: { n: 7, step: [4, 0, 0] }, color: "brass" }, // prettier-ignore
    { name: "sidetooth", bone: "head", shape: "box", size: [2, 3.6, 2.4], taper: [1, 1.5], chamfer: 0.4, pos: [14.2, -0.7, 16.6], copies: { n: 5, step: [0, 0, -4] }, mirror: true, color: "brass" }, // prettier-ignore
    // The two locks are its eyes: a brass plate, and a lamp behind the keyhole.
    { name: "lockplate", bone: "head", shape: "box", size: [7.4, 8, 2], chamfer: 0.7, pos: [8.6, 7.6, 22.6], mirror: true, color: "brass" },
    { name: "eye", bone: "head", shape: "cyl", axis: "z", r: 2.7, h: 1.4, sides: 14, pos: [8.6, 8.2, 23.8], mirror: true, color: "lamp" },
    { name: "keyhole", bone: "head", shape: "box", size: [1.1, 3.4, 0.8], pos: [8.6, 8, 24.7], mirror: true, color: "strap" },
    { name: "eyelid", bone: "head", shape: "box", size: [9, 2.6, 4.4], chamfer: 0.8, pos: [8.6, 12.2, 23], rot: [14, 0, -14], mirror: true, color: "strap" }, // prettier-ignore
    // The handle is its crest.
    { name: "handle", bone: "head", shape: "tube", path: [[-7, 12.4, 8.8], [-6.6, 16.6, 8.8], [-3.2, 18.6, 8.8], [3.2, 18.6, 8.8], [6.6, 16.6, 8.8], [7, 12.4, 8.8]], r: [1.8, 2, 2.3, 2.3, 2, 1.8], color: "strap" }, // prettier-ignore
    { name: "handlefoot", bone: "head", shape: "box", size: [5, 2, 6], chamfer: 0.6, pos: [7, 13.4, 8.8], mirror: true, color: "brass" }, // prettier-ignore
    { name: "taglace", bone: "head", shape: "tube", path: [[4.6, 17.4, 8.8], [3.4, 17, 6.4], [2, 14.4, 4.6]], r: 0.6, color: "strap" }, // prettier-ignore
    { name: "tag", bone: "head", shape: "plate", outline: [[-3.4, -9], [3.4, -9], [3.4, -2], [1.6, 0.6], [-1.6, 0.6], [-3.4, -2]], depth: 1.2, bevel: 0.3, pos: [2, 13.8, 5], rot: [-90, 0, 170], color: "paper" }, // prettier-ignore
    // The jaw is the other half, with the red lining for a tongue.
    { name: "case", bone: "jaw", shape: "box", size: [28.6, 7, 26], chamfer: 2.4, pos: [0, -3.9, 6.6], color: "hide" }, // prettier-ignore
    { name: "caserim", bone: "jaw", shape: "box", size: [30, 2.2, 27.2], chamfer: 0.7, pos: [0, -1.1, 6.6], color: "strap" }, // prettier-ignore
    { name: "tongue", bone: "jaw", shape: "box", size: [22, 2, 20], chamfer: 0.8, pos: [0, 0.4, 5.4], color: "velvet" }, // prettier-ignore
    { name: "casestrap", bone: "jaw", shape: "box", size: [4, 7.8, 27], chamfer: 2, pos: [11, -4, 6.6], mirror: true, color: "strap" }, // prettier-ignore
    { name: "casecorner", bone: "jaw", shape: "box", size: [5.4, 5, 5.4], chamfer: 1.6, pos: [12.2, -5.4, 17.4], mirror: true, color: "brass" },
    { name: "undertooth", bone: "jaw", shape: "box", size: [2, 3.4, 1.8], taper: [0.6, 1], chamfer: 0.4, pos: [-10, 1.2, 18.6], copies: { n: 6, step: [4, 0, 0] }, color: "brass" }, // prettier-ignore

    { name: "neckbellows", bone: "neck", shape: "cyl", r: 9.5, r2: 8.6, h: 3, sides: 12, bevel: 1, pos: [0, -4.4, -4.4], rot: [38, 0, 0], copies: { n: 4, step: [0, 2.7, 2.1] }, color: "strap" }, // prettier-ignore

    // The body: a trunk on top, the biggest case under it.
    { name: "trunk", bone: "chest", shape: "box", size: [33, 20, 26], chamfer: 1.4, pos: [0, 3.6, 1.6], rot: [6, 0, 0], color: "hide" },
    {
      name: "trunkstrap",
      bone: "chest",
      shape: "box",
      size: [4, 20.8, 26.8],
      chamfer: 2.2,
      pos: [11, 3.6, 1.6],
      rot: [6, 0, 0],
      mirror: true,
      color: "strap",
    },
    { name: "trunkcornerlow", bone: "chest", shape: "box", size: [6, 6, 6], chamfer: 2, pos: [13.6, -5.8, 10.6], rot: [6, 0, 0], mirror: true, color: "brass" }, // prettier-ignore
    {
      name: "buckle",
      bone: "chest",
      shape: "box",
      size: [6.4, 5, 1.6],
      chamfer: 0.6,
      pos: [11, 2.4, 14.9],
      rot: [6, 0, 0],
      mirror: true,
      color: "brass",
    },
    { name: "sticker", bone: "chest", shape: "cyl", axis: "z", r: 4.6, h: 1.2, sides: 18, pos: [0, 3.6, 14.8], rot: [6, 0, 0], color: "paper" },
    { name: "stickersun", bone: "chest", shape: "cyl", axis: "z", r: 2.4, h: 0.9, sides: 14, pos: [0, 3.6, 15.3], rot: [6, 0, 0], color: "velvet" },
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

    { name: "wardrobe", bone: "hips", shape: "box", size: [33, 24, 26], chamfer: 2, pos: [0, 3, 1], color: "hide" }, // prettier-ignore
    { name: "wardrobestrap", bone: "hips", shape: "box", size: [4, 24.8, 26.8], chamfer: 2.2, pos: [11, 3, 1], mirror: true, color: "strap" },
    { name: "wardrobeseam", bone: "hips", shape: "box", size: [33.4, 2, 2.4], chamfer: 0.5, pos: [0, -8.6, 1], color: "strap" }, // prettier-ignore
    { name: "wardrobebuckle", bone: "hips", shape: "box", size: [7, 5.4, 1.6], chamfer: 0.6, pos: [11, 3, 14.6], mirror: true, color: "brass" },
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

    // Arms: a bag for the upper arm, a bag for the lower one, and three brass hooks. In the suitcase the one lies on the other.
    { name: "shoulder", bone: "upperArm.L", shape: "box", size: [18, 21, 14.6], chamfer: 1, pos: [3.4, -2, -0.2], color: "canvas" }, // prettier-ignore
    { name: "shouldercap", bone: "upperArm.L", shape: "box", size: [6.6, 6.6, 6.6], chamfer: 2, pos: [9.8, 5.9, 4.4], color: "brass" }, // prettier-ignore
    { name: "sleeve", bone: "upperArm.L", shape: "box", size: [18.6, 21.6, 2.4], chamfer: 0.8, pos: [3.4, -2, -6.1], color: "strap" }, // prettier-ignore
    { name: "cuff", bone: "foreArm.L", shape: "box", size: [18, 18.4, 13.4], chamfer: 1, pos: [1.4, -4.2, 1], color: "canvas" }, // prettier-ignore
    { name: "cuffcap", bone: "foreArm.L", shape: "box", size: [6.6, 6.6, 6.6], chamfer: 2, pos: [7.8, 2.4, -3], color: "brass" }, // prettier-ignore
    { name: "fist", bone: "claw.L", shape: "box", size: [8, 5, 8], chamfer: 1.6, pos: [0, -1.4, 0.6], color: "strap" },
    { name: "hook", bone: "claw.L", shape: "tube", path: [[-2.6, -2.4, 1], [-2.6, -6, 2.4], [-2.6, -8.6, 5.6]], r: [1.4, 1.2, 0.5], copies: { n: 3, step: [2.6, 0, 0] }, color: "brass" }, // prettier-ignore

    // Legs: two thick hat boxes, and shoes with a brass toe. The soles are the ends of the suitcase.
    { name: "thigh", bone: "thigh.L", shape: "box", size: [18, 20, 26.4], chamfer: 1, pos: [3.4, -5.4, 0], color: "canvas" }, // prettier-ignore
    { name: "thighstrap", bone: "thigh.L", shape: "box", size: [18.6, 20.6, 2.4], chamfer: 0.8, pos: [3.4, -5.4, 0], color: "strap" }, // prettier-ignore
    { name: "thighstud", bone: "thigh.L", shape: "box", size: [1.6, 5, 6], chamfer: 0.6, pos: [12.6, -4.6, 0], color: "brass" }, // prettier-ignore
    { name: "knee", bone: "shin.L", shape: "box", size: [18.4, 2.4, 26.6], chamfer: 0.8, pos: [1, -1.2, -0.6], color: "strap" }, // prettier-ignore
    { name: "shin", bone: "shin.L", shape: "box", size: [18, 9.8, 26], chamfer: 1, pos: [1, -5.4, -0.6], color: "canvas" },
    { name: "shinstrap", bone: "shin.L", shape: "box", size: [18.6, 9.4, 2.4], chamfer: 0.8, pos: [1, -5.4, -0.6], color: "strap" }, // prettier-ignore
    { name: "boot", bone: "foot.L", shape: "box", size: [18, 7.4, 25], chamfer: 1, pos: [1, -1.9, 0.3], color: "strap" }, // prettier-ignore
    { name: "sole", bone: "foot.L", shape: "box", size: [15, 1.4, 21], chamfer: 0.4, pos: [1, -5.2, 0.3], color: "canvas" },
    { name: "solestrap", bone: "foot.L", shape: "box", size: [15.4, 1.6, 2.4], chamfer: 0.3, pos: [1, -5.2, 1], color: "strap" }, // prettier-ignore
    { name: "toecap", bone: "foot.L", shape: "box", size: [18.8, 6.6, 6], chamfer: 1.6, pos: [1, -2.2, 11.6], color: "brass" }, // prettier-ignore
  ],
  forms: {
    // He falls on his back, with his head to the front. His eyes are the locks, on the lid; his handle is the handle, at the side.
    suitcase: {
      what: "One big old suitcase that lies on the floor, as somebody left it.",
      mould: [
        { shape: "box", size: [69, 26.6, 54], pos: [0, 13.3, 0], chamfer: 2 }, // the case, on its big flat side
        { shape: "box", size: [17, 5, 7], pos: [0, 13.9, 30] }, // the handle, at the middle of a long edge
        { shape: "box", size: [8, 3, 8], pos: [8.6, 27.4, 21.5], mirror: true }, // the two locks, on the lid
      ],
      joints: {
        tail4: { at: [0, 13, -9], turn: [0, 180, 0], when: 0 },
        tail3: { at: [0, 13, -9], turn: [-22, 180, 0], when: 0.04 },
        tail2: { at: [0, 13, -10], turn: [-28, 180, 0], when: 0.08 },
        tail1: { at: [0, 9, -8], turn: [-30, 180, 0], when: 0.12 },
        "claw.L": { at: [-25, 12, 2], turn: [-90, 0, 180], when: 0 },
        "foreArm.L": { at: [-24, 5.7, 22], turn: [-90, 0, 180], when: 0.1 },
        "upperArm.L": { at: [-22, 19.4, 18.5], turn: [-90, 0, 180], when: 0.16 },
        hips: { at: [0, 12.6, -18], turn: [-90, 0, 180], when: 0.1 },
        chest: { at: [0, 12.2, 1.5], turn: [-84, 0, 180], when: 0.16 },
        neck: { at: [0, 13, -16], turn: [0, 180, 0], when: 0.2 },
        head: { at: [0, 4.9, 13.9], turn: [-90, 0, 180], when: 0.16, via: [0, 7, 0] },
        jaw: { at: [0, 15, 2], turn: [0, 180, 0], when: 0.3 },
        "thigh.L": { at: [-22, 13.3, 3.6], turn: [-90, 0, 180], when: 0.16 },
        "shin.L": { at: [-24.4, 13.8, -9], turn: [-90, 0, 180], when: 0.24 },
        "foot.L": { at: [-24.4, 12.3, -21], turn: [-90, 0, 180], when: 0.3 },
      },
      peek: { head: [9, 0, 0] },
    },
  },
  effects: [
    { play: "zip-snap", on: ["bite@hit"], bone: "jaw", at: [0, 0, 21] },
    { play: "case-slam", on: ["tail-sweep@hit"], at: [0, 1, 0], toward: [0, 1, 0], size: 1.5 },
    { play: "lost-laundry", on: ["roar"], bone: "head", at: [0, -4, 20] },
    { play: "case-slam", on: ["to-suitcase@land"], at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "case-slam", on: ["suitcase-hop@land"], at: [0, 1, 0], toward: [0, 1, 0], size: 0.85 },
    { play: "case-moths", on: ["suitcase"], at: [0, 24, 17], toward: [0, 1, 0] },
    { play: "case-spill", on: ["from-suitcase@leap"], at: [0, 22, 0], toward: [0, 1, 0], size: 1.35 },
    { play: "case-spill", on: "break" },
  ],
});
