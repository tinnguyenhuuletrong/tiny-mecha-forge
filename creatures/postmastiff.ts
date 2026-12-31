import { BoxGeometry, ConeGeometry, ExtrudeGeometry, Shape } from "three";
import { BEAST } from "../bodies/beast.ts";
import { defineCreature } from "../src/body.ts";
import { cut, free, group, put, range, symmetric, warp } from "../src/forge.ts";

/** The one shape he repeats: a mailbox end, flat below and round above, pulled along z. It starts at y = low, the arch at y = spring. */
const arch = (w: number, low: number, spring: number, rise: number, long: number, bevel = 1) => {
  const s = new Shape();
  s.moveTo(w / 2, low);
  for (const a of range(17, (_, t) => t * Math.PI)) s.lineTo((Math.cos(a) * w) / 2, spring + Math.sin(a) * rise);
  s.lineTo(-w / 2, low);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: long - bevel * 2, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1 });
  return put(g, [0, 0, bevel - long / 2]);
};
/** The same, pulled from side to side: round when you look from the side, as a street mailbox is. */
const side = (...a: Parameters<typeof arch>) => put(arch(...a), [0, 0, 0], [0, 90, 0]);

/** Eight spikes round the collar. The lowest place is for the padlock. */
const spikes = group(...range(9, (_, t) => -140 + t * 280).map((a) => put(put(new ConeGeometry(2.2, 6.2, 8), [0, 17, 0]), [0, 0, 0], [0, 0, a])));
/** The letter in his mouth: flat between the teeth, then the free end hangs down on his right. */
const droop = (g: Parameters<typeof put>[0]) =>
  warp(g, ([x, y, z]) => {
    const far = -9.5 - x,
      [r, most] = [6, 0.95];
    if (far <= 0) return [x, y, z];
    const a = Math.min(far / r, most),
      rest = Math.max(0, far - r * most);
    return [-9.5 - Math.sin(a) * (r + y) - Math.cos(a) * rest, y - (1 - Math.cos(a)) * (r + y) - Math.sin(a) * rest, z];
  });
const onLetter = (g: Parameters<typeof put>[0]) => droop(put(g, [-7.6, 0.4, 16.5]));
const letter = [
  { geometry: onLetter(new BoxGeometry(35, 1.2, 17, 48, 1, 1)) },
  // The address, and the stamp in its corner. You read it from the tip of his nose.
  {
    geometry: onLetter(group(...range(3, (i) => put(new BoxGeometry(1.1, 0.8, [8, 8, 5][i]!, 1, 1, 1), [-6.4 - i * 2.4, 0.6, [2.6, 2.6, 1.1][i]!])))),
    color: "iron",
  },
  { geometry: onLetter(put(new BoxGeometry(4.6, 1, 4.4, 8, 1, 1), [-13.8, 0.7, -5])), color: "red" },
  // The same on its other side: that is the one you read when he is a mailbox.
  {
    geometry: onLetter(
      group(...range(3, (i) => put(new BoxGeometry(1.1, 0.8, [8, 8, 5][i]!, 1, 1, 1), [-10.6 + i * 2.4, -0.6, [-2.6, -2.6, -4.1][i]!]))),
    ),
    color: "iron",
  },
  { geometry: onLetter(put(new BoxGeometry(4.6, 1, 4.4, 8, 1, 1), [-13.8, -0.7, 5])), color: "red" },
] as const;

