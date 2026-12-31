import { BEAST } from "../bodies/beast.ts";
import { heart, hem, petals, shell, tuft } from "../parts/tet.ts";
import { defineCreature } from "../src/body.ts";
import { free, put, range, skin } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";

/** The one big shape: a horn that rolls up like a cloud. It starts on the forehead, goes up, back, down and in. */
const horn = skin(
  range(22, (_, t) => {
    const a = ((-32 + 425 * t) * Math.PI) / 180,
      r = 13.5 - 9.3 * t ** 0.9,
      thick = 5 * (1 - t) ** 0.7 + 1.1,
      x = 8.5 + 9 * t;
    return range(12, (k): Vec3 => {
      const b = (k / 12) * Math.PI * 2,
        at = r + Math.cos(b) * thick;
      return [x + Math.sin(b) * thick, 23 + Math.sin(a) * at, -9 + Math.cos(a) * at];
    });
  }),
);
/** The belly: a silk lantern, round between its two rings. */
const lantern = skin(
  range(9, (_, t) =>
    range(24, (i): Vec3 => {
      const r = 9 + 7 * Math.sin(t * Math.PI) ** 0.62,
        a = (i / 24) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r, -11.5 + 24.5 * t];
    }),
  ),
);
const blossom = (r: number) => free([{ geometry: petals(r) }, { geometry: heart(r * 0.62), color: "gold" }]);

