// The bird: a body that flies. Two wings of three bones, a neck, a beak that opens, a tail, two small legs that hang.
// It has no feet on the floor: what "stands well" means for it is that nothing of it touches the floor.
//
// A pose says what the bird DOES:
//   body  {x,y,z, lean,turn,tilt}   offset from where it hangs in the air, and degrees (lean + = nose down, tilt + = left wing up... a bank)
//   neck, head {lean,turn,tilt}     beak: degrees open
//   tail  {lift, fan}               degrees up, and how far it turns to its left
//   wingL, wingR {up, bend, back, twist}   up: the wing from the shoulder; bend: each outer bone more than the one before (+ = tips up);
//                                          back: swept back; twist: front edge down
//   legs  {fwd, grab}               both legs swung ahead, and the feet closed
import { Quaternion, Vector3 } from "three";
import { type Body, type BodyMove, keysOf } from "../src/body.ts";
import { type Trunk, X, Y, Z, still, trunk, turnQ, wave } from "../src/limb.ts";
import { type Turned, jointsOf } from "../src/rig.ts";

interface Wing {
  up: number;
  bend: number;
  back: number;
  twist: number;
}
export interface BirdPose {
  body: Trunk & { x: number; y: number; z: number };
  neck: Trunk;
  head: Trunk;
  beak: number;
  tail: { lift: number; fan: number };
  wingL: Wing;
  wingR: Wing;
  legs: { fwd: number; grab: number };
}
export const BIRD_JOINTS = jointsOf([
  ["root", null, [0, 0, 0]],
  ["body", "root", [0, 46, 0]],
  ["neck", "body", [0, 50, 9]],
  ["head", "neck", [0, 54, 15]],
  ["beak", "head", [0, 52, 21]],
  ["tail", "body", [0, 47, -11]],
  ["wingA.L", "body", [7, 51, 2]],
  ["wingB.L", "wingA.L", [23, 51, 2]],
  ["wingC.L", "wingB.L", [38, 51, 2]],
  ["leg.L", "body", [4.5, 41, -3]],
  ["foot.L", "leg.L", [4.5, 34, -3]],
]);
export type BirdBone = (typeof BIRD_JOINTS)[number]["name"];

const wing: Wing = { up: 6, bend: -4, back: 4, twist: 0 };
const READY: BirdPose = {
  body: { x: 0, y: 0, z: 0, ...still, lean: -8 },
  neck: { ...still, lean: 4 },
  head: { ...still, lean: 6 },
  beak: 0,
  tail: { lift: -6, fan: 0 },
  wingL: wing,
  wingR: wing,
  legs: { fwd: -30, grab: 30 },
};
function solve(pose: BirdPose): Turned<BirdBone> {
  const q = Object.fromEntries(BIRD_JOINTS.map((j) => [j.name, new Quaternion()])) as Record<BirdBone, Quaternion>,
    rest = BIRD_JOINTS.find((j) => j.name === "body")!.world;
  q.body = trunk(pose.body);
  q.neck = trunk(pose.neck);
  q.head = trunk(pose.head);
  q.beak = turnQ(X, pose.beak);
  q.tail = turnQ(Y, pose.tail.fan).multiply(turnQ(X, pose.tail.lift));
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const w = pose[`wing${S}`];
    q[`wingA.${S}`] = turnQ(Y, s * w.back)
      .multiply(turnQ(Z, s * w.up))
      .multiply(turnQ(X, w.twist));
    q[`wingB.${S}`] = turnQ(Z, s * w.bend).multiply(turnQ(Y, s * w.back * 0.5));
    q[`wingC.${S}`] = turnQ(Z, s * w.bend * 1.3).multiply(turnQ(Y, s * w.back * 0.5));
    q[`leg.${S}`] = turnQ(X, -pose.legs.fwd);
    q[`foot.${S}`] = turnQ(X, pose.legs.grab);
  }
  return { q, at: { body: new Vector3(rest[0] + pose.body.x, rest[1] + pose.body.y, rest[2] + pose.body.z) } };
}

