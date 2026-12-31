import { LatheGeometry, Vector2 } from "three";
import { aim, defineModule, each, free, put, range } from "../src/forge.ts";
import type { Vec2, Vec3 } from "../src/forge.ts";
import { tuft } from "../parts/tet.ts";

// Room for size L on "tank-gun" (the cannon, on the deck in front of the turret): x -13 to 13, y -2 to 20, z -16 to 56.
// +y points out of the socket, +z is forward, the origin is the plug.
const Y = 5.4,
  END = 50,
  NODES = [-9, 4, 18, 33];
/** A stalk of bamboo: straight walls, a lip at every joint, and a clean cut at the mouth. */
const stalk = new LatheGeometry(
  (
    [
      [0, -13],
      [4.2, -13],
      [5, -12],
      ...NODES.flatMap((z): Vec2[] => [
        [4.9, z - 1.6],
        [5.9, z - 0.5],
        [5.9, z + 0.5],
        [5, z + 1.6],
      ]),
      [5, END - 3],
      [5.3, END],
      [3.7, END],
      [3.5, END - 9],
      [0, END - 9],
    ] as Vec2[]
  ).map(([r, z]) => new Vector2(r, z)),
  20,
);

/** The string of firecrackers hangs from joint to joint. t runs from 0 to 1. */
const sag = (t: number): Vec3 => [5.9, Y - 1 - 4 * t * (1 - t) * 3.6, 6 + 26 * t];

export default defineModule({
  name: "ong-loi",
  title: "Ống lói",
  concept:
    "The bamboo cannon of the countryside: one fat stalk, a little fire at the back, and a BOOM that sends the old year away. A string of firecrackers hangs along each side.",
  fits: ["tank-gun"],
  size: "L",
  muzzles: [[0, Y, END + 0.6]],
  effects: [{ play: "dai-bac", on: "shot" }],
  palette: {
    red: "@main",
    gold: "@accent",
    bamboo: { color: "#7f9c33", finish: "armor" },
    node: { color: "#5f7a24", finish: "armor" },
    cut: { color: "#e6dcae", finish: "matte" },
    leaf: { color: "#2c8230", finish: "armor" },
    cracker: { color: "#e0200f", finish: "gloss" },
    dark: { color: "#1a0f12", finish: "matte" },
    fire: { color: "#ffb52e", finish: "glow" },
  },
  parts: [
    { name: "cradle", shape: "box", color: "gold", size: [9, 5, 13], taper: [0.8, 0.9], chamfer: 1, pos: [0, 0.6, -1] },
    { name: "stalk", shape: "free", color: "bamboo", mesh: free(put(stalk, [0, Y, 0], [90, 0, 0])) },
    ...each(NODES, (z, i) => ({
      name: `node${i}`,
      shape: "ring" as const,
      color: "node" as const,
      axis: "z" as const,
      r: 5.5,
      thick: 1.2,
      pos: [0, Y, z] as Vec3,
    })),
    { name: "mouthrim", shape: "ring", color: "cut", axis: "z", r: 4.4, thick: 1.5, pos: [0, Y, END] },
    { name: "bore", shape: "cyl", color: "dark", axis: "z", r: 3.8, h: 1, sides: 18, pos: [0, Y, END - 1.4] },
    // red cloth, tied with gold string: over the cradle and behind the mouth
    { name: "wrap", shape: "cyl", color: "red", axis: "z", r: 5.7, h: 6, sides: 18, pos: [0, Y, -3.4] },
    { name: "wrapfront", shape: "cyl", color: "red", axis: "z", r: 5.6, h: 6.4, sides: 18, pos: [0, Y, 41.4] },
    { name: "tie", shape: "ring", color: "gold", axis: "z", r: 5.5, thick: 1.4, pos: [0, Y, 38], copies: { n: 2, step: [0, 0, 6.8] } },
    // the touch hole, where the fire goes in: on his right, so that it never stands before his mouth
    { name: "pan", shape: "cyl", color: "gold", r: 1.6, r2: 2.4, h: 2.4, sides: 12, pos: [-3.9, Y + 3.9, 0.9], rot: [0, 0, 45] },
    { name: "flame", shape: "free", color: "fire", pos: [-4.6, Y + 4.8, 0.9], mesh: free(tuft([0, 0, 0], [-0.35, 1, 0], [0, 0, 1], 4.6, 2.8, 2.8)) },
    // firecrackers
    ...range(11, (i, t) => ({
      name: `cracker${i}`,
      shape: "cyl" as const,
      color: i % 2 ? ("red" as const) : ("cracker" as const),
      r: 1.25,
      h: 4.4,
      sides: 6,
      pos: sag(t),
      rot: [i % 2 ? 18 : -18, 0, 14] as Vec3,
      mirror: true,
    })),
    {
      name: "string",
      shape: "tube",
      color: "gold",
      r: 0.7,
      mirror: true,
      path: [[4.4, Y, 4], ...range(5, (_, t): Vec3 => [sag(t)[0], sag(t)[1] + 1.4, sag(t)[2]]), [4.4, Y, 33]],
    },
    // a last sprig that nobody cut off
    ...each(
      [
        [[0.6, 0.8, 0.5], 8],
        [[0.9, 0.35, -0.1], 7.4],
        [[0.5, 0.7, -0.8], 7],
      ] as [Vec3, number][],
      ([dir, l], i) => ({
        name: `leaf${i}`,
        shape: "plate" as const,
        color: "leaf" as const,
        outline: [
          [-0.7, 0],
          [-1.9, l * 0.4],
          [0, l],
          [1.9, l * 0.4],
          [0.7, 0],
        ] as Vec2[],
        depth: 0.9,
        bevel: 0.12,
        pos: [4.2, Y + 3.4, 33] as Vec3,
        rot: aim(dir, [0, 1, 0.6]),
      }),
    ),
  ],
});
