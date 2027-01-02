// The starship: a body that hangs in the air. An eye with a lid in the middle, two arms with a blade each, and a tail with a hook.
// It has no feet on the floor, as the bird.
//
// A pose says what the ship DOES:
//   body  {x,y,z, lean,turn,tilt}   offset from where it hangs, and degrees (lean + = nose down, turn + = to its left, tilt + = left side up)
//   eye   {lean,turn}               where it looks. lid: degrees open, from a slit
//   armL, armR {open, lift, curl}   degrees: the whole arm back and out, its end up, and the blade in
//   tail  {lift, swing, curl}       degrees: up, to its left, and how much more the hook turns than the root
import { Quaternion, Vector3 } from "three";
import { type Body, type BodyMove, type DeepPartial, keysOf } from "../src/body.ts";
import { type Trunk, X, Y, Z, still, trunk, turnQ, wave } from "../src/limb.ts";
import { type Turned, jointsOf } from "../src/rig.ts";

interface Arm {
  open: number;
  lift: number;
  curl: number;
}
export interface StarshipPose {
  body: Trunk & { x: number; y: number; z: number };
  eye: { lean: number; turn: number };
  lid: number;
  armL: Arm;
  armR: Arm;
  tail: { lift: number; swing: number; curl: number };
}
export const STARSHIP_JOINTS = jointsOf([
  ["root", null, [0, 0, 0]],
  ["hull", "root", [0, 46, 0]],
  ["eye", "hull", [0, 52, 8]],
  ["lid", "hull", [0, 52, 8]],
  ["arm.L", "hull", [15, 47, -4]],
  ["blade.L", "arm.L", [41, 50, -10]],
  ["tail1", "hull", [0, 48, -20]],
  ["tail2", "tail1", [0, 52, -37]],
]);
export type StarshipBone = (typeof STARSHIP_JOINTS)[number]["name"];

const arm: Arm = { open: 0, lift: 0, curl: 0 };
const READY: StarshipPose = {
  body: { x: 0, y: 0, z: 0, ...still },
  eye: { lean: 0, turn: 0 },
  lid: 0,
  armL: arm,
  armR: arm,
  tail: { lift: 0, swing: 0, curl: 0 },
};
function solve(pose: StarshipPose): Turned<StarshipBone> {
  const q = Object.fromEntries(STARSHIP_JOINTS.map((j) => [j.name, new Quaternion()])) as Record<StarshipBone, Quaternion>,
    rest = STARSHIP_JOINTS.find((j) => j.name === "hull")!.world;
  q.hull = trunk(pose.body);
  q.eye = turnQ(Y, pose.eye.turn).multiply(turnQ(X, pose.eye.lean));
  q.lid = turnQ(X, -pose.lid);
  const { lift, swing, curl } = pose.tail;
  q.tail1 = turnQ(Y, -swing * 0.5).multiply(turnQ(X, lift));
  q.tail2 = turnQ(Y, -swing * 0.5).multiply(turnQ(X, curl));
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const a = pose[`arm${S}`];
    q[`arm.${S}`] = turnQ(Y, s * a.open).multiply(turnQ(Z, s * a.lift));
    q[`blade.${S}`] = turnQ(Y, -s * a.curl);
  }
  return { q, at: { hull: new Vector3(rest[0] + pose.body.x, rest[1] + pose.body.y, rest[2] + pose.body.z) } };
}

const keyed = keysOf(READY),
  now = (d: DeepPartial<StarshipPose>) => keyed([[0, d], [1, d]])(0), // prettier-ignore
  arms = (a: Partial<Arm>) => ({ armL: a, armR: a });