export default defineCreature(BEAST, {
  name: "postmastiff",
  title: "Postmastiff",
  concept:
    "A street mailbox that was robbed once, and never again. It pulled its four feet out of the pavement and became the guard dog of the whole street. The hood of the box is its head, two eyes look out of the letter slot, the hatch is its jaw, and the red flag is its tail: flag up, somebody is at the door. Every big form is the same arch, flat below and round above.",
  palette: {
    blue: { color: "#1d4fa3", finish: "gloss" },
    iron: "#222836",
    paper: "#efe8d8",
    red: "#c8281e",
    steel: { color: "#9aa5b1", finish: "metal" },
    brass: { color: "#c9973a", finish: "metal" },
    eye: { color: "#ffc23a", finish: "glow" },
  },
  parts: [
    // The box: a deep chest, a narrower rump.
    { name: "chestbox", bone: "chest", shape: "free", pos: [0, 0, -3], mesh: free(arch(29, -12, 3, 13, 21, 1.4)), color: "blue" },
    { name: "rumpbox", bone: "hips", shape: "free", pos: [0, 0, 0], mesh: free(arch(28, -10, 2, 12.5, 27, 1.4)), color: "blue" },
    // In front, under the collar: the slot. You see it only when he is a mailbox.
    { name: "mailslot", bone: "chest", shape: "box", size: [19, 8, 1.6], chamfer: 0.6, pos: [0, 0.6, 7.9], color: "iron" },
    { name: "mailflap", bone: "chest", shape: "box", size: [16, 4.4, 1.4], chamfer: 0.5, pos: [0, 1.6, 8.7], rot: [-12, 0, 0], color: "steel" },
    // Behind: the door of the postman, with its lock.
    { name: "reardoor", bone: "hips", shape: "box", size: [15, 11, 2], chamfer: 0.7, pos: [0, -3.4, -13.4], color: "iron" },
    { name: "rearlatch", bone: "hips", shape: "box", size: [2.2, 7, 1.8], chamfer: 0.5, pos: [5, -3.4, -14.8], color: "steel" },
    {
      name: "rearhinge",
      bone: "hips",
      shape: "cyl",
      r: 1.1,
      h: 3,
      sides: 8,
      pos: [-7, -6.4, -14.2],
      copies: { n: 2, step: [0, 6, 0] },
      color: "steel",
    },

    // The collar, with spikes and a padlock.
    { name: "throat", bone: "neck", shape: "free", pos: [0, -2, 0], rot: [-12, 0, 0], mesh: free(arch(24, -11, 0, 12, 12, 1.4)), color: "blue" },
    { name: "collar", bone: "neck", shape: "lathe", axis: "z", profile: [[11, -2.6], [14.6, -2.6], [15.4, -1.6], [15.4, 1.6], [14.6, 2.6], [11, 2.6]], sides: 24, pos: [0, -2, 0], rot: [-12, 0, 0], color: "iron" }, // prettier-ignore
    { name: "spike", bone: "neck", shape: "free", pos: [0, -2, 0], rot: [-12, 0, 0], mesh: free(spikes), color: "steel" },
    { name: "shackle", bone: "neck", shape: "ring", axis: "z", r: 3, thick: 0.9, pos: [0, -16.4, 5.2], color: "steel" },
    { name: "padlock", bone: "neck", shape: "box", size: [9.4, 7.6, 4.4], chamfer: 1.1, pos: [0, -20.8, 5.2], color: "brass" },
    { name: "keyhole", bone: "neck", shape: "cyl", axis: "z", r: 1.3, h: 1, sides: 10, pos: [0, -20, 7.4], color: "iron" },
    { name: "keyslit", bone: "neck", shape: "box", size: [1.2, 3, 1], pos: [0, -21.8, 7.3], color: "iron" },

    // The head: the hood of a street mailbox.
    { name: "hood", bone: "head", shape: "free", pos: [0, 0, 4], mesh: free(cut(side(24, -4, 9, 12, 29, 1.4), put(new BoxGeometry(23, 9.4, 12), [0, 7.6, 12]))), color: "blue" }, // prettier-ignore
    { name: "hoodrim", bone: "head", shape: "free", pos: [14.2, 0, 4], mesh: free(cut(side(26, -5, 9, 13, 2.8, 0.6), side(21.4, -2.8, 9, 10.7, 9))), mirror: true, color: "iron" }, // prettier-ignore
    // Its emblem: a letter with two ears, and the seal is the nose.
    { name: "badge", bone: "head", shape: "plate", outline: symmetric([[0, 4], [3.6, 4], [6.6, 7], [8, 3.4], [8, -6], [0, -6]]), depth: 1.6, bevel: 0.3, pos: [14.9, 7.6, 4], rot: [0, 90, 0], mirror: true, color: "paper" }, // prettier-ignore
    { name: "badgeflap", bone: "head", shape: "tube", path: [[15.6, 10.6, -3.2], [15.6, 6, 4], [15.6, 10.6, 11.2]], r: 0.6, straight: true, mirror: true, color: "iron" }, // prettier-ignore
    { name: "badgeseal", bone: "head", shape: "cyl", axis: "x", r: 1.9, h: 1.4, sides: 12, pos: [15.8, 5.8, 4], mirror: true, color: "red" },
    { name: "slot", bone: "head", shape: "box", size: [23.4, 10, 2], pos: [0, 7.6, 9.6], color: "iron" },
    { name: "eye", bone: "head", shape: "plate", outline: [[-4, 1], [4, 3.4], [4, -1.6], [2.4, -2.8], [-2.4, -2.8], [-4, -1.4]], depth: 2, bevel: 0.4, pos: [6.4, 6.6, 11.4], mirror: true, color: "eye" }, // prettier-ignore
    {
      name: "brow",
      bone: "head",
      shape: "box",
      size: [15, 3.4, 5],
      chamfer: 0.9,
      pos: [6.6, 11.6, 15.4],
      rot: [14, 0, 15],
      mirror: true,
      color: "steel",
    },
    { name: "ear", bone: "head", shape: "plate", outline: [[-5, -3], [5, -3], [3.8, 6], [1, 13.7], [-3, 6]], depth: 3, bevel: 0.6, pos: [9.2, 19.4, 1], rot: [-8, 18, -8], mirror: true, inset: { color: "paper", margin: 1.8, lift: 0.4, face: "front" }, color: "blue" }, // prettier-ignore

    // The muzzle is a small mailbox, the nose its lock, the hatch its jaw.
    { name: "muzzle", bone: "head", shape: "free", pos: [0, -0.5, 19], mesh: free(arch(18, -3, 0, 5.5, 14, 1.2)), color: "blue" },
    { name: "nose", bone: "head", shape: "ball", size: [8, 5.6, 5], pos: [0, 3, 25.6], color: "iron" },
    { name: "hatch", bone: "jaw", shape: "box", size: [19, 5, 21], chamfer: 1.4, pos: [0, -2.9, 13], color: "blue" },
    { name: "handle", bone: "jaw", shape: "tube", path: [[-6, -2.6, 23], [-6, -2.6, 26], [6, -2.6, 26], [6, -2.6, 23]], r: 1, straight: true, color: "steel" }, // prettier-ignore
    { name: "fang", bone: "jaw", shape: "cyl", r: 1.7, r2: 0.3, h: 7, sides: 8, pos: [7, 2.4, 22.4], mirror: true, color: "steel" },
    // Under his chin: the grip of the hatch, and the hours when the postman comes.
    { name: "grip", bone: "jaw", shape: "tube", path: [[-3.6, -4.8, 7], [-3.6, -7, 7], [-3.6, -7, 19], [-3.6, -4.8, 19]], r: 0.9, straight: true, color: "steel" }, // prettier-ignore
    { name: "hours", bone: "jaw", shape: "box", size: [6, 0.8, 10], chamfer: 0.2, pos: [3.4, -5.5, 13], color: "paper" },
    { name: "hoursline", bone: "jaw", shape: "box", size: [0.8, 0.5, 7], pos: [1.8, -6, 13], copies: { n: 3, step: [1.6, 0, 0] }, color: "iron" },
    // The letter that he does not give to everybody.
    { name: "letter", bone: "jaw", shape: "free", mesh: free(letter), color: "paper" },

    // The flag is his tail.
    { name: "tailroot", bone: "tail1", shape: "tube", path: [[0, -3, 6], [0, 0, 0], [0, 3, -10]], r: 2.6, color: "steel" }, // prettier-ignore
    { name: "tailmid", bone: "tail2", shape: "tube", path: [[0, 0, 0], [0, 5, -8]], r: 2.4, straight: true, color: "steel" }, // prettier-ignore
    { name: "tailjoint", bone: "tail3", shape: "cyl", axis: "x", r: 3.6, h: 5, sides: 12, color: "iron" },
    { name: "flagarm", bone: "tail3", shape: "box", size: [2.6, 27, 3.4], chamfer: 0.6, pos: [0, 12, 0], color: "red" },
    { name: "flag", bone: "tail3", shape: "plate", outline: [[-1, 0], [14, 0], [10.5, 5.5], [14, 11], [-1, 11]], depth: 2.6, bevel: 0.5, pos: [0, 14.5, 0], rot: [0, 90, 0], color: "red" }, // prettier-ignore

    // Four cast feet, with the bolts of the pavement still in them.
    { name: "shoulder", bone: "foreLeg.L", shape: "free", pos: [3.4, 0, 0], mesh: free(side(16, -10.5, 1, 8, 9, 1.2)), color: "blue" },
    { name: "foreboot", bone: "foreShin.L", shape: "loft", corner: 0.24, pos: [1, 0, 0], rings: [{ y: -8.5, w: 8, d: 8 }, { y: -1, w: 9, d: 10 }, { y: 2, w: 7, d: 8 }], color: "iron" }, // prettier-ignore
    { name: "forepaw", bone: "forePaw.L", shape: "free", pos: [1, -5, 2], mesh: free(side(15, 0, 1.5, 5, 11.5, 1)), color: "blue" },
    { name: "foretoe", bone: "forePaw.L", shape: "box", size: [2.6, 3, 3.4], chamfer: 0.7, pos: [-2.6, -3.2, 9], copies: { n: 3, step: [3.6, 0, 0] }, color: "steel" }, // prettier-ignore
    { name: "forebolt", bone: "forePaw.L", shape: "cyl", axis: "x", r: 2, h: 1.6, sides: 6, pos: [7, -2, 2], color: "steel" },
    { name: "haunch", bone: "hindLeg.L", shape: "free", pos: [2.8, 0, 0], mesh: free(side(17, -10.5, 1, 9, 8.4, 1.2)), color: "blue" },
    { name: "hindboot", bone: "hindShin.L", shape: "loft", corner: 0.24, pos: [1, 0, 0], rings: [{ y: -8.5, w: 7.6, d: 7.6 }, { y: -1, w: 8.4, d: 9.6 }, { y: 2, w: 7, d: 8 }], color: "iron" }, // prettier-ignore
    { name: "hindpaw", bone: "hindPaw.L", shape: "free", pos: [1, -5, 1], mesh: free(side(14, 0, 1.5, 5, 10.5, 1)), color: "blue" },
    { name: "hindtoe", bone: "hindPaw.L", shape: "box", size: [2.4, 3, 3.4], chamfer: 0.7, pos: [-2.2, -3.2, 7.6], copies: { n: 3, step: [3.2, 0, 0] }, color: "steel" }, // prettier-ignore
    { name: "hindbolt", bone: "hindPaw.L", shape: "cyl", axis: "x", r: 2, h: 1.6, sides: 6, pos: [6.5, -2, 1], color: "steel" },
  ],
  effects: [
    { play: "postmark", on: ["ram@hit"], bone: "head", at: [0, 7, 33], toward: [0, 0.6, 1], size: 0.7 },
    { play: "chewed-letter", on: ["bite@hit"], bone: "jaw", at: [0, 1, 22] },
    // The slot is on his chest. When he folds up it is the front of the box, when he wakes up the lid flies open.
    { play: "mail-spill", on: ["to-mailbox@land"], bone: "chest", at: [0, 2, 10], toward: [0, 0.7, 1], size: 0.8 },
    { play: "mail-spill", on: ["from-mailbox@leap"], at: [0, 58, 0], toward: [0, 1, 0] },
    { play: "lost-letter", on: ["mailbox"], bone: "chest", at: [0, 0, 10] },
    { play: "dust", on: ["to-mailbox@land", "mailbox-hop@land"], size: 0.6 },
    { play: "dead-letters", on: "break" },
  ],
  forms: {
    mailbox: {
      what: "A blue street mailbox on four cast feet, its flag up, with a letter half in.",
      mould: [
        // The box, round above. Then its four feet, and the flag on its side.
        { shape: "free", mesh: free(arch(31, 12, 47.5, 14, 39)), pos: [0, 0, -0.5] },
        { shape: "box", size: [11.5, 13, 15], pos: [10, 6.5, 10.5], mirror: true },
        { shape: "box", size: [11.5, 13, 15], pos: [10, 6.5, -11.5], mirror: true },
        { shape: "plate", outline: [[-1.7, 0], [1.7, 0], [1.7, 15], [14, 15], [14, 26], [-1.7, 26]], depth: 2.6, pos: [-17.2, 35, 2], rot: [0, 90, 0] }, // prettier-ignore
      ],
      joints: {
        tail1: { at: [0, 48, -2], when: 0.4 },
        tail2: { at: [0, 48, -1], when: 0.4 },
        tail3: { at: [-17.2, 36, 2], turn: [0, 0, 0], via: [-8, 0, 0], when: 0.4 },
        // The hind legs go in between, only their feet stay outside.
        "hindLeg.L": { at: [3, 34, -7], turn: [0, 0, 0], when: 0 },
        "hindShin.L": { at: [8.3, 14, -12], turn: [0, 0, 0], when: 0 },
        "hindPaw.L": { at: [9.3, 5, -14], turn: [0, 0, 0], when: 0 },
        "foreLeg.L": { at: [7.7, 23, 11], turn: [0, 0, 0], via: [12, 0, 0], when: 0 },
        "foreShin.L": { at: [8, 14, 10], turn: [0, 0, 0], via: [6, 0, 0], when: 0.1 },
        "forePaw.L": { at: [11, 5, 13.5], turn: [0, 180, 0], when: 0.1 },
        // Rump and chest go up and into each other: the round top.
        hips: { at: [0, 48.8, -7.6], turn: [0, 0, 0], via: [0, 24, 0], when: 0 },
        chest: { at: [0, 48, 11.6], turn: [0, 0, 0], when: 0 },
        // The collar goes inside on its edge. That is the only way it has room.
        neck: { at: [2, 45.3, -0.6], turn: [0, 90, 0], via: [0, 0, 9], when: 0 },
        // The head is the box under the hood, and the ears stand up inside the rump.
        head: { at: [0, 21, -10], turn: [0, 0, 0], via: [0, -28, 0], when: 0 },
        // The jaw is the hatch in front of the nose, and the letter looks out over it.
        jaw: { at: [-13, 20, 13.8], turn: [-90, 90, 0], via: [0, 0, 11], when: 0.1 },
      },
      peek: { jaw: [0, 0, 12] },
    },
  },
});
