// The monster: it stands on two thick legs, bends forward, and holds its balance with a long heavy tail. A big jaw, two short arms.
//
// A pose says what the monster DOES:
//   spin  degrees                   the whole monster turns on the spot, feet and all (+ = to its left)
//   body  {x,y,z, lean,turn,tilt}   the hips: offset from standing, and degrees (lean + = nose down, turn + = to its left)
//   chest, neck, head {lean,turn,tilt}   each bends against the one before it. jaw: degrees open
//   tail  {lift, swing, curl}       degrees: up, to its left, and how much more each link lifts than the one before
//   armL armR {fwd, out, bend, claw}     degrees: the arm to the front, away from the side, the elbow closed, the claw closed
//   footL footR {x,y,z,pitch}       where the foot is, from where it stands at rest. Legs are solved.
import { Quaternion, Vector3 } from "three";
import { type Body, type BodyMove, type DeepPartial, keysOf } from "../src/body.ts";
import { type Foot, type Trunk, X, Y, Z, reach, step, still, trunk, turnQ, wave } from "../src/limb.ts";
import { type Turned, jointsOf } from "../src/rig.ts";

interface Arm {
  fwd: number;
  out: number;
  bend: number;
  claw: number;
}
export interface MonsterPose {
  spin: number;
  body: Trunk & { x: number; y: number; z: number };
  chest: Trunk;
  neck: Trunk;
  head: Trunk;
  jaw: number;
  tail: { lift: number; swing: number; curl: number };
  armL: Arm;
  armR: Arm;
  footL: Foot;
  footR: Foot;
}
export const MONSTER_JOINTS = jointsOf([
  ["root", null, [0, 0, 0]],
  ["hips", "root", [0, 36, 0]],
  ["chest", "hips", [0, 52, 5]],
  ["neck", "chest", [0, 64, 12]],
  ["head", "neck", [0, 71, 18]],
  ["jaw", "head", [0, 68, 20]],
  ["tail1", "hips", [0, 32, -13]],
  ["tail2", "tail1", [0, 24, -27]],
  ["tail3", "tail2", [0, 17, -40]],
  ["tail4", "tail3", [0, 12, -52]],
  ["upperArm.L", "chest", [16, 58, 10]],
  ["foreArm.L", "upperArm.L", [18, 47, 12]],
  ["claw.L", "foreArm.L", [18, 37, 14]],
  ["thigh.L", "hips", [12, 34, 2]],
  ["shin.L", "thigh.L", [13, 19, 3]],
  ["foot.L", "shin.L", [13, 6, 1]],
]);
export type MonsterBone = (typeof MONSTER_JOINTS)[number]["name"];

const arm: Arm = { fwd: 18, out: 8, bend: 50, claw: 10 },
  foot: Foot = { x: 0, y: 0, z: 0, pitch: 0 };
const READY: MonsterPose = {
  spin: 0,
  body: { x: 0, y: -1.5, z: 0, ...still, lean: 4 },
  chest: { ...still, lean: 4 },
  neck: { ...still, lean: -4 },
  head: { ...still, lean: 0 },
  jaw: 2,
  tail: { lift: 6, swing: 0, curl: 5 },
  armL: arm,
  armR: arm,
  footL: { ...foot, x: 1.5, z: 2 },
  footR: { ...foot, x: 1.5, z: -2 },
};
const J = Object.fromEntries(MONSTER_JOINTS.map((j) => [j.name, j])) as Record<MonsterBone, (typeof MONSTER_JOINTS)[number]>,
  V = (b: MonsterBone) => new Vector3(...J[b].local);