const MOVES: Record<string, BodyMove<StarshipPose>> = {
  hover: {
    group: "Move",
    what: "Hangs in the air. Its blades breathe, and its eye looks for somebody.",
    time: 3,
    loop: true,
    pose: (t) => {
      const p = t / 3,
        breath = wave(p * 2);
      return now({
        body: { y: wave(p) * 1.6, lean: wave(p + 0.2) * 1.5, tilt: wave(p * 2 + 0.3) * 1.5 },
        eye: { turn: wave(p) * 16, lean: wave(p * 2) * 5 },
        lid: 20 + wave(p * 2 + 0.2) * 6,
        armL: { open: breath * 3, lift: wave(p * 2 + 0.15) * 4, curl: breath * -5 },
        armR: { open: breath * 3, lift: wave(p * 2 + 0.15) * 4, curl: breath * -5 },
        tail: { lift: wave(p * 2 + 0.3) * 5, swing: wave(p + 0.25) * 16, curl: wave(p * 2 + 0.45) * 7 },
      });
    },
  },
  fly: {
    group: "Move",
    what: "Flies ahead, nose down, with its blades laid back.",
    time: 1.2,
    loop: true,
    pose: (t) => {
      const p = t / 1.2;
      return now({
        body: { y: wave(p * 2) * 0.8, lean: 13, tilt: wave(p) * 2 },
        lid: 14,
        ...arms({ open: 26 + wave(p * 2) * 1.5, lift: -3 + wave(p * 2 + 0.2) * 2, curl: 12 }),
        tail: { lift: 8, swing: wave(p) * 10, curl: -6 + wave(p * 2) * 4 },
      });
    },
  },
  pinch: {
    group: "Attack",
    what: "Draws its blades wide apart, darts ahead and shuts them on the enemy.",
    time: 1.2,
    hit: 0.5,
    strikes: ["arm.L", "arm.R"],
    danger: [0.44, 0.56],
    free: 0.9,
    pose: keyed([
      [0, {}],
      [0.32, { body: { z: -9, y: 4, lean: -9 }, lid: 34, ...arms({ open: 34, lift: 9, curl: -24 }), tail: { lift: 20, curl: 18 } }, "lift"],
      [0.5, { body: { z: 15, y: -3, lean: 9 }, lid: 4, ...arms({ open: -8, lift: -3, curl: 12 }), tail: { lift: -8, curl: -6 } }, "in"],
      [0.64, { body: { z: 12, y: -2, lean: 5 }, lid: 10, ...arms({ open: -5, lift: 0, curl: 8 }), tail: { lift: 6, curl: 8 } }, "out"],
      [1.2, {}],
    ]),
  },
  gaze: {
    group: "Attack",
    what: "Spreads its blades, opens its eye wide and gathers light in it. Then it shoots, and the shot throws it back.",
    time: 1.5,
    hit: 1,
    free: 1.3,
    pose: keyed([
      [0, { lid: 14 }],
      [0.3, { body: { y: 2, lean: -5 }, lid: 50, ...arms({ open: 16, lift: 12, curl: -16 }), tail: { lift: 22, curl: 16 } }, "out"],
      [0.9, { body: { y: 4, z: -4, lean: -8 }, lid: 66, ...arms({ open: 21, lift: 18, curl: -22 }), tail: { lift: 32, curl: 26 } }],
      [1, { body: { y: 1, z: -9, lean: 5 }, lid: 72, ...arms({ open: 4, lift: 2, curl: -4 }), tail: { lift: -4, curl: -8 } }, "in"],
      [1.14, { body: { y: 0, z: -7, lean: 3 }, lid: 30, ...arms({ open: 2, lift: 0, curl: 0 }), tail: { lift: 7, curl: 6 } }, "out"],
      [1.5, { lid: 14 }],
    ]),
  },
  shake: {
    group: "React",
    what: "Takes a hard hit: it is thrown over to one side and catches itself.",
    time: 0.7,
    pose: keyed([
      [0, { lid: 14 }],
      [0.1, { body: { x: -4, y: -7, z: -8, lean: -14, tilt: 17, turn: 9 }, lid: 0, armL: { open: 24, lift: 22, curl: -18 }, armR: { open: 10, lift: -12, curl: -10 }, tail: { lift: 30, swing: 24, curl: 20 } }, "out"], // prettier-ignore
      [0.36, { body: { x: 2, y: 2, z: -2, lean: 5, tilt: -8, turn: -4 }, lid: 24, armL: { open: -3, lift: -4, curl: 5 }, armR: { open: 8, lift: 8, curl: -6 }, tail: { lift: -6, swing: -14, curl: -6 } }], // prettier-ignore
      [0.7, { lid: 14 }],
    ]),
  },
  fall: {
    group: "React",
    what: "Its eye goes out. It rolls over and goes down, nose first.",
    time: 1,
    pose: keyed([
      [0, { lid: 60 }],
      [
        0.16,
        {
          body: { y: 5, z: -6, lean: -18, tilt: -14 },
          lid: 78,
          ...arms({ open: 26, lift: 24, curl: -24 }),
          tail: { lift: 34, swing: -14, curl: 24 },
        },
        "out",
      ],
      [0.62, { body: { y: -14, z: 4, lean: 24, tilt: 26, turn: 12 }, lid: 8, armL: { open: 10, lift: 20, curl: -6 }, armR: { open: 20, lift: 8, curl: -14 }, tail: { lift: 26, swing: 20, curl: -12 } }, "in"], // prettier-ignore
      [1, { body: { y: -22, z: 8, lean: 12, tilt: 15, turn: 16 }, lid: 3, armL: { open: 12, lift: 2, curl: 8 }, armR: { open: 14, lift: 12, curl: -4 }, tail: { lift: 6, swing: 14, curl: -14 } }, "out"], // prettier-ignore
    ]),
  },
};

