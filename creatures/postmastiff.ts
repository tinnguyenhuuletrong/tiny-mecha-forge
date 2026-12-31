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

/** Nine spikes round the collar. The lowest place is for the padlock, and none points straight to the side: there the mailbox has no room for it. */
const spikes = group(
  ...[-148, -116, -64, -32, 0, 32, 64, 116, 148].map((a) => put(put(new ConeGeometry(2.2, 6, 8), [0, 17.4, 0]), [0, 0, 0], [0, 0, a])),
);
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
const onLetter = (g: Parameters<typeof put>[0]) => droop(put(g, [-7.6, 0.4, 13.5]));
const letter = [
  { geometry: onLetter(put(new BoxGeometry(31, 1.2, 17, 48, 1, 1), [2, 0, 0])) },
  // The address, and the stamp in its corner. You read it from the tip of his nose.
  {
    geometry: onLetter(group(...range(3, (i) => put(new BoxGeometry(1.1, 0.8, [8, 8, 5][i]!, 1, 1, 1), [-4.2 - i * 2.2, 0.6, [2.6, 2.6, 1.1][i]!])))),
    color: "iron",
  },
  { geometry: onLetter(put(new BoxGeometry(4.2, 1, 4.4, 8, 1, 1), [-10.8, 0.7, -5])), color: "red" },
  // On its back, a second stamp: this side shows when the letter hangs out of the hatch of the mailbox.
  { geometry: onLetter(put(new BoxGeometry(4.2, 1, 4.4, 8, 1, 1), [-10.4, -0.6, 5])), color: "red" },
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
    { name: "chestbox", bone: "chest", shape: "free", pos: [0, 0, -3.75], mesh: free(arch(31, -12, 8, 8, 22.5, 1.4)), color: "blue" },
    { name: "rumpbox", bone: "hips", shape: "free", pos: [0, 0, 0], mesh: free(arch(24, -11, 3, 12, 27, 1.4)), color: "blue" },
    // Under the belly: the plate of the box with its letter. When he sits up as a mailbox, this is the front.
    { name: "bellyplate", bone: "chest", shape: "box", size: [19, 1.6, 15], chamfer: 0.6, pos: [0, -12.2, -7], color: "iron" },
    { name: "bellyletter", bone: "chest", shape: "box", size: [14, 1.2, 9.6], chamfer: 0.4, pos: [0, -13, -7], color: "paper" },
    { name: "bellyflap", bone: "chest", shape: "tube", path: [[-6.4, -13.6, -2.8], [0, -13.6, -7.4], [6.4, -13.6, -2.8]], r: 0.5, straight: true, color: "iron" }, // prettier-ignore
    { name: "bellyseal", bone: "chest", shape: "cyl", axis: "y", r: 1.6, h: 1.2, sides: 12, pos: [0, -13.8, -7.6], color: "red" },
    { name: "bellydoor", bone: "hips", shape: "box", size: [13, 1.4, 12.4], chamfer: 0.5, pos: [0, -11.1, -5.2], color: "iron" },
    { name: "bellyhole", bone: "hips", shape: "cyl", axis: "y", r: 1.6, h: 1.4, sides: 10, pos: [4, -11.8, -4], color: "brass" },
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
    { name: "hoodrim", bone: "head", shape: "free", pos: [14.2, 0, 4], mesh: free(cut(side(28, -5, 9, 15, 2.8, 0.6), side(21.4, -2.8, 9, 10.7, 9))), mirror: true, color: "iron" }, // prettier-ignore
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
    // Pinned back, as an angry dog has them. So they lie flat on the hood of the mailbox.
    { name: "ear", bone: "head", shape: "plate", outline: [[-5, -3], [5, -3], [4, 6], [1.5, 14], [-3, 6]], depth: 3, bevel: 0.6, pos: [8, 20, 5], rot: [-76, 10, -4], mirror: true, inset: { color: "paper", margin: 1.8, lift: 0.4, face: "front" }, color: "blue" }, // prettier-ignore

    // The muzzle is a small mailbox, the nose its lock, the hatch its jaw.
    { name: "muzzle", bone: "head", shape: "free", pos: [0, -0.5, 17], mesh: free(arch(18, -3, 0, 5.5, 12, 1.2)), color: "blue" },
    { name: "nose", bone: "head", shape: "ball", size: [8, 5.6, 5], pos: [0, 3, 23], color: "iron" },
    { name: "hatch", bone: "jaw", shape: "box", size: [19, 5, 22], chamfer: 1.4, pos: [0, -2.9, 10.5], color: "blue" },
    { name: "handle", bone: "jaw", shape: "tube", path: [[-6, -2.6, 21], [-6, -2.6, 24], [6, -2.6, 24], [6, -2.6, 21]], r: 1, straight: true, color: "steel" }, // prettier-ignore
    { name: "fang", bone: "jaw", shape: "cyl", r: 1.7, r2: 0.3, h: 7, sides: 8, pos: [7, 2.4, 20], mirror: true, color: "steel" },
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
    { name: "foreshin", bone: "foreShin.L", shape: "loft", corner: 0.24, pos: [1, 0, 0], rings: [{ y: -8.5, w: 8, d: 8 }, { y: -1, w: 9, d: 10 }, { y: 2, w: 7, d: 8 }], color: "iron" }, // prettier-ignore
    { name: "forepaw", bone: "forePaw.L", shape: "free", pos: [1, -5, 2], mesh: free(side(15, 0, 1.5, 5, 11.5, 1)), color: "blue" },
    { name: "foretoe", bone: "forePaw.L", shape: "box", size: [2.6, 3, 3.4], chamfer: 0.7, pos: [-2.6, -3.2, 9], copies: { n: 3, step: [3.6, 0, 0] }, color: "steel" }, // prettier-ignore
    { name: "forebolt", bone: "forePaw.L", shape: "cyl", axis: "x", r: 2, h: 1.6, sides: 6, pos: [7, -2, 2], color: "steel" },
    { name: "haunch", bone: "hindLeg.L", shape: "free", pos: [2.8, 0, 0], mesh: free(side(17, -10.5, 1, 9, 8.4, 1.2)), color: "blue" },
    { name: "hindshin", bone: "hindShin.L", shape: "loft", corner: 0.24, pos: [1, 0, 0], rings: [{ y: -8.5, w: 7.6, d: 7.6 }, { y: -1, w: 8.4, d: 9.6 }, { y: 2, w: 7, d: 8 }], color: "iron" }, // prettier-ignore
    { name: "hindpaw", bone: "hindPaw.L", shape: "free", pos: [1, -5, 1], mesh: free(side(14, 0, 1.5, 5, 10.5, 1)), color: "blue" },
    { name: "hindtoe", bone: "hindPaw.L", shape: "box", size: [2.4, 3, 3.4], chamfer: 0.7, pos: [-2.2, -3.2, 7.6], copies: { n: 3, step: [3.2, 0, 0] }, color: "steel" }, // prettier-ignore
    { name: "hindbolt", bone: "hindPaw.L", shape: "cyl", axis: "x", r: 2, h: 1.6, sides: 6, pos: [6.5, -2, 1], color: "steel" },
  ],
  forms: {
    mailbox: {
      what: "The street mailbox he was: four feet on the pavement, a round hood, a hatch with a handle, and the red flag up.",
      mould: [
        { shape: "free", mesh: free(side(28, 6.5, 59, 15, 32, 1.2)), pos: [0, 0, 0] }, // the box and its round hood
        { shape: "box", size: [11.5, 7, 30], pos: [9.5, 3.5, 0], mirror: true }, // its feet
        { shape: "box", size: [19, 20, 7], pos: [0, 54, 16.5] }, // the hatch
        {
          shape: "free",
          mesh: free(group(put(new BoxGeometry(3, 30, 4), [18.6, 51, -4]), put(new BoxGeometry(3, 11, 14), [18.6, 60, -11]))),
          pos: [0, 0, 0],
        }, // the flag on its arm
        { shape: "box", size: [10, 17, 7], pos: [-15, 55, 17] }, // a letter hangs out
      ],
      joints: {
        tail1: { at: [0, 24, 2], when: 0 },
        tail2: { at: [0, 38, 5], when: 0, via: [0, 8, 0] },
        tail3: { at: [18.6, 40, -4], when: 0.1, via: [6, -6, 0] },
        "foreLeg.L": { at: [8.1, 17, 6], when: 0.2 },
        "foreShin.L": { at: [10.4, 18, 6], when: 0.2 },
        "forePaw.L": { at: [8.5, 5, 4.5], when: 0.2 },
        "hindLeg.L": { at: [9, 17, -5.5], when: 0.2 },
        "hindShin.L": { at: [10.4, 18, -5.5], when: 0.2 },
        "hindPaw.L": { at: [9, 5, -8.5], when: 0.2 },
        hips: { at: [0, 22, 2.5], turn: [-90, 0, 0], when: 0.2 },
        chest: { at: [0, 38.5, 2], turn: [-90, 0, 0], when: 0.3 },
        neck: { at: [0, 37, 1.5], turn: [0, 36, 0], when: 0.35 },
        head: { at: [0, 50, -4], when: 0.35 },
        jaw: { at: [0, 41.5, 14.6], turn: [-90, 0, 0], when: 0.55 },
      },
      peek: { jaw: [28, 0, 0], tail3: [-12, 0, 0] },
    },
  },
});
