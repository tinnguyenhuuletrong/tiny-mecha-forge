// The beast: a body on four legs, with a neck, a jaw and a tail. Every creature on four legs shares these joints and moves.
//
// A pose says what the beast DOES:
//   body  {x,y,z, lean,turn,tilt}   the rear half: offset from standing, and degrees (lean + = nose down, turn + = to its left)
//   chest {lean,turn,tilt}          how the front half bends against the rear
//   neck, head {lean,turn,tilt}     jaw: degrees open
//   tail  {lift, swing, curl}       degrees: up, to its left, and how much more each link turns than the one before
//   pawFL pawFR pawHL pawHR {x,y,z,pitch}   where the paw is, from where it stands at rest: x outward, y up, z ahead. Legs are solved.
import { Quaternion, Vector3 } from "three";
import { type Body, type BodyMove, keysOf } from "../src/body.ts";
import { type Foot, type Trunk, X, Y, Z, reach, step, still, trunk, turnQ, wave } from "../src/limb.ts";
import { type Turned, jointsOf } from "../src/rig.ts";

export interface BeastPose {
  body: Trunk & { x: number; y: number; z: number };
  chest: Trunk;
  neck: Trunk;
  head: Trunk;
  jaw: number;
  tail: { lift: number; swing: number; curl: number };
  pawFL: Foot;
  pawFR: Foot;
  pawHL: Foot;
  pawHR: Foot;
}
/** name, parent, place at rest. The floor is 5u under a paw's joint. */
export const BEAST_JOINTS = jointsOf([
  ["root", null, [0, 0, 0]],
  ["hips", "root", [0, 30, -14]],
  ["chest", "hips", [0, 31, 10]],
  ["neck", "chest", [0, 37, 20]],
  ["head", "neck", [0, 42, 27]],
  ["jaw", "head", [0, 37, 30]],
  ["tail1", "hips", [0, 35, -25]],
  ["tail2", "tail1", [0, 38, -35]],
  ["tail3", "tail2", [0, 43, -43]],
  ["foreLeg.L", "chest", [10, 26, 12]],
  ["foreShin.L", "foreLeg.L", [10, 15, 12]],
  ["forePaw.L", "foreShin.L", [10, 5, 12]],
  ["hindLeg.L", "hips", [10, 26, -16]],
  ["hindShin.L", "hindLeg.L", [10, 15, -16]],
  ["hindPaw.L", "hindShin.L", [10, 5, -16]],
]);
export type BeastBone = (typeof BEAST_JOINTS)[number]["name"];

const paw: Foot = { x: 0, y: 0, z: 0, pitch: 0 };
const READY: BeastPose = {
  body: { x: 0, y: -1.2, z: 0, ...still },
  chest: still,
  neck: { ...still, lean: -6 },
  head: { ...still, lean: 8 },
  jaw: 0,
  tail: { lift: 8, swing: 0, curl: 6 },
  pawFL: { ...paw, x: 1, z: 1 },
  pawFR: { ...paw, x: 1, z: -1 },
  pawHL: { ...paw, x: 1, z: -1 },
  pawHR: { ...paw, x: 1, z: 1 },
};

const J = Object.fromEntries(BEAST_JOINTS.map((j) => [j.name, j])) as Record<BeastBone, (typeof BEAST_JOINTS)[number]>,
  V = (b: BeastBone) => new Vector3(...J[b].local);
function solve(pose: BeastPose): Turned<BeastBone> {
  const q = Object.fromEntries(BEAST_JOINTS.map((j) => [j.name, new Quaternion()])) as Record<BeastBone, Quaternion>,
    hipsAt = new Vector3(...J.hips.world).add(new Vector3(pose.body.x, pose.body.y, pose.body.z));
  q.hips = trunk(pose.body);
  q.chest = trunk(pose.chest);
  q.neck = trunk(pose.neck);
  q.head = trunk(pose.head);
  q.jaw = turnQ(X, pose.jaw);
  const { lift, swing, curl } = pose.tail;
  q.tail1 = turnQ(Y, swing * 0.5).multiply(turnQ(X, lift));
  q.tail2 = turnQ(Y, swing * 0.3).multiply(turnQ(X, curl));
  q.tail3 = turnQ(Y, swing * 0.2).multiply(turnQ(X, curl * 1.5));
  const chestQ = q.hips.clone().multiply(q.chest),
    chestAt = V("chest").applyQuaternion(q.hips).add(hipsAt);
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const)
    for (const [leg, shin, foot, at, turn, p, knee] of [
      [`foreLeg.${S}`, `foreShin.${S}`, `forePaw.${S}`, chestAt, chestQ, pose[`pawF${S}`], -1],
      [`hindLeg.${S}`, `hindShin.${S}`, `hindPaw.${S}`, hipsAt, q.hips, pose[`pawH${S}`], 1],
    ] as const) {
      const joint = V(leg).applyQuaternion(turn).add(at),
        [x, y, z] = J[foot].world,
        to = new Vector3(x + s * p.x, y + p.y, z + p.z),
        { upper, lower } = reach(joint, to, V(shin), V(foot), Z, knee);
      q[leg] = turn.clone().invert().multiply(upper);
      q[shin] = upper.clone().invert().multiply(lower);
      q[foot] = lower.clone().invert().multiply(turnQ(X, p.pitch));
    }
  return { q, at: { hips: hipsAt } };
}