export const STARSHIP: Body<StarshipPose, StarshipBone> = {
  name: "starship",
  joints: STARSHIP_JOINTS,
  frame: [
    { name: "keel", bone: "hull", shape: "box", size: [20, 8, 30], pos: [0, -1, -2], chamfer: 3, color: "frame" },
    { name: "ball", bone: "eye", shape: "box", size: [9, 8, 9], color: "frame" },
    { name: "armball", bone: "arm.L", shape: "box", size: [6, 6, 6], color: "frame" },
    { name: "bladeball", bone: "blade.L", shape: "box", size: [5, 5, 5], color: "frame" },
    { name: "tailball", bone: "tail1", shape: "box", size: [6, 6, 6], color: "frame" },
    { name: "hookball", bone: "tail2", shape: "box", size: [4, 4, 4], color: "frame" },
  ],
  solve,
  moves: MOVES,
  rub: {
    group: (b) =>
      b.startsWith("blade") ? `blade${b.slice(-1)}` : b === "tail2" ? "hook" : b === "hull" || b === "eye" ? "hull" : b === "root" ? null : b,
    pairs: [
      ["bladeL", "hull"],
      ["bladeR", "hull"],
      ["hook", "hull"],
      ["bladeL", "lid"],
      ["bladeR", "lid"],
      ["hook", "arm.L"],
      ["hook", "arm.R"],
    ],
  },
  feet: [],
  regions: {
    hull: { bones: ["hull", "eye", "lid"], hp: 120, carries: ["tail"] },
    "arm.L": { bones: ["arm.L", "blade.L"], hp: 60 },
    tail: { bones: ["tail1", "tail2"], hp: 50 },
  },
  start: [
    { name: "hull", bone: "hull", shape: "box", size: [34, 14, 40], pos: [0, 0, -2], chamfer: 5, color: "main" },
    { name: "eye", bone: "eye", shape: "ball", size: [17, 15, 17], color: "eye" },
    { name: "lid", bone: "lid", shape: "box", size: [18, 3, 12], pos: [0, 8.4, -2], chamfer: 1, color: "second" },
    { name: "arm", bone: "arm.L", shape: "box", size: [26, 7, 9], pos: [13, 1.5, -3], rot: [0, 13, 6], chamfer: 2, color: "second" },
    { name: "blade", bone: "blade.L", shape: "box", size: [8, 4, 44], pos: [0, 0, 19], chamfer: 1, color: "accent" },
    { name: "root", bone: "tail1", shape: "box", size: [8, 7, 18], pos: [0, 2, -8], rot: [13, 0, 0], chamfer: 2, color: "second" },
    { name: "hook", bone: "tail2", shape: "box", size: [5, 5, 18], pos: [0, 2, -9], rot: [13, 0, 0], chamfer: 1, color: "accent" },
  ],
};