const keyed = keysOf(READY);
/** One beat of the wings: down fast, up slow; the outer bones come late, and the body goes the other way. `deep` is how far, in degrees. */
const beat = (p: number, deep: number, hold: Partial<BirdPose> = {}): BirdPose => {
  const up = wave(p) * deep,
    late = wave(p - 0.17) * deep,
    flap = (): Wing => ({ up: 8 + up, bend: late * 0.75 - 6, back: 5 - wave(p + 0.25) * 5, twist: -wave(p + 0.25) * 9 });
  return {
    ...READY,
    ...hold,
    body: { ...READY.body, ...hold.body, y: (hold.body?.y ?? 0) - wave(p - 0.05) * deep * 0.07 },
    tail: { lift: (hold.tail?.lift ?? READY.tail.lift) + wave(p - 0.2) * 5, fan: 0 },
    neck: { ...READY.neck, ...hold.neck, lean: (hold.neck?.lean ?? READY.neck.lean) + wave(p) * 2 },
    wingL: flap(),
    wingR: flap(),
  };
};
const MOVES: Record<string, BodyMove<BirdPose>> = {
  hover: {
    group: "Move",
    what: "Hangs upright in the air on slow, deep beats.",
    time: 0.9,
    loop: true,
    pose: (t) =>
      beat(t / 0.9, 30, {
        body: { ...READY.body, lean: -30 },
        neck: { ...still, lean: 16 },
        head: { ...still, lean: 16 },
        tail: { lift: -14, fan: 0 },
        legs: { fwd: -4, grab: 20 },
      }),
  },
  fly: {
    group: "Move",
    what: "Flies ahead: nose down, legs back, quick shallow beats.",
    time: 0.5,
    loop: true,
    speed: 140,
    pose: (t) =>
      beat(t / 0.5, 22, {
        body: { ...READY.body, lean: 10 },
        neck: { ...still, lean: -6 },
        head: { ...still, lean: -2 },
        legs: { fwd: -62, grab: 50 },
        tail: { lift: 4, fan: 0 },
      }),
  },
  snip: {
    group: "Attack",
    what: "Rears up with open blades, darts ahead and shuts them on the enemy.",
    time: 1.1,
    hit: 0.467,
    strikes: ["head"],
    danger: [0.433, 0.533],
    free: 0.85,
    pose: keyed([
      [0, {}],
      [
        0.27,
        {
          body: { z: -8, y: 5, lean: -26 },
          neck: { lean: -18 },
          head: { lean: -10 },
          beak: 38,
          wingL: { up: 46, bend: 14, back: 14 },
          wingR: { up: 46, bend: 14, back: 14 },
          tail: { lift: 22 },
          legs: { fwd: 30, grab: -10 },
        },
        "lift",
      ],
      [
        0.43,
        {
          body: { z: 14, y: -5, lean: 20 },
          neck: { lean: 4 },
          head: { lean: -16 },
          beak: 34,
          wingL: { up: -22, bend: -16, back: 26 },
          wingR: { up: -22, bend: -16, back: 26 },
          tail: { lift: -14 },
          legs: { fwd: -60 },
        },
        "in",
      ],
      [
        0.467,
        {
          body: { z: 17, y: -6, lean: 22 },
          neck: { lean: 6 },
          head: { lean: -18 },
          beak: 0,
          wingL: { up: -26, bend: -18, back: 28 },
          wingR: { up: -26, bend: -18, back: 28 },
          tail: { lift: -14 },
          legs: { fwd: -60 },
        },
        "linear",
      ],
      [
        0.6,
        {
          body: { z: 15, y: -4, lean: 14 },
          neck: { lean: 2 },
          head: { lean: -10 },
          beak: 0,
          wingL: { up: -8, bend: -8, back: 18 },
          wingR: { up: -8, bend: -8, back: 18 },
          legs: { fwd: -50 },
        },
        "out",
      ],
      [0.85, { body: { z: 4, y: 3, lean: -14 }, wingL: { up: 34, bend: 10 }, wingR: { up: 34, bend: 10 }, beak: 8 }],
      [1.1, {}],
    ]),
  },
};

