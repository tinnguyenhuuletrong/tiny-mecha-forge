import { defineCreature } from "../src/body.ts";
import { BEAST } from "../bodies/beast.ts";

export default defineCreature(BEAST, {
  name: "emberlow",
  title: "Emberlow",
  concept:
    "A cast-iron parlour stove that got up and walked. An ox for the cold months: the firebox is its belly, the stovepipe its tail, two brass spouts its horns, and it carries the kettle on its back. The round of a stove pipe repeats everywhere.",
  palette: {
    enamel: { color: "#9a2c25", finish: "gloss" },
    iron: "#2a2d34",
    brass: { color: "#c2913a", finish: "metal" },
    ember: { color: "#ff8a2a", finish: "glow" },
  },
  parts: [
    // The belly: a firebox behind, a boiler in front, a brass band where they meet.
    { name: "firebox", bone: "hips", shape: "cyl", axis: "z", r: 12.5, h: 24, sides: 12, bevel: 2.5, pos: [0, 1, 0], color: "enamel" },
    { name: "band", bone: "hips", shape: "ring", axis: "z", r: 12.6, thick: 1.5, pos: [0, 1, 11], color: "brass" },
    { name: "grate", bone: "hips", shape: "box", size: [1.6, 9, 12], chamfer: 0.5, pos: [12, 0, -1], mirror: true, color: "ember" },
    {
      name: "bars",
      bone: "hips",
      shape: "box",
      size: [1.6, 10.5, 1.6],
      pos: [12.9, 0, -5],
      copies: { n: 4, step: [0, 0, 2.7] },
      mirror: true,
      color: "iron",
    },
    { name: "gratesill", bone: "hips", shape: "box", size: [2.4, 1.8, 14], chamfer: 0.5, pos: [12.4, -5.2, -1], mirror: true, color: "iron" },
    { name: "gratehood", bone: "hips", shape: "box", size: [2.4, 1.8, 14], chamfer: 0.5, pos: [12.4, 5.2, -1], mirror: true, color: "iron" },
    { name: "rump", bone: "hips", shape: "ball", size: [21, 21, 9], pos: [0, 1, -11.5], color: "iron" },
    { name: "boiler", bone: "chest", shape: "cyl", axis: "z", r: 13.5, h: 23, sides: 12, bevel: 3, pos: [0, 1, -1.5], color: "enamel" },
    { name: "hotplate", bone: "chest", shape: "cyl", r: 8.5, h: 3, sides: 10, pos: [0, 14, -3], color: "iron" },
    { name: "kettle", bone: "chest", shape: "ball", size: [14, 11, 14], cut: 0.18, pos: [0, 19.5, -3], color: "brass" },
    { name: "kettlelid", bone: "chest", shape: "cyl", r: 3.2, r2: 2, h: 2, pos: [0, 25.2, -3], color: "iron" },
    { name: "kettleknob", bone: "chest", shape: "ball", size: [2.6, 2.6, 2.6], pos: [0, 27, -3], color: "brass" },
    { name: "kettlespout", bone: "chest", shape: "tube", path: [[0, 18, 2], [0, 21, 7], [0, 25.5, 9]], r: [2.4, 1.7, 1.2], color: "brass" }, // prettier-ignore
    {
      name: "kettlehandle",
      bone: "chest",
      shape: "ring",
      axis: "x",
      r: 6.2,
      thick: 0.9,
      arc: 180,
      pos: [0, 22, -3],
      color: "iron",
      note: "a wire handle: it touches the kettle at its two ends only",
    },
    // Neck and head: the door of the stove is its face.
    { name: "collar", bone: "neck", shape: "ball", size: [19, 19, 15], pos: [0, 1, 1], color: "iron" },
    { name: "head", bone: "head", shape: "box", size: [26, 21, 19], chamfer: 4.5, pos: [0, 5.5, 5], color: "enamel" },
    { name: "door", bone: "head", shape: "box", size: [19, 13, 2], chamfer: 0.8, pos: [0, 7, 14.2], color: "iron" },
    { name: "brow", bone: "head", shape: "box", size: [23, 3.2, 4], chamfer: 1, pos: [0, 14.2, 13.2], rot: [14, 0, 0], color: "iron" },
    { name: "eye", bone: "head", shape: "cyl", axis: "z", r: 3.6, h: 1.6, sides: 12, pos: [5.6, 8.5, 15.4], mirror: true, color: "brass" },
    { name: "pupil", bone: "head", shape: "cyl", axis: "z", r: 2.1, h: 1.2, sides: 10, pos: [5.6, 8.5, 16.2], mirror: true, color: "ember" },
    { name: "muzzle", bone: "head", shape: "box", size: [17, 9, 8], chamfer: 2.5, pos: [0, -0.5, 15.5], color: "iron" },
    { name: "nostril", bone: "head", shape: "cyl", axis: "z", r: 1.5, h: 1.2, sides: 8, pos: [3.6, 1, 19.4], mirror: true, color: "ember" },
    { name: "ringnose", bone: "head", shape: "ring", axis: "z", r: 2.6, thick: 0.7, pos: [0, -3.4, 19.6], color: "brass" },
    { name: "horn", bone: "head", shape: "tube", path: [[10, 13, 3], [17, 15.5, 4], [20.5, 21, 8], [19.5, 26, 13]], r: [3.4, 3, 2.2, 1.1], mirror: true, color: "brass" }, // prettier-ignore
    { name: "hornroot", bone: "head", shape: "ball", size: [8, 8, 8], pos: [11, 13, 3], mirror: true, color: "iron" },
    { name: "ear", bone: "head", shape: "plate", outline: [[0, 0], [7, 2], [9, -1], [5, -4], [0, -3]], depth: 1.6, bevel: 0.4, pos: [12.5, 7.5, 1], rot: [0, 20, -10], mirror: true, color: "enamel" }, // prettier-ignore
    { name: "jaw", bone: "jaw", shape: "box", size: [14.5, 4.2, 12], chamfer: 1.4, pos: [0, -1.2, 6.5], color: "iron" },
    { name: "fire", bone: "jaw", shape: "box", size: [10.5, 1, 8], pos: [0, 1.2, 7.5], color: "ember" },
    // The stovepipe, with its rain cap.
    { name: "pipe1", bone: "tail1", shape: "tube", path: [[0, -3, 7], [0, 0, 0], [0, 3, -10]], r: 3.3, straight: true, color: "iron" }, // prettier-ignore
    { name: "pipering1", bone: "tail1", shape: "ring", axis: "z", r: 3.7, thick: 0.9, pos: [0, 0.6, -2], rot: [-17, 0, 0], color: "brass" },
    { name: "pipe2", bone: "tail2", shape: "tube", path: [[0, -0.6, 2], [0, 5, -8]], r: 3.3, straight: true, color: "iron" }, // prettier-ignore
    { name: "pipering2", bone: "tail2", shape: "ball", size: [8, 8, 8], pos: [0, 0, 0], color: "brass" },
    { name: "pipe3", bone: "tail3", shape: "tube", path: [[0, 0, 0], [0, 6, -3], [0, 12, -3]], r: 3.3, color: "iron" }, // prettier-ignore
    { name: "pipering3", bone: "tail3", shape: "ball", size: [8, 8, 8], pos: [0, 0, 0], color: "brass" },
    { name: "cowl", bone: "tail3", shape: "cyl", r: 6.5, r2: 0.8, h: 4.5, sides: 10, pos: [0, 16.5, -3], color: "enamel" },
    { name: "cowlposts", bone: "tail3", shape: "cyl", r: 2.2, h: 3, sides: 8, pos: [0, 13.2, -3], color: "ember" },
    // The clawed feet of an old stove, under enamel fenders.
    { name: "forefender", bone: "foreLeg.L", shape: "loft", corner: 0.24, pos: [2.6, 0, 0], rings: [{ y: -10.5, w: 7, d: 9.5 }, { y: -5, w: 9, d: 14 }, { y: 1, w: 9, d: 15 }, { y: 6.5, w: 5.4, d: 11, x: -0.8 }], color: "enamel" }, // prettier-ignore
    { name: "foretrim", bone: "foreLeg.L", shape: "loft", corner: 0.24, pos: [2.6, 0, 0], rings: [{ y: -11.6, w: 7.6, d: 10.2 }, { y: -9, w: 8.8, d: 11.6 }], color: "brass" }, // prettier-ignore
    {
      name: "forerivet",
      bone: "foreLeg.L",
      shape: "ball",
      size: [1.6, 2, 2],
      pos: [7.2, 0.6, -4.4],
      copies: { n: 3, step: [0, 0, 4.4] },
      color: "brass",
    },
    { name: "foreknee", bone: "foreShin.L", shape: "cyl", axis: "x", r: 3.9, h: 8.6, sides: 10, pos: [0.6, 0, 0], color: "brass" },
    { name: "forecannon", bone: "foreShin.L", shape: "loft", corner: 0.24, pos: [0.6, 0, 0], rings: [{ y: -10.6, w: 7, d: 7.4 }, { y: -6, w: 7.4, d: 8, z: 0.4 }, { y: -1.4, w: 10, d: 10.6 }], color: "iron" }, // prettier-ignore
    { name: "forehoof", bone: "forePaw.L", shape: "box", size: [9.5, 5, 11], taper: [0.78, 0.72], chamfer: 1, pos: [0.6, -2.5, 1.2], color: "iron" },
    {
      name: "foretoe",
      bone: "forePaw.L",
      shape: "ball",
      size: [3.6, 4.4, 6.4],
      cut: 0.35,
      pos: [-2.5, -3.6, 5.8],
      copies: { n: 3, step: [3.1, 0, 0] },
      color: "brass",
    },
    { name: "hindfender", bone: "hindLeg.L", shape: "loft", corner: 0.24, pos: [2.6, 0, 0], rings: [{ y: -10.5, w: 7, d: 9.5 }, { y: -5, w: 9, d: 16 }, { y: 1, w: 9, d: 17 }, { y: 6.5, w: 5.4, d: 13, x: -0.8 }], color: "enamel" }, // prettier-ignore
    { name: "hindtrim", bone: "hindLeg.L", shape: "loft", corner: 0.24, pos: [2.6, 0, 0], rings: [{ y: -11.6, w: 7.6, d: 10.2 }, { y: -9, w: 8.8, d: 11.6 }], color: "brass" }, // prettier-ignore
    {
      name: "hindrivet",
      bone: "hindLeg.L",
      shape: "ball",
      size: [1.6, 2, 2],
      pos: [7.2, 0.6, -4.4],
      copies: { n: 3, step: [0, 0, 4.4] },
      color: "brass",
    },
    { name: "hindknee", bone: "hindShin.L", shape: "cyl", axis: "x", r: 3.9, h: 8.6, sides: 10, pos: [0.6, 0, 0], color: "brass" },
    { name: "hindcannon", bone: "hindShin.L", shape: "loft", corner: 0.24, pos: [0.6, 0, 0], rings: [{ y: -10.6, w: 7, d: 7.4 }, { y: -6, w: 7.4, d: 8, z: 0.4 }, { y: -1.4, w: 10, d: 10.6 }], color: "iron" }, // prettier-ignore
    { name: "hindhoof", bone: "hindPaw.L", shape: "box", size: [9.5, 5, 11], taper: [0.78, 0.72], chamfer: 1, pos: [0.6, -2.5, 1.2], color: "iron" },
    {
      name: "hindtoe",
      bone: "hindPaw.L",
      shape: "ball",
      size: [3.6, 4.4, 6.4],
      cut: 0.35,
      pos: [-2.5, -3.6, 5.8],
      copies: { n: 3, step: [3.1, 0, 0] },
      color: "brass",
    },
  ],
});
