import { BoxGeometry, ExtrudeGeometry, Shape, SphereGeometry, Vector2 } from "three";
import { aim, cut, defineMech, each, free, group, inlay, polygon, put, range, sheet, skin, warp } from "../src/forge.ts";
import type { Vec3 } from "../src/forge.ts";
import { bloom, heart, hem, oval, petals, shell, tuft } from "../parts/tet.ts";

// The head: a lion-dance head. The corners of the mouth go up, so everything round the mouth uses the same smile.
const smile = (g: ReturnType<typeof shell>) => warp(g, ([x, y, z]) => [x, y + 4.6 * (Math.abs(x) / 17) ** 2, z]);
const EYE: Vec3 = [8.4, 19.6, 13.4];
const socket = (s: number) => put(new SphereGeometry(6.4, 18, 12), [EYE[0] * s, EYE[1], EYE[2] + 0.6]);
const skull = cut(
  shell([
    [1, 27, 22, -3],
    [7, 34, 28, -3],
    [15, 38, 32, -3],
    [23, 38, 33, -2.6],
    [30, 33, 29.5, -2.8],
    [35, 23, 21, -3.6],
    [37.2, 10, 9, -4],
  ]),
  socket(1),
  socket(-1),
);

// The mane: fur all round the face, from the jaw up to the ears.
const mane = (n: number, from: number, to: number, r: number, long: number, z: number, wide: number) =>
  group(
    ...range(n, (_, t) => {
      const a = ((from + (to - from) * t) * Math.PI) / 180,
        x = Math.cos(a),
        y = Math.sin(a);
      return tuft([x * r, 16 + y * r * 0.94, z], [x, y - 0.1, -0.5], [0.3 * x, 0, 1], long * (0.86 + 0.28 * Math.sin(t * Math.PI)), wide);
    }),
  );

// Lion cloth: a curtain with a scalloped hem, wrapped round the back. Angle 0 is straight back.
const cloth = (span: number, v0: number, v1: number, at: (v: number) => [r: number, y: number], bows: number, deep: number, flat = 0.7) =>
  sheet(
    (u, v) => {
      const a = ((u - 0.5) * span * Math.PI) / 180,
        k = v0 + (v1 - v0) * v,
        [r, y] = at(k);
      return [Math.sin(a) * r, y - k * deep * Math.abs(Math.sin(u * bows * Math.PI)) ** 0.7, -Math.cos(a) * r * flat];
    },
    bows * 4,
    2,
  );

type Flower = [at: Vec3, turn: Vec3, r: number];
const MAI = {
  path: [
    [-3, 0, 1],
    [5, -8, -12.5],
    [20, -3, -18.5],
    [29, 13, -15.5],
    [34, 35, -11.5],
  ] as Vec3[],
  twig: [
    [28, 9, -16.5],
    [34, 14, -13.5],
    [40.5, 21, -11],
  ] as Vec3[],
  flowers: [
    [[34, 35, -9], [-10, 10, 0], 7.6],
    [[27, 23, -11.5], [0, -10, 20], 6.6],
    [[40, 20, -9], [0, 20, 40], 7],
    [[31, 11, -10], [15, 10, 10], 6],
  ] as Flower[],
};
const DAO = {
  path: [
    [3, 0, 1],
    [-2, -8, -17.5],
    [-17, -4, -23.5],
    [-28, 11, -20],
    [-28, 36, -17],
  ] as Vec3[],
  twig: [
    [-25, 9, -21.5],
    [-34, 15, -18],
    [-36, 28, -16.5],
  ] as Vec3[],
  flowers: [
    [[-28.4, 37, -15], [-10, -10, 10], 7.6],
    [[-28, 25, -17.8], [0, 5, 30], 6],
    [[-37, 15.6, -16.5], [0, -20, 0], 6.8],
    [[-36, 29.5, -15.5], [0, -10, 50], 5.8],
  ] as Flower[],
};