const keyed = keysOf(READY),
  now = (d: Parameters<typeof keyed>[0][number][1]) => keyed([[0, d], [1, d]])(0); // prettier-ignore
const WALK = { time: 1, stride: 15, on: 0.62 };
const MOVES: Record<string, BodyMove<BeastPose>> = {
  idle: {
    group: "Move",
    what: "Stands and breathes. The tail goes to and fro.",
    time: 2.4,
    loop: true,
    pose: (t) =>
      now({
        body: { y: READY.body.y + wave(t / 2.4) * 0.6 },
        chest: { lean: wave(t / 2.4) * 1.2 },
        head: { turn: wave(t / 2.4 + 0.2) * 7 },
        tail: { swing: wave(t / 1.2) * 16, lift: 8 + wave(t / 2.4) * 3 },
      }),
  },
  walk: {
    group: "Move",
    what: "Four beats: rear left, front left, rear right, front right.",
    time: WALK.time,
    loop: true,
    speed: WALK.stride / (WALK.on * WALK.time),
    pose: (t) => {
      const p = t / WALK.time,
        foot = (at: number, base: Foot) => ({ ...base, ...step(p + at, WALK.stride, 5, WALK.on) });
      return {
        ...READY,
        body: { ...READY.body, y: READY.body.y - 0.4 + wave(p * 2) * 0.7, tilt: wave(p) * 2.2, turn: wave(p + 0.12) * 2.5, lean: 0 },
        chest: { lean: wave(p * 2 + 0.25) * 1.5, turn: -wave(p + 0.12) * 5, tilt: -wave(p) * 3.5 },
        neck: { ...READY.neck, lean: -6 + wave(p * 2 + 0.1) * 3 },
        head: { ...READY.head, lean: 8 - wave(p * 2 + 0.1) * 3, turn: wave(p + 0.12) * 2.5 },
        tail: { lift: 12 + wave(p * 2) * 4, swing: wave(p + 0.3) * 14, curl: 6 },
        pawHL: foot(0, READY.pawHL),
        pawFL: foot(0.75, READY.pawFL),
        pawHR: foot(0.5, READY.pawHR),
        pawFR: foot(0.25, READY.pawFR),
      };
    },
  },
  ram: {
    group: "Attack",
    what: "Sinks back on its hind legs, then throws its head into the enemy.",
    time: 1.3,
    hit: 0.5,
    strikes: ["head"],
    danger: [0.467, 0.567],
    free: 0.95,
    pose: keyed([
      [0, {}],
      [
        0.3,
        { body: { z: -7, y: -6, lean: -7 }, chest: { lean: -4 }, neck: { lean: -22 }, head: { lean: 30 }, tail: { lift: 34, curl: 14 }, jaw: 4 },
        "lift",
      ],
      [
        0.5,
        { body: { z: 12, y: -4, lean: 9 }, chest: { lean: 7 }, neck: { lean: 6 }, head: { lean: 20 }, tail: { lift: -4, curl: 0 }, jaw: 0 },
        "in",
      ],
      [0.6, { body: { z: 9, y: -3, lean: 4 }, chest: { lean: 3 }, neck: { lean: 4 }, head: { lean: 4 }, tail: { lift: 20, curl: 10 } }, "out"],
      [0.9, { body: { z: 5, y: -3, lean: 2 }, neck: { lean: -8 }, head: { lean: 10 }, jaw: 14 }],
      [1.3, {}],
    ]),
  },
  bite: {
    group: "Attack",
    what: "Crouches, jumps at the enemy with its front paws and shuts its jaw.",
    time: 1.1,
    hit: 0.433,
    strikes: ["head"],
    danger: [0.4, 0.5],
    free: 0.8,
    pose: keyed([
      [0, {}],
      [0.25, { body: { z: -6, y: -5, lean: 4 }, chest: { lean: 5 }, neck: { lean: -8 }, head: { lean: 2 }, jaw: 10, tail: { lift: 20 } }, "lift"], // prettier-ignore
      [0.4, { body: { z: 9, y: 0, lean: -12 }, chest: { lean: -8 }, neck: { lean: 10 }, head: { lean: 0 }, jaw: 36, tail: { lift: -6 }, pawFL: { y: 9, z: 12, pitch: -14 }, pawFR: { y: 6, z: 9, pitch: -14 } }, "in"], // prettier-ignore
      [0.433, { body: { z: 12, y: -1, lean: -8 }, chest: { lean: -5 }, neck: { lean: 16 }, head: { lean: 2 }, jaw: 0, tail: { lift: -6 }, pawFL: { y: 7, z: 14, pitch: -8 }, pawFR: { y: 4, z: 11, pitch: -8 } }, "linear"], // prettier-ignore
      [0.6, { body: { z: 10, y: -3, lean: 2 }, chest: { lean: 3, turn: 7 }, neck: { lean: 8, turn: 8 }, head: { lean: 4, tilt: 12 }, jaw: 0, tail: { lift: 16, swing: 14 }, pawFL: { z: 11 }, pawFR: { z: 8 } }, "out"], // prettier-ignore
      [0.8, { body: { z: 4, y: -3 }, neck: { lean: -2, turn: -6 }, head: { tilt: -8 }, pawFL: { z: 6, y: 3 }, pawFR: { z: 7 } }],
      [1.1, {}],
    ]),
  },
};

