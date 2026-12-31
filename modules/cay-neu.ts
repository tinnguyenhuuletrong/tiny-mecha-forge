import { defineModule, each, range } from "../src/forge.ts";
import type { Vec3 } from "../src/types.ts";

const TIP = 78;
/** The tip bends forward and out under the weight of the lantern. k runs from 0 to 1. */
const bow = (k: number): Vec3 => [-5 * k * k, -17 * k * k, TIP - 17 + 13 * Math.sin(k * 1.9)];
const round = (deg: number, r: number): [number, number] => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
const LANTERN = bow(1);

export default defineModule({
  name: "cay-neu",
  title: "Cây nêu",
  concept:
    "The bamboo pole that stands at every gate from the 23rd until the 7th day of Tết: a lantern shows the ancestors the way, firecrackers keep the bad luck out.",
  fits: ["hand"],
  size: "L",
  hold: "staff",
  effects: [
    // Dark while the pole folds, and dark when he sleeps.
    {
      play: "den-long",
      on: ["idle", "walk", "run", "boost", "jump", "dodge-left", "dodge-right", "slash", "chop", "guard", "hit", "victory"],
      at: [LANTERN[0], LANTERN[1], LANTERN[2] - 15],
    },
    { play: "day-phao", on: "swing", at: [0, -4, 54] },
    { play: "mai-no", on: "hit" },
  ],
  palette: {
    bamboo: "#8fa63a",
    node: "#5f7a24",
    leaf: "#2c8230",
    gold: "#e2950a",
    red: { color: "#b80f0a", finish: "gloss" },
    lantern: { color: "#e0200f", finish: "gloss" },
  },
  parts: [
    {
      name: "pole",
      shape: "tube",
      color: "bamboo",
      path: [[0, 0, -20], [0, 0, 0], [0, 0, 40], ...range(5, (_, t) => bow(t))],
      r: [2.1, 2.1, 2, 1.9, 1.7, 1.4, 1.1, 0.7],
    },
    { name: "root", shape: "cyl", color: "gold", r: 3.2, r2: 2.2, h: 5, axis: "z", sides: 12, pos: [0, 0, -20], rot: [180, 0, 0] },
    { name: "wrap", shape: "cyl", color: "red", r: 2.7, h: 9, axis: "z", sides: 12, pos: [0, 0, 0] },
    ...each([-12, 9, 20, 31, 52], (z) => ({
      name: `node${z}`,
      shape: "cyl" as const,
      color: "node" as const,
      r: 2.6,
      h: 1.3,
      axis: "z" as const,
      sides: 10,
      pos: [0, 0, z] as Vec3,
    })),
    // three rings of firecrackers
    ...range(15, (i) => {
      const ring = Math.floor(i / 5),
        [x, y] = round((i % 5) * 72 + ring * 36, 2.7);
      return {
        name: `cracker${i}`,
        shape: "cyl" as const,
        color: i % 2 ? ("red" as const) : ("lantern" as const),
        r: 1.4,
        h: 6,
        axis: "z" as const,
        sides: 6,
        pos: [x, y, 37 + ring * 4.6] as Vec3,
        rot: [(y / 2.7) * 22, (-x / 2.7) * 22, 0] as Vec3,
      };
    }),
    ...each(
      [
        [0.15, 60],
        [0.15, 200],
        [0.4, 320],
        [0.4, 120],
        [0.65, 250],
        [0.65, 40],
        [0.95, 100],
        [0.95, 270],
      ] as [number, number][],
      ([k, a], i) => ({
        name: `leaf${i}`,
        shape: "plate" as const,
        color: "leaf" as const,
        outline: [
          [-0.7, 0],
          [-2.2, 4.5],
          [0, 11],
          [2.2, 4.5],
          [0.7, 0],
        ] as [number, number][],
        depth: 0.9,
        bevel: 0.12,
        pos: bow(k),
        rot: [90 - 30, 0, a] as Vec3,
      }),
    ),
    { name: "string", shape: "cyl", color: "gold", r: 0.6, h: 9, axis: "z", sides: 6, pos: [LANTERN[0], LANTERN[1], LANTERN[2] - 4] },
    { name: "cap", shape: "cyl", color: "gold", r: 3.4, h: 2.2, axis: "z", sides: 14, pos: [LANTERN[0], LANTERN[1], LANTERN[2] - 8.4] },
    { name: "lantern", shape: "ball", color: "lantern", size: [15, 15, 13], pos: [LANTERN[0], LANTERN[1], LANTERN[2] - 15] },
    { name: "rib", shape: "ring", color: "gold", r: 7.3, thick: 1.2, axis: "z", pos: [LANTERN[0], LANTERN[1], LANTERN[2] - 15] },
    { name: "foot", shape: "cyl", color: "gold", r: 3.4, h: 2.2, axis: "z", sides: 14, pos: [LANTERN[0], LANTERN[1], LANTERN[2] - 21.6] },
    {
      name: "tassel",
      shape: "cyl",
      color: "red",
      r: 1,
      r2: 2,
      h: 7,
      axis: "z",
      sides: 10,
      pos: [LANTERN[0], LANTERN[1], LANTERN[2] - 25.6],
      rot: [180, 0, 0],
    },
  ],
});