function solve(pose: MonsterPose): Turned<MonsterBone> {
  const q = Object.fromEntries(MONSTER_JOINTS.map((j) => [j.name, new Quaternion()])) as Record<MonsterBone, Quaternion>,
    at = new Vector3(...J.hips.world).add(new Vector3(pose.body.x, pose.body.y, pose.body.z)),
    { lift, swing, curl } = pose.tail;
  q.root = turnQ(Y, pose.spin);
  q.hips = trunk(pose.body);
  for (const b of ["chest", "neck", "head"] as const) q[b] = trunk(pose[b]);
  q.jaw = turnQ(X, pose.jaw);
  q.tail1 = turnQ(Y, swing * 0.35).multiply(turnQ(X, lift));
  for (const [b, share] of [["tail2", 0.3], ["tail3", 0.2], ["tail4", 0.15]] as const) q[b] = turnQ(Y, swing * share).multiply(turnQ(X, curl)); // prettier-ignore
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const a = pose[`arm${S}`],
      f = pose[`foot${S}`],
      [x, y, z] = J[`foot.${S}`].world,
      hip = V(`thigh.${S}`).applyQuaternion(q.hips).add(at),
      { upper, lower } = reach(hip, new Vector3(x + s * f.x, y + f.y, z + f.z), V(`shin.${S}`), V(`foot.${S}`), Z, 1);
    q[`upperArm.${S}`] = turnQ(Z, s * a.out).multiply(turnQ(X, -a.fwd));
    q[`foreArm.${S}`] = turnQ(X, -a.bend);
    q[`claw.${S}`] = turnQ(X, a.claw);
    q[`thigh.${S}`] = q.hips.clone().invert().multiply(upper);
    q[`shin.${S}`] = upper.clone().invert().multiply(lower);
    q[`foot.${S}`] = lower.clone().invert().multiply(turnQ(X, f.pitch));
  }
  return { q, at: { hips: at } };
}

const keyed = keysOf(READY),
  now = (d: DeepPartial<MonsterPose>) => keyed([[0, d], [1, d]])(0); // prettier-ignore