export const BIRD: Body<BirdPose, BirdBone> = {
  name: "bird",
  joints: BIRD_JOINTS,
  frame: [
    { name: "keel", bone: "body", shape: "ball", size: [11, 10, 20], pos: [0, 1, 0], color: "frame" },
    { name: "gullet", bone: "neck", shape: "tube", path: [[0, -3, -5], [0, 0, 0], [0, 4, 6]], r: 2.6, color: "frame" }, // prettier-ignore
    { name: "skull", bone: "head", shape: "ball", size: [8, 8, 9], pos: [0, 0.5, 1], color: "frame" },
    { name: "hinge", bone: "beak", shape: "cyl", axis: "x", r: 1.6, h: 5, color: "frame" },
    { name: "rump", bone: "tail", shape: "tube", path: [[0, -1, 7], [0, 0, 0], [0, 0, -5]], r: 2.4, color: "frame" }, // prettier-ignore
    { name: "wingball", bone: "wingA.L", shape: "ball", size: [6, 6, 6], color: "frame" },
    { name: "armbone", bone: "wingA.L", shape: "cyl", axis: "x", r: 1.7, h: 16, pos: [8, 0, 0], color: "frame" },
    { name: "wrist", bone: "wingB.L", shape: "ball", size: [4.6, 4.6, 4.6], color: "frame" },
    { name: "handbone", bone: "wingB.L", shape: "cyl", axis: "x", r: 1.4, h: 15, pos: [7.5, 0, 0], color: "frame" },
    { name: "knuckle", bone: "wingC.L", shape: "ball", size: [3.8, 3.8, 3.8], color: "frame" },
    { name: "shank", bone: "leg.L", shape: "cyl", r: 1.5, h: 8, pos: [0, -3.5, 0], color: "frame" },
    { name: "ankle", bone: "foot.L", shape: "ball", size: [3.6, 3.6, 3.6], color: "frame" },
  ],
  solve,
  moves: MOVES,
  rub: {
    group: (b) =>
      /^(head|beak)/.test(b)
        ? "head"
        : b === "body"
          ? "body"
          : b === "tail"
            ? "tail"
            : /^wing[BC]/.test(b)
              ? `wing${b.slice(-1)}`
              : b.startsWith("foot")
                ? "feet"
                : null,
    pairs: [
      ["head", "wingL"],
      ["head", "wingR"],
      ["head", "body"],
      ["wingL", "wingR"],
      ["wingL", "body"],
      ["wingR", "body"],
      ["wingL", "tail"],
      ["wingR", "tail"],
      ["feet", "tail"],
      ["feet", "head"],
    ],
  },
  feet: [],
  regions: {
    head: { bones: ["neck", "head", "beak"], hp: 40 },
    body: { bones: ["body"], hp: 80, carries: ["tail", "leg.L", "leg.R"] },
    tail: { bones: ["tail"], hp: 25 },
    "wing.L": { bones: ["wingA.L", "wingB.L", "wingC.L"], hp: 40 },
    "leg.L": { bones: ["leg.L", "foot.L"], hp: 20 },
  },
  start: [
    { name: "hull", bone: "body", shape: "box", size: [15, 14, 24], pos: [0, 0, 0], chamfer: 4, color: "main" },
    { name: "ruff", bone: "neck", shape: "box", size: [8, 8, 9], pos: [0, 0.5, 1], chamfer: 2, color: "second" },
    { name: "head", bone: "head", shape: "box", size: [14, 13, 14], pos: [0, 2, 1], chamfer: 3, color: "main" },
    { name: "eye", bone: "head", shape: "box", size: [2, 4, 4], pos: [7, 3, 3], mirror: true, color: "eye" },
    { name: "bill", bone: "beak", shape: "box", size: [5, 3, 9], pos: [0, 0, 5], color: "accent" },
    { name: "tailfan", bone: "tail", shape: "box", size: [12, 2.5, 14], pos: [0, 0, -7], color: "second" },
    { name: "wingroot", bone: "wingA.L", shape: "box", size: [16, 3.5, 13], pos: [8, 0, -2], color: "main" },
    { name: "wingmid", bone: "wingB.L", shape: "box", size: [15, 3, 12], pos: [7.5, 0, -2], color: "second" },
    { name: "wingtip", bone: "wingC.L", shape: "box", size: [14, 2.5, 9], pos: [6, 0, -1.5], color: "accent" },
    { name: "drumstick", bone: "leg.L", shape: "box", size: [4.5, 6, 5], pos: [0, -3, 0], color: "second" },
    { name: "claw", bone: "foot.L", shape: "box", size: [5, 3, 7], pos: [0, -1.5, 1], color: "accent" },
  ],
  hangs: { tail: { what: "tail", hz: 3, long: 14, damp: 0.3, open: 10, close: 10, away: [0, -1, 0] } },
};
