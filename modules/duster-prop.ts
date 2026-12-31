import { aim, defineModule, each } from "../src/forge.ts";

// Drawn for the nose of a ship: +z ahead, +y is DOWN. It hangs from a lip over the grille, so that it turns in front of the grille.
const Y = 9;
const BLADES = 5.6; // how far ahead they turn
/** Four blades in an X. A little flatter than square: that is wider from above, and fits the room. */
const X = [38, 142, 218, 322];
/** A blade is drawn upright. This lays it out at `deg` and turns it to bite the air. */
const pitched = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return aim([Math.cos(a), Math.sin(a), 0], [-0.5 * Math.sin(a), 0.5 * Math.cos(a), 0.87]);
};

export default defineModule({
  name: "duster-prop",
  title: "Duster prop",
  concept: "The big slow propeller of a crop duster, and the gun that hides in the middle of its hub.",
  fits: ["ship-gun"],
  size: "L",
  muzzles: [[0, Y, 15.6]],
  effects: [
    { play: "prop-blur", on: "always", at: [0, Y, BLADES + 1] },
    { play: "rivet-spit", on: "shot" },
    { play: "clang", on: "hit" },
  ],
  palette: {
    tip: "@second",
    iron: { color: "#2b2f36", finish: "metal" },
    steel: { color: "#9aa3ab", finish: "metal" },
    rust: { color: "#a8502a", finish: "matte" },
  },
  parts: [
    { name: "foot", shape: "box", color: "iron", size: [5, 9, 3], pos: [0, 3.4, -0.4], chamfer: 0.7, note: "from the lip down to the shaft" },
    { name: "shaft", shape: "cyl", color: "iron", axis: "z", r: 2.6, h: 7, pos: [0, Y, -0.6], sides: 14 },
    { name: "collar", shape: "cyl", color: "steel", axis: "z", r: 5, r2: 4.4, h: 2.4, pos: [0, Y, 2], sides: 20, bevel: 0.5 },
    {
      name: "bolt",
      shape: "cyl",
      color: "iron",
      axis: "z",
      r: 0.7,
      h: 1,
      sides: 6,
      pos: [0, Y + 3.4, 3.2],
      copies: { n: 8, orbit: [0, 0, 45], orbitAt: [0, Y, 3.2] },
    },
    ...each(X, (turn, i) => ({
      name: `blade-${i}`,
      shape: "plate",
      color: "steel",
      outline: [
        [-1.4, 1],
        [-1.8, 4],
        [-2.7, 7],
        [-2.7, 11],
        [2.3, 11],
        [2.3, 7],
        [1.6, 4],
        [1.4, 1],
      ],
      depth: 1.3,
      bevel: 0.3,
      pos: [0, Y, BLADES],
      rot: pitched(turn),
    })),
    ...each(X, (turn, i) => ({
      name: `tip-${i}`,
      shape: "plate",
      color: "tip",
      outline: [
        [-2.8, 10.6],
        [-2.4, 13],
        [-0.8, 14],
        [0.6, 14],
        [1.9, 13],
        [2.4, 10.6],
      ],
      depth: 1.5,
      bevel: 0.3,
      pos: [0, Y, BLADES],
      rot: pitched(turn),
    })),
    {
      name: "spinner",
      shape: "lathe",
      color: "rust",
      axis: "z",
      sides: 18,
      profile: [
        [0, 0],
        [3.8, 0],
        [3.8, 3],
        [3.2, 6.4],
        [1.9, 9.4],
        [1.2, 9.4],
        [1, 7],
        [0, 7],
      ],
      pos: [0, Y, 3.2],
    },
    { name: "barrel", shape: "cyl", color: "iron", axis: "z", r: 1.1, h: 5, pos: [0, Y, 13], sides: 12 },
  ],
});