const WALK = { time: 1.5, stride: 20, on: 0.62 };
const MOVES: Record<string, BodyMove<MonsterPose>> = {
  idle: {
    group: "Move",
    what: "Breathes with its whole back, and looks for something to bite.",
    time: 3,
    loop: true,
    pose: (t) => {
      const p = t / 3;
      return now({
        body: { y: READY.body.y + wave(p) * 0.7 },
        chest: { lean: 4 + wave(p) * 2 },
        head: { turn: wave(p + 0.2) * 12, lean: -wave(p) * 2 },
        jaw: 5 + wave(p + 0.1) * 4,
        tail: { swing: wave(p + 0.4) * 22, lift: 6 + wave(p) * 2 },
        armL: { fwd: 18 + wave(p + 0.15) * 5 },
        armR: { fwd: 18 + wave(p + 0.3) * 5 },
      });
    },
  },
  walk: {
    group: "Move",
    what: "Slow steps with all its weight. It rolls over the foot that stands, and the tail pays for it.",
    time: WALK.time,
    loop: true,
    speed: WALK.stride / (WALK.on * WALK.time),
    pose: (t) => {
      const p = t / WALK.time,
        roll = wave(p + 0.06); // + over the left foot
      return now({
        body: { x: roll * 3, y: -2.4 - wave(p * 2 - 0.02) * 1.3, tilt: roll * 4, turn: -wave(p + 0.3) * 6, lean: 6 },
        chest: { lean: 5 + wave(p * 2 + 0.2) * 2, turn: wave(p + 0.3) * 8, tilt: -roll * 5 },
        neck: { turn: -wave(p + 0.3) * 2 },
        head: { lean: -2 - wave(p * 2 + 0.3) * 3, tilt: -roll * 2 },
        jaw: 5 + wave(p * 2) * 4,
        tail: { lift: 9, swing: wave(p + 0.42) * 24, curl: 5 },
        armL: { fwd: 18 + wave(p + 0.3) * 12 },
        armR: { fwd: 18 - wave(p + 0.3) * 12 },
        footL: { x: 0, ...step(p, WALK.stride, 9, WALK.on) },
        footR: { x: 0, ...step(p + 0.5, WALK.stride, 9, WALK.on) },
      });
    },
  },
  roar: {
    group: "Move",
    what: "Fills its chest, then roars at the sky with its arms wide.",
    time: 2.2,
    loop: false,
    pose: keyed([
      [0, {}],
      [0.5, { body: { y: -6, lean: 12 }, chest: { lean: 14 }, neck: { lean: 8 }, head: { lean: 14 }, jaw: 0, armL: { fwd: 30, bend: 80 }, armR: { fwd: 30, bend: 80 }, tail: { lift: 16 } }, "lift"], // prettier-ignore
      [0.8, { body: { y: 0, z: 2, lean: -8 }, chest: { lean: -12 }, neck: { lean: -14 }, head: { lean: -16 }, jaw: 40, armL: { fwd: 0, out: 48, bend: 60, claw: -20 }, armR: { fwd: 0, out: 48, bend: 60, claw: -20 }, tail: { lift: 0, curl: 9 } }, "out"], // prettier-ignore
      [1.15, { body: { y: 0, z: 2, lean: -8 }, chest: { lean: -11 }, neck: { lean: -13 }, head: { lean: -14, turn: 14 }, jaw: 34, armL: { fwd: 0, out: 44, bend: 60, claw: -20 }, armR: { fwd: 0, out: 44, bend: 60, claw: -20 }, tail: { lift: 0, curl: 9, swing: 14 } }], // prettier-ignore
      [1.5, { body: { y: 0, z: 2, lean: -8 }, chest: { lean: -12 }, neck: { lean: -14 }, head: { lean: -15, turn: -14 }, jaw: 40, armL: { fwd: 0, out: 48, bend: 60, claw: -20 }, armR: { fwd: 0, out: 48, bend: 60, claw: -20 }, tail: { lift: 0, curl: 9, swing: -14 } }], // prettier-ignore
      [2.2, {}],
    ]),
  },
  bite: {
    group: "Attack",
    what: "Leans back with an open jaw, falls forward on one foot and shuts it.",
    time: 1.4,
    hit: 0.533,
    danger: [0.467, 0.567],
    strikes: ["head", "jaw"],
    free: 1.1,
    pose: keyed([
      [0, {}],
      [0.33, { body: { z: -6, y: -4, lean: -8 }, chest: { lean: -6 }, neck: { lean: -14 }, head: { lean: 4 }, jaw: 40, tail: { lift: 20 }, armL: { fwd: -10 }, armR: { fwd: -10 } }, "lift"], // prettier-ignore
      [0.48, { body: { z: 9, y: -6, lean: 16 }, chest: { lean: 14 }, neck: { lean: 2 }, head: { lean: -22 }, jaw: 42, tail: { lift: 22 }, footL: { z: 13, y: 0 } }, "in"], // prettier-ignore
      [0.533, { body: { z: 12, y: -7, lean: 18 }, chest: { lean: 16 }, neck: { lean: 6 }, head: { lean: -16 }, jaw: 0, tail: { lift: 26 }, footL: { z: 13, y: 0 } }, "linear"], // prettier-ignore
      [0.8, { body: { z: 10, y: -6, lean: 14 }, chest: { lean: 10, turn: 8 }, neck: { lean: 0, turn: 8 }, head: { lean: -14, tilt: 10 }, jaw: 0, tail: { lift: 18, swing: -12 }, footL: { z: 13, y: 0 } }, "out"], // prettier-ignore
      [1.1, { body: { z: 3, y: -3, lean: 4 }, footL: { z: 7, y: 5, pitch: 10 } }],
      [1.4, {}],
    ]),
  },
  "tail-sweep": {
    group: "Attack",
    what: "Turns once round on its feet, and the tail comes after it, low and wide.",
    time: 1.6,
    hit: 0.7,
    danger: [0.567, 0.867],
    strikes: ["tail"],
    free: 1.35,
    pose: keyed([
      [0, {}],
      [0.35, { spin: -34, body: { y: -6, turn: -8 }, chest: { turn: -14 }, head: { turn: -18 }, tail: { swing: 30, lift: 10 } }, "lift"], // prettier-ignore
      [0.95, { spin: 330, body: { y: -5, lean: 12, turn: 6 }, chest: { turn: 12 }, head: { turn: 20 }, jaw: 24, tail: { swing: -26, lift: 14, curl: 3 }, footR: { y: 3 } }, "smooth"], // prettier-ignore
      [1.2, { spin: 366, body: { y: -4, lean: 6 }, tail: { swing: 24, lift: 8 } }, "out"],
      [1.6, { spin: 360 }],
    ]),
  },
};