export default defineCreature(BEAST, {
  name: "dinh-mui",
  title: "Đinh Mùi",
  concept:
    "The goat of the lunar year 2027, and the partner of the lion Giao Thừa: he is red with white fur, the goat is white with a red heart. Đinh is the small fire, the fire of a lamp, so the belly is a lantern, the beard is its tassel and the tail is a string of firecrackers, already lit. White, red and gold, as on a painted clay toy. The one big shape is the horn: it rolls up like a cloud of good luck.",
  palette: {
    fur: { color: "#f3ead6", finish: "matte" },
    son: { color: "#b80f0a", finish: "gloss" },
    gold: { color: "#e2950a", finish: "armor" },
    dao: { color: "#ee6d93", finish: "armor" },
    mai: { color: "#f7c800", finish: "armor" },
    ink: { color: "#1a0f12", finish: "matte" },
    eye: { color: "#fff0a8", finish: "glow" },
    spark: { color: "#ff9a2e", finish: "glow" },
  },
  parts: [
    // The lantern, with a gold ring at each end.
    { name: "lantern", bone: "hips", shape: "free", pos: [0, 2, 0], mesh: free(lantern), color: "son" },
    { name: "rearring", bone: "hips", shape: "cyl", axis: "z", r: 10, h: 3, sides: 24, bevel: 0.7, pos: [0, 2, -11.6], color: "gold" },
    { name: "rump", bone: "hips", shape: "ball", size: [17, 17, 8], pos: [0, 2, -12.6], color: "fur" },
    { name: "frontring", bone: "hips", shape: "cyl", axis: "z", r: 10.4, h: 3, sides: 24, bevel: 0.7, pos: [0, 2, 12.2], color: "gold" },

    { name: "breast", bone: "chest", shape: "ball", size: [26, 27, 27], pos: [0, 1, -1], color: "fur" },
    { name: "throat", bone: "neck", shape: "ball", size: [21, 24, 23], pos: [0, 2, -0.5], color: "fur" },
    { name: "bell", bone: "neck", shape: "ball", size: [9.5, 9.5, 9.5], pos: [0, -11, 9.4], color: "gold" },
    { name: "bellslit", bone: "neck", shape: "box", size: [1.6, 5, 2], chamfer: 0.5, pos: [0, -13, 13], rot: [24, 0, 0], color: "ink" },

    // The head: round and big, with the eyes of the lion.
    {
      name: "skull",
      bone: "head",
      shape: "free",
      mesh: free(
        shell([
          [-5, 17, 15, 4],
          [-1, 25, 21, 4],
          [6, 29, 25, 4],
          [13, 28, 25, 3.6],
          [19, 21, 19, 3],
          [22.4, 10, 9, 2.6],
        ]),
      ),
      color: "fur",
    },
    {
      name: "muzzle",
      bone: "head",
      shape: "free",
      mesh: free(
        put(
          shell(
            [
              [-6, 21, 18],
              [4, 18.4, 15.4],
              [12, 15.6, 13],
              [16, 13, 10.6],
              [17.8, 9.4, 7.4],
              [18.8, 4.6, 3.6],
            ],
            2.8,
          ),
          [0, 3.4, 10],
          [100, 0, 0],
        ),
      ),
      color: "fur",
    },
    { name: "nose", bone: "head", shape: "ball", size: [8.4, 5, 5], pos: [0, 3.4, 26.6], color: "dao" },
    { name: "nostril", bone: "head", shape: "cyl", axis: "z", r: 0.9, h: 2, sides: 10, pos: [2, 3, 28.4], mirror: true, color: "ink" },
    { name: "eyerim", bone: "head", shape: "ring", axis: "z", r: 5.8, thick: 1.6, pos: [8, 11.4, 14], rot: [-6, 26, 0], mirror: true, color: "gold" },
    { name: "eye", bone: "head", shape: "ball", size: [10.4, 10.4, 7], pos: [8, 11.4, 13.4], rot: [-6, 26, 0], mirror: true, color: "eye" },
    { name: "pupil", bone: "head", shape: "ball", size: [7.4, 5.8, 3], pos: [8.6, 11.2, 16.4], rot: [-6, 26, 0], mirror: true, color: "ink" },
    {
      name: "glint",
      bone: "head",
      shape: "cyl",
      axis: "z",
      r: 1,
      h: 2,
      sides: 10,
      pos: [9.3, 12.5, 17.3],
      rot: [-6, 26, 0],
      mirror: true,
      color: "eye",
    },
    { name: "horn", bone: "head", shape: "free", mesh: free(horn), mirror: true, color: "gold" },
    { name: "ear", bone: "head", shape: "free", mesh: free(tuft([11, 9, 2], [1, -0.32, -0.1], [0, 0.3, 1], 15, 9, 4)), mirror: true, color: "fur" },
    {
      name: "earin",
      bone: "head",
      shape: "free",
      mesh: free(tuft([13, 8.4, 3.1], [1, -0.32, -0.1], [0, 0.3, 1], 10, 5.6, 4)),
      mirror: true,
      color: "dao",
    },
    { name: "mai", bone: "head", shape: "free", pos: [0, 20, 11.4], rot: [-34, 0, 0], mesh: blossom(7), weld: "skull", color: "mai" },

    { name: "chin", bone: "jaw", shape: "ball", size: [11.4, 6, 20], pos: [0, -1.6, 11.6], color: "fur" },
    { name: "beardknot", bone: "jaw", shape: "ball", size: [6, 5, 6], pos: [0, -5, 16], color: "gold" },
    { name: "beard", bone: "jaw", shape: "cyl", r: 4.6, r2: 2, h: 11, sides: 14, pos: [0, -12, 16], color: "son" },

    // Three crackers and the flame.
    {
      name: "cracker1",
      bone: "tail1",
      shape: "cyl",
      axis: "z",
      r: 3.6,
      h: 11,
      sides: 14,
      bevel: 0.7,
      pos: [0, 0.6, -3],
      rot: [17, 0, 0],
      color: "son",
    },
    { name: "knot2", bone: "tail2", shape: "ball", size: [6.4, 6.4, 6.4], color: "gold" },
    {
      name: "cracker2",
      bone: "tail2",
      shape: "cyl",
      axis: "z",
      r: 3.4,
      h: 8,
      sides: 14,
      bevel: 0.7,
      pos: [0, 2.6, -4.1],
      rot: [32, 0, 0],
      color: "son",
    },
    { name: "knot3", bone: "tail3", shape: "ball", size: [6.4, 6.4, 6.4], color: "gold" },
    { name: "cracker3", bone: "tail3", shape: "cyl", r: 3.4, h: 9, sides: 14, bevel: 0.7, pos: [0, 6, -1], color: "son" },
    { name: "flame", bone: "tail3", shape: "free", mesh: free(tuft([0, 9.6, -1], [0, 1, 0.12], [0, 0, 1], 11, 8.4, 7.4)), color: "spark" },

    // Legs: white fur, red boots, gold toes. A goat has two on each foot.
    ...(["fore", "hind"] as const).flatMap((at) => {
      const deep = at === "fore" ? 14 : 16;
      return [
        {
          name: `${at}thigh`,
          bone: `${at}Leg.L`,
          shape: "free",
          pos: [1.8, 0, 0],
          mesh: free(
            shell([
              [-9, 9, deep * 0.8],
              [-3, 10.4, deep],
              [3, 9.6, deep * 0.96],
              [7.6, 5, deep * 0.5],
            ]),
          ),
          color: "fur",
        },
        { name: `${at}hem`, bone: `${at}Leg.L`, shape: "free", pos: [1.8, 0, 0], mesh: free(hem(-7.4, 7.6, deep * 0.74, 8, 7, 0.4)), color: "fur" },
        { name: `${at}boot`, bone: `${at}Shin.L`, shape: "cyl", r: 4.6, r2: 3.8, h: 11, sides: 14, bevel: 0.6, pos: [0.8, -4.6, 0], color: "son" },
        { name: `${at}shoe`, bone: `${at}Paw.L`, shape: "ball", size: [11, 9.4, 13], cut: 0.12, pos: [0.8, -1.4, 0.6], color: "son" },
        { name: `${at}toe`, bone: `${at}Paw.L`, shape: "ball", size: [5.4, 5.8, 6.6], cut: 0.1, pos: [-1.9, -2.5, 6], copies: { n: 2, step: [5.4, 0, 0] }, color: "gold" }, // prettier-ignore
      ] as const;
    }),
    // One peach blossom on each shoulder.
    { name: "peach", bone: "foreLeg.L", shape: "free", pos: [6.6, 0.4, 0], rot: [0, 90, 0], mesh: blossom(6.4), color: "dao" },
  ],
});