// The shoulder: a round shell with a whole mai blossom laid over it.
const dome = shell(
  [
    [-5, 18, 20],
    [0, 20, 22],
    [5, 17.6, 19.6],
    [8.6, 11, 12.6],
    [10.4, 4, 5],
  ],
  2.3,
  24,
);
const fiveLobes = new Shape(
  range(40, (i) => {
    const a = (i / 40) * Math.PI * 2,
      r = 7.8 * (0.45 + 0.55 * Math.abs(Math.cos(2.5 * a)) ** 0.55);
    return new Vector2(r * Math.cos(a), r * Math.sin(a) * 1.08);
  }),
);
const lobes = put(new ExtrudeGeometry(fiveLobes, { depth: 24, bevelEnabled: false, steps: 1 }), [0, -4, 0], [-90, 0, 0]);

export default defineMech({
  name: "giao-thua",
  title: "Giao Thừa",
  concept:
    "The lion of the lion dance on New Year's Eve: at midnight he wakes, plants the tall cây nêu at the gate, and lets no bad luck in until the seventh day. His heart is a drum. He carries yellow mai from the South and pink peach from the North, so it is Tết in every home. Every plate is a scallop of lion cloth. As a ship he is the flower boat that comes up the river before Tết; as a tank he is the first guest of the year, who rolls to your door on festival drums.",
  palette: {
    son: { color: "#b80f0a", finish: "gloss" },
    fur: { color: "#f3ead6", finish: "matte" },
    gold: { color: "#e2950a", finish: "armor" },
    mai: { color: "#f7c800", finish: "armor" },
    dao: { color: "#ee6d93", finish: "armor" },
    bronze: { color: "#c98a2b", finish: "metal" },
    bark: { color: "#4a2c1f", finish: "matte" },
    ink: { color: "#1a0f12", finish: "matte" },
    bamboo: { color: "#8fa63a", finish: "armor" },
    node: { color: "#5f7a24", finish: "armor" },
    leaf: { color: "#2c8230", finish: "armor" },
    lantern: { color: "#e0200f", finish: "gloss" },
    eye: { color: "#fff0a8", finish: "glow" },
  },
  theme: { main: "son", second: "fur", accent: "gold" },
  omitFrame: ["neck", "shoulderball", "hipball", "wingmount"],
  slots: {
    "hand.R": "cay-neu",
    "arm.L": "banh-chung",
    "ship-gun": "banh-tet",
    "ship-side-gun": "bang-phao",
    "ship-wing": "quat-li-xi",
    "ship-engine": "phao-hoa",
    "tank-gun": "ong-loi",
    "tank-wheel": "trong-hoi",
    "tank-top-gun": "cay-quat",
    "tank-plate": "mam-ngu-qua",
  },
  modes: {
    // The flower boat that comes up the river before Tết. Its bow has eyes, its load is blossom, cake and lucky money.
    ship: {
      nose: "head",
      bones: {
        // He flies high enough to roll without the branches touching the ground.
        hips: { pos: [0, 13, -4] },
        // The head slides out in front, stays upright and looks ahead, like the eyes on a river boat.
        head: { pos: [0, 13, 1], rot: [-90, 0, 0] },
        // The cloth slides aft and is the deck.
        back: { pos: [0, -17, 0], when: 0.09 },
        // The branches stay upright while he tips over, and lean out: two masts in blossom.
        "wing.L": { pos: [1, 0, -5], rot: aim([0.32, 0.5, -0.8], [-0.19, 0.86, 0.48]), when: 0 },
        "upperLeg.L": { pos: [-2, -13, 0], when: 0.09 },
        // The shoulder shells are the floats; they rise a little, so the guns fit under them.
        "shoulder.L": { pos: [0, 0, -5], when: 0 },
        "upperArm.L": { pos: [0, 0, -4], when: 0 },
        "skirtS.L": { when: 0.06 },
        skirtB: { pos: [0, -12, 0], when: 0.21 },
        // The paws turn over and close the stern, toes last.
        "foot.L": { pos: [0, 5.6, -3.6], rot: [90, 0, 180], when: 0.24, via: { rot: aim([0.71, 0.5, -0.5], [0.71, -0.5, 0.5]) } },
      },
    },
    tank: {
      bones: {
        hips: { pos: [0, -20, 2] },
        chest: { pos: [0, 0, -2] },
        head: { pos: [0, 8, 22], via: { pos: [0, 0, 16] } },
        back: { pos: [0, 27, 48], via: { pos: [0, 9, -18] } },
        "wing.L": { pos: [0, -11, 0] },
        "shoulder.L": { pos: [3, 2, 7], rot: [90, 0, 0], when: 0.03 },
        "upperArm.L": { pos: [3, 20, 5], when: 0.03 },
        "hand.L": { pos: [0, 10.5, 0] },
        "upperLeg.L": { pos: [6, 22, -5] },
        skirtB: { pos: [0, 50, 12], rot: [90, 0, 0] },
      },
    },
  },
  mounts: {
    back: false,
    "arm.L": { pos: [0, -5, 3], rot: [6, -38, 0] },
    "ship-gun": { pos: [0, 0, 20] },
    "ship-side-gun": { pos: [29, 0, 8] },
    "ship-wing": { pos: [0, 0, -16], rot: aim([1, 0.2, 0], [0, -0.35, 1]) },
    "tank-gun": { pos: [0, 15, 33] },
    "tank-wheel": { pos: [0, 0, -18] },
    "tank-top-gun": { pos: [0, 0, -7] },
  },
  loose: { wing: 0.3 },
  effects: [
    // Peach on his right, mai on his left: a petal falls now and then.
    { play: "canh-mai", on: "always", bone: "wing.L", at: [33, 22, -11] },
    { play: "canh-dao", on: "always", bone: "wing.R", at: [-32, 24, -16] },
    // The robot.
    { play: "phao-chan", on: ["boost", "dodge-left", "dodge-right"], bone: "foot.L", at: [0, -4, -10], toward: [0, 0.25, -1], mirror: true },
    { play: "coc-mai", on: ["jump@leap"], at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "xac-phao", on: "land", at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "nhip-trong", on: ["guard", "victory"], bone: "chest", at: [0, 3.4, 17] },
    { play: "dem-giao-thua", on: ["victory"], at: [0, 40, -40], toward: [0, 1, -0.1] },
    { play: "dut-phao", on: "break" },
    // The boat.
    { play: "song-hoa", on: ["to-ship"], at: [0, 2, 0], toward: [0, 1, 0] },
    { play: "ben-nuoc", on: ["to-ship@land"], at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "song-hoa", on: ["from-ship"], at: [0, 135, 0], toward: [0, -1, 0] },
    { play: "vong-phao", on: ["ship-roll"], bone: "wing.L", at: [36, 36, -9], mirror: true },
    // The drum on wheels.
    { play: "trong-dong", on: ["to-tank", "from-tank"], at: [0, 1, 0], toward: [0, 1, 0] },
    { play: "tung", on: ["to-tank@land", "tank-ram@hit"], at: [0, 1, 0], toward: [0, 1, 0] },
  ],
  parts: [
    // head
    { name: "skull", bone: "head", shape: "free", color: "son", mesh: free(skull) },
    {
      name: "socket",
      bone: "head",
      shape: "cyl",
      color: "ink",
      r: 6.2,
      h: 5,
      axis: "z",
      sides: 18,
      pos: [EYE[0], EYE[1], EYE[2] - 3.4],
      mirror: true,
      note: "the dark ring round the eye; the rest of it is meant to be hidden",
    },
    {
      name: "eyerim",
      bone: "head",
      shape: "ring",
      color: "gold",
      r: 6.5,
      thick: 1.8,
      axis: "z",
      pos: [EYE[0], EYE[1], EYE[2] - 0.6],
      rot: [-6, 24, 0],
      mirror: true,
    },
    { name: "eye", bone: "head", shape: "ball", color: "eye", size: [9.6, 9.6, 7], pos: [EYE[0], EYE[1], EYE[2] - 1], mirror: true },
    { name: "pupil", bone: "head", shape: "ball", color: "ink", size: [5.4, 6.4, 3], pos: [EYE[0] - 0.7, EYE[1] - 0.3, EYE[2] + 1.6], mirror: true },
    {
      name: "glint",
      bone: "head",
      shape: "cyl",
      color: "eye",
      r: 1,
      h: 2,
      axis: "z",
      sides: 10,
      pos: [EYE[0] - 0.1, EYE[1] + 1.3, EYE[2] + 2.4],
      mirror: true,
    },
    {
      name: "brow",
      bone: "head",
      shape: "free",
      color: "gold",
      mirror: true,
      mesh: free(
        skin([
          [
            [0, 23.6, 16.6],
            [0, 27, 16],
            [0, 27, 9],
            [0, 23.6, 9],
          ],
          [
            [7, 25.2, 18],
            [7, 29.4, 16.4],
            [7, 29.4, 8],
            [7, 25.2, 8],
          ],
          [
            [14, 26.6, 15],
            [14, 30.8, 13],
            [14, 30.8, 4],
            [14, 26.6, 4],
          ],
          [
            [20.5, 30.4, 7],
            [20.5, 32.4, 6.4],
            [20.5, 32.4, 3],
            [20.5, 30.4, 3],
          ],
        ]),
      ),
    },
    {
      name: "browfur",
      bone: "head",
      shape: "free",
      color: "fur",
      mirror: true,
      mesh: free(
        group(
          ...each(
            [
              [[5.6, 27.6, 13.6], [0.05, 1, 0.1], 7],
              [[9.4, 28.4, 13], [0.4, 1, 0], 9],
              [[13.4, 29, 10.8], [0.85, 1, -0.1], 11],
            ] as [Vec3, Vec3, number][],
            ([at, dir, long]) => tuft(at, dir, [0.2, 0, 1], long, 6, 4),
          ),
        ),
      ),
    },
    { name: "bridge", bone: "head", shape: "box", color: "son", size: [4, 9, 7], chamfer: 1.2, pos: [0, 20.4, 13.2] },
    // the mouth: lip, teeth, dark, tongue, jaw, one smile
    {
      name: "muzzle",
      bone: "head",
      shape: "free",
      color: "son",
      mesh: free(
        smile(
          shell([
            [5.4, 31, 25, 7],
            [9, 32, 28, 7.4],
            [12.6, 27, 26, 7.4],
            [16, 17, 21, 7.4],
          ]),
        ),
      ),
    },
    {
      name: "lip",
      bone: "head",
      shape: "free",
      color: "gold",
      mesh: free(
        smile(
          shell([
            [4, 31.4, 26, 7],
            [4.8, 33, 27.6, 7],
            [6.2, 33, 28, 7],
            [7, 31.4, 26.6, 7],
          ]),
        ),
      ),
    },
    {
      name: "mouth",
      bone: "head",
      shape: "free",
      color: "ink",
      mesh: free(
        smile(
          shell([
            [-4, 24, 19, 4],
            [5, 27, 21, 5],
          ]),
        ),
      ),
    },
    {
      name: "tongue",
      note: "only its tip shows, in the open mouth",
      bone: "head",
      shape: "ball",
      color: "dao",
      size: [13, 4.6, 17],
      pos: [0, -2.4, 9.6],
    },
    {
      name: "teeth",
      bone: "head",
      shape: "free",
      color: "fur",
      mesh: free(
        smile(
          group(
            ...each([-11, -7.4, -3.7, 0, 3.7, 7.4, 11], (x) => {
              const long = Math.abs(x) > 10 ? 5 : 3.4;
              return put(
                long > 4 ? tuft([0, 2.5, 0], [0, -1, 0], [0, 0, 1], 6, 4.2, 3) : new BoxGeometry(3.5, long, 2.4),
                [x, 5.2 - long / 2, 18.4 - (Math.abs(x) / 10.4) ** 3 * 3.6],
                [0, x * 2.2, 0],
              );
            }),
          ),
        ),
      ),
    },
    {
      name: "jaw",
      bone: "head",
      shape: "free",
      color: "son",
      mesh: free(
        smile(
          shell([
            [-7.6, 16, 14, 5.4],
            [-5.8, 23, 20, 5.8],
            [-3.6, 26, 22.4, 6],
          ]),
        ),
      ),
    },
    {
      name: "jawlip",
      bone: "head",
      shape: "free",
      color: "gold",
      mesh: free(
        smile(
          shell([
            [-4.6, 25.8, 22.4, 6],
            [-4, 27.4, 24, 6],
            [-2.8, 27.4, 24, 6],
            [-2.2, 25.8, 22.4, 6],
          ]),
        ),
      ),
    },
    { name: "nose", bone: "head", shape: "ball", color: "gold", size: [11, 7.4, 9], pos: [0, 15.2, 18.2] },
    { name: "nostril", bone: "head", shape: "cyl", color: "ink", r: 1.25, h: 2.4, axis: "z", sides: 10, pos: [2.6, 14, 21.6], mirror: true },
    { name: "mane", bone: "head", shape: "free", color: "fur", mirror: true, mesh: free(mane(7, -48, 34, 16, 12.5, -2, 9)) },
    {
      name: "crest",
      bone: "head",
      shape: "free",
      color: "fur",
      note: "a ridge of fur from the horn down to the neck",
      mesh: free(
        group(
          ...range(5, (i) => {
            const a = ((8 + i * 17) * Math.PI) / 180;
            return tuft(
              [0, 18 + 17.6 * Math.cos(a), -4 - 14.6 * Math.sin(a)],
              [0, Math.cos(a), -Math.sin(a) - 0.75],
              [0, Math.sin(a), Math.cos(a)],
              10.5,
              7,
              6,
            );
          }),
        ),
      ),
    },
    {
      name: "ear",
      bone: "head",
      shape: "free",
      color: "son",
      mirror: true,
      mesh: free(tuft([14.5, 27, -1], [1, 0.62, -0.1], [-0.3, 0.2, 1], 18, 12, 4)),
    },
    {
      name: "earinside",
      bone: "head",
      shape: "free",
      color: "dao",
      mirror: true,
      mesh: free(tuft([16.5, 28.2, 0.6], [1, 0.62, -0.1], [-0.3, 0.2, 1], 12, 7, 2.6)),
    },
    {
      name: "horn",
      bone: "head",
      shape: "tube",
      color: "gold",
      path: [
        [0, 33, 5],
        [0, 42, 7.4],
        [0, 50, 5],
        [0, 56, -2],
      ],
      r: [5, 4, 2.6, 0.6],
    },
    { name: "hornring", bone: "head", shape: "ring", color: "fur", r: 4.8, thick: 2.6, axis: "y", pos: [0, 37, 5.8], rot: [14, 0, 0] },
    { name: "crownblossom", bone: "head", shape: "free", color: "mai", pos: [0, 31, 14.4], rot: [-14, 0, 0], mesh: free(petals(6.4, 0.2)) },
    { name: "crownheart", bone: "head", shape: "free", color: "son", pos: [0, 31, 14], rot: [-14, 0, 0], mesh: free(heart(5.8)) },
    { name: "crownstud", bone: "head", shape: "cyl", color: "gold", r: 3.4, h: 5, axis: "z", sides: 10, pos: [0, 31, 11.6], rot: [-14, 0, 0] },
    // the cloth starts at the back of the head
    {
      name: "crownedge",
      bone: "head",
      shape: "free",
      color: "gold",
      pos: [0, 0, -2],
      mesh: free(
        cloth(170, 0.84, 1, (v) => [18.4 + 4 * v, 30 - 14 * v], 5, 3, 0.86),
        { thick: 2 },
      ),
    },
    {
      name: "crowncloth",
      bone: "head",
      shape: "free",
      color: "son",
      pos: [0, 0, -2],
      mesh: free(
        cloth(170, 0, 0.84, (v) => [18.4 + 4 * v, 30 - 14 * v], 5, 3, 0.86),
        { thick: 1.6 },
      ),
    },
    // The ring on which the turret turns. As a robot it is in his chest.
    { name: "neck", bone: "head", shape: "cyl", color: "son", r: 11, h: 18, sides: 24, pos: [0, -4, 0] },
    {
      name: "neckedge",
      bone: "head",
      shape: "free",
      color: "fur",
      pos: [0, 0, -2],
      mesh: free(
        cloth(146, 0.8, 1, (v) => [18 + 4 * v, 16 - 14 * v], 5, 3, 0.86),
        { thick: 2 },
      ),
    },
    {
      name: "neckcloth",
      bone: "head",
      shape: "free",
      color: "son",
      pos: [0, 0, -2],
      mesh: free(
        cloth(146, 0, 0.8, (v) => [18 + 4 * v, 16 - 14 * v], 5, 3, 0.86),
        { thick: 1.6 },
      ),
    },
    // chest: a drum
    {
      name: "vest",
      bone: "chest",
      shape: "free",
      color: "son",
      mesh: free(
        shell(
          [
            [-3, 18, 14],
            [4, 25, 19],
            [12, 29, 20],
            [17, 24, 17],
          ],
          3,
        ),
      ),
    },
    {
      name: "drum",
      bone: "chest",
      shape: "lathe",
      color: "son",
      axis: "z",
      sides: 24,
      profile: [
        [0, 4],
        [9.4, 4],
        [10, 9],
        [9, 14],
        [0, 14],
      ],
      pos: [0, 3.4, 0],
    },
    { name: "drumrim", bone: "chest", shape: "ring", color: "gold", r: 8.8, thick: 2, axis: "z", pos: [0, 3.4, 13.8] },
    { name: "drumskin", bone: "chest", shape: "cyl", color: "fur", r: 8.4, h: 2, axis: "z", sides: 24, pos: [0, 3.4, 14] },
    {
      name: "drumstar",
      bone: "chest",
      shape: "plate",
      color: "bronze",
      outline: polygon(14, 6.6, 0.42),
      depth: 1.4,
      bevel: 0.2,
      pos: [0, 3.4, 15.2],
      note: "the sun with 14 rays from the bronze drums of Dong Son",
    },
    { name: "drumsun", bone: "chest", shape: "ball", color: "son", size: [4, 4, 2.4], pos: [0, 3.4, 15.8] },
    // shoulders and arms
    { name: "pauldron", bone: "shoulder.L", shape: "free", color: "son", pos: [9.2, 0, -1.5], mesh: free(dome) },
    {
      name: "pauldronedge",
      bone: "shoulder.L",
      shape: "free",
      color: "gold",
      pos: [9.2, 0, -1.5],
      mesh: free(
        shell(
          [
            [-6, 18, 20],
            [-5, 20.4, 22.4],
            [-2.6, 21, 23],
            [-1.6, 19.4, 21.4],
          ],
          2.3,
        ),
      ),
    },
    { name: "pauldronfur", bone: "shoulder.L", shape: "free", color: "fur", pos: [9.2, 0, -1.5], mesh: free(hem(-4, 17, 19, 7.4, 11, 0.5)) },
    { name: "shoulderblossom", bone: "shoulder.L", shape: "free", color: "gold", pos: [9.2, 0, -1.5], mesh: free(inlay(dome, lobes, 0.9)) },
    { name: "shoulderheart", bone: "shoulder.L", shape: "ball", color: "son", size: [6, 4, 6], pos: [9.2, 10.6, -1.5] },
    {
      name: "gauntlet",
      bone: "foreArm.L",
      shape: "loft",
      color: "son",
      corner: 0.35,
      rings: [
        { y: -11, w: 12, d: 12.6 },
        { y: -4, w: 10.6, d: 11 },
        { y: 0.5, w: 8.4, d: 9 },
      ],
    },
    { name: "cuff", bone: "foreArm.L", shape: "box", color: "gold", size: [13, 2.6, 13.6], chamfer: 1, pos: [0, -10.6, 0] },
    // hips
    { name: "sash", bone: "hips", shape: "box", color: "gold", size: [19, 5, 14.6], chamfer: 1.8, pos: [0, 2.6, 0] },
    { name: "crotch", bone: "hips", shape: "box", color: "son", size: [8, 9, 12], taper: [1.3, 1], pos: [0, -3.5, 0] },
    { name: "envelopetab", bone: "hips", shape: "box", color: "gold", size: [4, 3, 9], pos: [0, -3, 3.4] },
    {
      name: "envelope",
      bone: "hips",
      shape: "box",
      color: "son",
      size: [6.6, 10, 2],
      chamfer: 0.5,
      pos: [0, -5.2, 7.4],
      note: "li xi: lucky money for the children",
    },
    {
      name: "envelopeflap",
      bone: "hips",
      shape: "plate",
      color: "gold",
      outline: [
        [-3.3, 1.6],
        [3.3, 1.6],
        [3.3, 0.4],
        [0, -2.6],
        [-3.3, 0.4],
      ],
      depth: 1.2,
      bevel: 0.2,
      pos: [0, -2, 8.5],
    },
    { name: "envelopeseal", bone: "hips", shape: "free", color: "gold", pos: [0, -7.2, 8.9], mesh: free(petals(2.4, 0.1)) },
    {
      name: "skirtscallop",
      bone: "skirtF.L",
      shape: "plate",
      color: "gold",
      outline: [
        [-5, 3],
        [6, 3],
        [7, -5],
        [4.6, -10],
        [0.6, -12.6],
        [-3.4, -10],
        [-5.6, -5],
      ],
      depth: 2.6,
      pos: [0.4, 0, 1.4],
      rot: [-14, 8, 4],
      inset: { color: "son", margin: 1.6, lift: 0.5 },
    },
    {
      name: "hipscallop",
      bone: "skirtS.L",
      shape: "plate",
      color: "gold",
      outline: [
        [-5.6, 3],
        [5.6, 3],
        [7, -5],
        [4.4, -10.4],
        [0, -13.4],
        [-4.4, -10.4],
        [-7, -5],
      ],
      depth: 2.6,
      pos: [2.4, 0.4, 1],
      rot: [0, 90, 11],
      inset: { color: "son", margin: 1.6, lift: 0.5 },
    },
    // the cloth of the lion hangs from the shoulders, then from the hips
    {
      name: "collarcloth",
      bone: "back",
      shape: "free",
      color: "son",
      pos: [0, 3, 4.4],
      mesh: free(
        cloth(106, -0.22, 0.84, (v) => [17 + 5 * v, 2 - 13 * v], 4, 3, 0.62),
        { thick: 1.6 },
      ),
    },
    {
      name: "collaredge",
      bone: "back",
      shape: "free",
      color: "gold",
      pos: [0, 3, 4.4],
      mesh: free(
        cloth(120, 0.84, 1, (v) => [17 + 5 * v, 2 - 13 * v], 4, 3, 0.62),
        { thick: 2 },
      ),
    },
    {
      name: "backcloth",
      bone: "back",
      shape: "free",
      color: "son",
      pos: [0, -7, 3],
      mesh: free(
        cloth(120, 0, 0.8, (v) => [16 + 6 * v, 2 - 13 * v], 4, 3, 0.6),
        { thick: 1.6 },
      ),
    },
    {
      name: "backedge",
      bone: "back",
      shape: "free",
      color: "fur",
      pos: [0, -7, 3],
      mesh: free(
        cloth(120, 0.8, 1, (v) => [16 + 6 * v, 2 - 13 * v], 4, 3, 0.6),
        { thick: 2 },
      ),
    },
    { name: "saddle", bone: "back", shape: "box", color: "son", size: [20, 14, 8], chamfer: 2, pos: [0, -3.6, -0.8] },
    {
      name: "tailcloth",
      bone: "skirtB",
      shape: "free",
      color: "son",
      pos: [0, 0, 6],
      mesh: free(
        cloth(100, 0, 0.84, (v) => [14 + 5 * v, 2 - 13 * v], 3, 3, 0.66),
        { thick: 1.6 },
      ),
    },
    {
      name: "tailedge",
      bone: "skirtB",
      shape: "free",
      color: "gold",
      pos: [0, 0, 6],
      mesh: free(
        cloth(100, 0.84, 1, (v) => [14 + 5 * v, 2 - 13 * v], 3, 3, 0.66),
        { thick: 2 },
      ),
    },
    {
      name: "tail",
      bone: "skirtB",
      shape: "free",
      color: "fur",
      pos: [0, -2.4, -5.4],
      mesh: free(
        group(
          tuft([0, 0, 0], [0, 0.5, -1], [0, 1, 0.5], 12, 8, 6),
          tuft([0, -1, 0], [0.45, 0, -1], [0, 1, 0], 10, 6, 4),
          tuft([0, -1, 0], [-0.45, 0, -1], [0, 1, 0], 10, 6, 4),
        ),
      ),
    },
    // the branches: mai from the South on his left, peach from the North on his right. They grow sideways first, so the head can turn
    {
      name: "branchpot",
      bone: "wing.L",
      shape: "lathe",
      color: "gold",
      axis: "z",
      sides: 12,
      profile: [
        [0, -5],
        [3.4, -4.4],
        [4.9, -2],
        [4.9, 1],
        [0, 2],
      ],
      pos: [1.6, -4, -1.4],
    },
    { name: "maibranch", bone: "wing.L", side: "only", shape: "tube", color: "bark", path: MAI.path, r: [2.6, 2.3, 2, 1.6, 0.8] },
    { name: "maitwig", bone: "wing.L", side: "only", shape: "tube", color: "bark", path: MAI.twig, r: [1.7, 1.3, 0.7] },
    { name: "maiflower", bone: "wing.L", side: "only", shape: "free", color: "mai", mesh: free(bloom(MAI.flowers, petals)) },
    { name: "maiheart", bone: "wing.L", side: "only", shape: "free", color: "son", mesh: free(bloom(MAI.flowers, heart)) },
    { name: "daobranch", bone: "wing.R", shape: "tube", color: "bark", path: DAO.path, r: [2.6, 2.3, 2, 1.6, 0.8] },
    { name: "daotwig", bone: "wing.R", shape: "tube", color: "bark", path: DAO.twig, r: [1.7, 1.3, 0.7] },
    { name: "daoflower", bone: "wing.R", shape: "free", color: "dao", mesh: free(bloom(DAO.flowers, petals)) },
    { name: "daoheart", bone: "wing.R", shape: "free", color: "fur", mesh: free(bloom(DAO.flowers, heart)) },
    // legs: the trousers and the paws of a lion dancer
    {
      name: "trousers",
      bone: "upperLeg.L",
      shape: "loft",
      color: "gold",
      corner: 0.45,
      rings: [
        { y: -12, w: 11, d: 12 },
        { y: -7, w: 13.6, d: 14.4 },
        { y: -1, w: 10, d: 11 },
      ],
    },
    {
      name: "greave",
      bone: "lowerLeg.L",
      shape: "free",
      color: "son",
      mesh: free(
        shell(
          [
            [-12.6, 15, 15.6],
            [-6, 14.4, 15],
            [0, 12, 12.6],
            [2.4, 9.6, 10],
          ],
          3,
        ),
      ),
    },
    { name: "greavefur", bone: "lowerLeg.L", shape: "free", color: "fur", mesh: free(hem(-8, 13, 13.6, 7, 11, 0.42)) },
    {
      name: "knee",
      bone: "lowerLeg.L",
      shape: "plate",
      color: "gold",
      outline: [
        [-4.6, 5],
        [4.6, 5],
        [5.8, 0],
        [3.6, -4.4],
        [0, -6.4],
        [-3.6, -4.4],
        [-5.8, 0],
      ],
      depth: 5,
      bevel: 0.8,

      pos: [0, 0.6, 5.8],
    },
    {
      name: "paw",
      bone: "foot.L",
      shape: "free",
      color: "son",
      pos: [0.5, 0, 0],
      mesh: free(
        shell(
          [
            [-7.6, 15.4, 24, 2],
            [-5, 16.6, 25.4, 2],
            [-1, 13, 19, 0],
            [1.6, 9, 12, -1],
          ],
          2.8,
        ),
      ),
    },
    { name: "toe", bone: "foot.L", shape: "ball", color: "gold", size: [6, 7, 9], pos: [0.5, -4.2, 14.4] },
    { name: "toeside", bone: "foot.L", shape: "ball", color: "gold", size: [5.6, 6.4, 8.4], pos: [5.7, -4.6, 12.4] },
    { name: "toeinner", bone: "foot.L", shape: "ball", color: "gold", size: [5.6, 6.4, 8.4], pos: [-4.7, -4.6, 12.4] },
    {
      name: "sole",
      bone: "foot.L",
      shape: "free",
      color: "fur",
      pos: [0.5, 0, 0],
      mesh: free(skin([oval(-8, 16, 25, 2, 2.8), oval(-6, 17.4, 26.4, 2, 2.8)])),
    },
  ],
});