const tail = (what: string, long: number) => ({ what, hz: 2.4, long, damp: 0.22, open: 22, close: 14, away: [0, -1, 0] as const });
export const BEAST: Body<BeastPose, BeastBone> = {
  name: "beast",
  joints: BEAST_JOINTS,
  frame: [
    { name: "spine", bone: "hips", shape: "tube", path: [[0, 2, -9], [0, 2, 0], [0, 2, 12], [0, 3, 22]], r: 4.2, color: "frame" }, // prettier-ignore
    { name: "pelvis", bone: "hips", shape: "box", size: [18, 9, 12], pos: [0, -1, -2], chamfer: 2, color: "frame" },
    { name: "ribs", bone: "chest", shape: "box", size: [18, 10, 12], pos: [0, -1, 2], chamfer: 2, color: "frame" },
    { name: "throat", bone: "neck", shape: "tube", path: [[0, -4, -7], [0, 0, 0], [0, 5, 7]], r: 3.6, color: "frame" }, // prettier-ignore
    { name: "skull", bone: "head", shape: "box", size: [13, 11, 13], pos: [0, 2, 2], chamfer: 3, color: "frame" },
    { name: "chin", bone: "jaw", shape: "box", size: [8, 3, 9], pos: [0, -1, 3], chamfer: 1, color: "frame" },
    { name: "tailroot", bone: "tail1", shape: "tube", path: [[0, -3, 8], [0, 0, 0], [0, 3, -10]], r: 2.4, color: "frame" }, // prettier-ignore
    { name: "tailmid", bone: "tail2", shape: "tube", path: [[0, 0, 0], [0, 5, -8]], r: 2, color: "frame", straight: true }, // prettier-ignore
    { name: "foreball", bone: "foreLeg.L", shape: "ball", size: [8, 8, 8], color: "frame" },
    { name: "forearm", bone: "foreLeg.L", shape: "cyl", r: 3.2, h: 11, pos: [0, -5.5, 0], color: "frame" },
    { name: "foreknee", bone: "foreShin.L", shape: "cyl", r: 3.6, h: 7, axis: "x", color: "frame" },
    { name: "foreshin", bone: "foreShin.L", shape: "cyl", r: 3, h: 10, pos: [0, -5, 0], color: "frame" },
    { name: "forepad", bone: "forePaw.L", shape: "box", size: [7, 3, 9], pos: [0, -2.6, 1], chamfer: 1, color: "frame" },
    { name: "hindball", bone: "hindLeg.L", shape: "ball", size: [8, 8, 8], color: "frame" },
    { name: "hindthigh", bone: "hindLeg.L", shape: "cyl", r: 3.2, h: 11, pos: [0, -5.5, 0], color: "frame" },
    { name: "hindknee", bone: "hindShin.L", shape: "cyl", r: 3.6, h: 7, axis: "x", color: "frame" },
    { name: "hindshin", bone: "hindShin.L", shape: "cyl", r: 3, h: 10, pos: [0, -5, 0], color: "frame" },
    { name: "hindpad", bone: "hindPaw.L", shape: "box", size: [7, 3, 9], pos: [0, -2.6, 1], chamfer: 1, color: "frame" },
  ],
  solve,
  moves: MOVES,
  rub: {
    group: (b) =>
      /^(head|jaw)/.test(b)
        ? "head"
        : b === "chest"
          ? "front"
          : b === "hips"
            ? "rear"
            : /^tail[23]/.test(b)
              ? "tail"
              : /^(fore|hind)(Shin|Paw)/.test(b)
                ? b.slice(0, 4) + b.slice(-1)
                : null,
    pairs: [
      ["head", "foreL"],
      ["head", "foreR"],
      ["head", "front"],
      ["foreL", "foreR"],
      ["hindL", "hindR"],
      ["foreL", "hindL"],
      ["foreR", "hindR"],
      ["foreL", "rear"],
      ["foreR", "rear"],
      ["hindL", "front"],
      ["hindR", "front"],
      ["tail", "hindL"],
      ["tail", "hindR"],
      ["tail", "rear"],
    ],
  },
  feet: ["forePaw.L", "forePaw.R", "hindPaw.L", "hindPaw.R"],
  sole: J["forePaw.L"].world[1],
  regions: {
    head: { bones: ["head", "jaw"], hp: 60 },
    chest: { bones: ["neck", "chest"], hp: 100 },
    rump: { bones: ["hips"], hp: 90, carries: ["tail"] },
    tail: { bones: ["tail1", "tail2", "tail3"], hp: 30 },
    "foreleg.L": { bones: ["foreLeg.L", "foreShin.L", "forePaw.L"], hp: 50 },
    "hindleg.L": { bones: ["hindLeg.L", "hindShin.L", "hindPaw.L"], hp: 50 },
  },
  start: [
    { name: "belly", bone: "hips", shape: "box", size: [22, 20, 22], pos: [0, 1, 0], chamfer: 4, color: "main" },
    { name: "breast", bone: "chest", shape: "box", size: [24, 22, 20], pos: [0, 1, 0], chamfer: 4, color: "main" },
    { name: "collar", bone: "neck", shape: "box", size: [14, 14, 14], pos: [0, 1, 1], chamfer: 3, color: "second" },
    { name: "head", bone: "head", shape: "box", size: [22, 18, 18], pos: [0, 5, 6], chamfer: 4, color: "main" },
    { name: "eye", bone: "head", shape: "box", size: [4, 4, 2], pos: [5.5, 7, 15], mirror: true, color: "eye" },
    { name: "chinplate", bone: "jaw", shape: "box", size: [12, 5, 12], pos: [0, -2.5, 6], chamfer: 1.5, color: "second" },
    { name: "tailbase", bone: "tail1", shape: "box", size: [7, 7, 11], pos: [0, 1.5, -4], rot: [17, 0, 0], color: "second" },
    { name: "tailbone", bone: "tail2", shape: "box", size: [6, 6, 10], pos: [0, 2.5, -4], rot: [32, 0, 0], color: "second" },
    { name: "tailtip", bone: "tail3", shape: "box", size: [8, 8, 8], pos: [0, 1, -2], chamfer: 2, color: "accent" },
    { name: "shoulder", bone: "foreLeg.L", shape: "box", size: [8, 13, 13], pos: [2, -2, 0], chamfer: 2, color: "second" },
    { name: "foreguard", bone: "foreShin.L", shape: "box", size: [9, 8, 10], pos: [0, -4.5, 0], chamfer: 1.5, color: "main" },
    { name: "forehoof", bone: "forePaw.L", shape: "box", size: [10, 5, 13], pos: [0, -2.5, 1], chamfer: 1, color: "accent" },
    { name: "haunch", bone: "hindLeg.L", shape: "box", size: [8, 13, 14], pos: [2, -2, 0], chamfer: 2, color: "second" },
    { name: "hindguard", bone: "hindShin.L", shape: "box", size: [9, 8, 10], pos: [0, -4.5, 0], chamfer: 1.5, color: "main" },
    { name: "hindhoof", bone: "hindPaw.L", shape: "box", size: [10, 5, 13], pos: [0, -2.5, 1], chamfer: 1, color: "accent" },
  ],
  hangs: { tail1: tail("root of the tail", 11), tail2: tail("tail", 10), tail3: tail("tip of the tail", 9) },
};