const link = (what: string, long: number) => ({ what, hz: 1.7, long, damp: 0.3, open: 12, close: 8, away: [0, -1, 0] as const });
export const MONSTER: Body<MonsterPose, MonsterBone> = {
  name: "monster",
  joints: MONSTER_JOINTS,
  frame: [
    { name: "pelvis", bone: "hips", shape: "box", size: [20, 12, 16], pos: [0, 0, 0], chamfer: 3, color: "frame" },
    { name: "spine", bone: "hips", shape: "tube", path: [[0, 0, -2], [0, 9, 0], [0, 18, 6]], r: 5, color: "frame" }, // prettier-ignore
    { name: "ribs", bone: "chest", shape: "box", size: [24, 13, 15], pos: [0, 4, 3], chamfer: 3, color: "frame" },
    { name: "throat", bone: "neck", shape: "tube", path: [[0, -5, -5], [0, 0, 0], [0, 7, 6]], r: 4.4, color: "frame" }, // prettier-ignore
    { name: "skull", bone: "head", shape: "box", size: [14, 10, 15], pos: [0, 4, 3], chamfer: 3, color: "frame" },
    { name: "chin", bone: "jaw", shape: "box", size: [11, 3, 14], pos: [0, -1.5, 5], chamfer: 1, color: "frame" },
    { name: "tailroot", bone: "tail1", shape: "tube", path: [[0, 3, 8], [0, 0, 0], [0, -8, -14]], r: 4.4, color: "frame" }, // prettier-ignore
    { name: "tailback", bone: "tail2", shape: "tube", path: [[0, 0, 0], [0, -7, -13]], r: 3.6, color: "frame", straight: true }, // prettier-ignore
    { name: "tailmid", bone: "tail3", shape: "tube", path: [[0, 0, 0], [0, -5, -12]], r: 2.8, color: "frame", straight: true }, // prettier-ignore
    { name: "tailend", bone: "tail4", shape: "ball", size: [5.6, 5.6, 5.6], color: "frame" },
    { name: "armball", bone: "upperArm.L", shape: "ball", size: [9, 9, 9], color: "frame" },
    { name: "armbone", bone: "upperArm.L", shape: "tube", path: [[0, 0, 0], [2, -11, 2]], r: 3, color: "frame", straight: true }, // prettier-ignore
    { name: "elbow", bone: "foreArm.L", shape: "cyl", axis: "x", r: 3.2, h: 6.5, color: "frame" },
    { name: "forebone", bone: "foreArm.L", shape: "tube", path: [[0, 0, 0], [0, -10, 2]], r: 2.6, color: "frame", straight: true }, // prettier-ignore
    { name: "palm", bone: "claw.L", shape: "ball", size: [6.5, 6, 6.5], color: "frame" },
    { name: "hipball", bone: "thigh.L", shape: "ball", size: [12, 12, 12], color: "frame" },
    { name: "thighbone", bone: "thigh.L", shape: "tube", path: [[0, 0, 0], [1, -15, 1]], r: 4.4, color: "frame", straight: true }, // prettier-ignore
    { name: "knee", bone: "shin.L", shape: "cyl", axis: "x", r: 4.6, h: 9, color: "frame" },
    { name: "shinbone", bone: "shin.L", shape: "tube", path: [[0, 0, 0], [0, -13, -2]], r: 3.8, color: "frame", straight: true }, // prettier-ignore
    { name: "pad", bone: "foot.L", shape: "box", size: [10, 4, 14], pos: [0, -3, 2], chamfer: 1, color: "frame" },
  ],
  solve,
  moves: MOVES,
  rub: {
    group: (b) =>
      b === "head"
        ? "head"
        : b === "chest"
          ? "chest"
          : b === "hips"
            ? "hips"
            : /^tail[34]/.test(b)
              ? "tail"
              : /^(foreArm|claw)/.test(b)
                ? `arm${b.slice(-1)}`
                : /^(shin|foot)/.test(b)
                  ? `leg${b.slice(-1)}`
                  : null,
    pairs: [
      ["head", "chest"],
      ["head", "armL"],
      ["head", "armR"],
      ["armL", "armR"],
      ["armL", "chest"],
      ["armR", "chest"],
      ["armL", "hips"],
      ["armR", "hips"],
      ["legL", "legR"],
      ["legL", "tail"],
      ["legR", "tail"],
      ["tail", "hips"],
    ],
  },
  feet: ["foot.L", "foot.R"],
  sole: J["foot.L"].world[1],
  regions: {
    head: { bones: ["neck", "head"], hp: 90, carries: ["jaw"] },
    jaw: { bones: ["jaw"], hp: 40 },
    chest: { bones: ["chest"], hp: 160, carries: ["arm.L", "arm.R"] },
    belly: { bones: ["hips"], hp: 140, carries: ["tail"] },
    tail: { bones: ["tail1", "tail2", "tail3", "tail4"], hp: 80 },
    "arm.L": { bones: ["upperArm.L", "foreArm.L", "claw.L"], hp: 50 },
    "leg.L": { bones: ["thigh.L", "shin.L", "foot.L"], hp: 90 },
  },
  start: [
    { name: "belly", bone: "hips", shape: "box", size: [30, 24, 28], pos: [0, 3, 1], chamfer: 6, color: "main" },
    { name: "breast", bone: "chest", shape: "box", size: [30, 20, 24], pos: [0, 4, 2], chamfer: 5, color: "main" },
    { name: "collar", bone: "neck", shape: "box", size: [18, 14, 16], pos: [0, 1, 0], chamfer: 4, color: "second" },
    { name: "head", bone: "head", shape: "box", size: [24, 14, 26], pos: [0, 6, 6], chamfer: 4, color: "main" },
    { name: "eye", bone: "head", shape: "box", size: [2, 4, 5], pos: [11.8, 7, 11], mirror: true, color: "eye" },
    { name: "jawplate", bone: "jaw", shape: "box", size: [21, 6, 24], pos: [0, -3.4, 6.5], chamfer: 2, color: "second" },
    { name: "tailhide1", bone: "tail1", shape: "box", size: [18, 15, 19], pos: [0, -3, -6], rot: [-30, 0, 0], chamfer: 3, color: "main" },
    { name: "tailhide2", bone: "tail2", shape: "box", size: [14, 12, 17], pos: [0, -3, -6], rot: [-28, 0, 0], chamfer: 3, color: "main" },
    { name: "tailhide3", bone: "tail3", shape: "box", size: [11, 9, 15], pos: [0, -2, -5], rot: [-22, 0, 0], chamfer: 2, color: "main" },
    { name: "tailtip", bone: "tail4", shape: "box", size: [8, 7, 16], pos: [0, -1, -5], chamfer: 2, color: "accent" },
    { name: "sleeve", bone: "upperArm.L", shape: "box", size: [10, 13, 11], pos: [2, -5, 1], chamfer: 2, color: "second" },
    { name: "cuff", bone: "foreArm.L", shape: "box", size: [9, 10, 10], pos: [0, -5, 1], chamfer: 2, color: "main" },
    { name: "claws", bone: "claw.L", shape: "box", size: [8, 7, 9], pos: [0, -2.5, 1], chamfer: 2, color: "accent" },
    { name: "thigh", bone: "thigh.L", shape: "box", size: [15, 18, 20], pos: [2, -6, 0], chamfer: 4, color: "second" },
    { name: "shin", bone: "shin.L", shape: "box", size: [13, 12, 14], pos: [0, -6, -1], chamfer: 3, color: "main" },
    { name: "boot", bone: "foot.L", shape: "box", size: [16, 7, 24], pos: [0, -2.5, 4], chamfer: 2, color: "accent" },
  ],
  hangs: { tail2: link("tail", 14), tail3: link("tail", 13), tail4: link("tip of the tail", 11) },
};
