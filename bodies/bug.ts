// The bug: a low body on eight legs, with two jaws, and a belly under two wing cases that open like a door.
//
// A pose says what the bug DOES:
//   body  {x,y,z, lean,turn,tilt}   the middle: offset from standing, and degrees (lean + = nose down, turn + = to its left)
//   head  {lean,turn,tilt}          fangs: degrees open
//   belly {lift, swing}             degrees: its end up, and to its left
//   cases {open, lift, roll}        degrees: how far each wing case swings out to its side, its end goes up, and its outer edge goes up
//   foot1L ... foot4R {x,y,z}       where the foot is, from where it stands at rest: x outward, y up, z ahead. Foot 1 is in front. Legs are solved.
import { Matrix4, Quaternion, Vector3 } from "three";
import { type Body, type BodyMove, type DeepPartial, keysOf } from "../src/body.ts";
import { type Trunk, X, Y, Z, step, still, trunk, turnQ, wave } from "../src/limb.ts";
import { type P3, type Turned, jointsOf } from "../src/rig.ts";

interface Tip {
  x: number;
  y: number;
  z: number;
}
type FootName = `foot${1 | 2 | 3 | 4}${"L" | "R"}`;
export type BugPose = {
  body: Trunk & Tip;
  head: Trunk;
  fangs: number;
  belly: { lift: number; swing: number };
  cases: { open: number; lift: number; roll: number };
} & Record<FootName, Tip>;

const SOLE = 4;
/** A leg lies in one upright plane: where it begins, and which way it goes, in degrees from straight to the side. */
const LEGS = [
  { from: [9, 23, 15], way: 52 },
  { from: [12, 23, 6], way: 17 },
  { from: [12, 23, -3], way: -17 },
  { from: [9, 23, -11], way: -50 },
] as const;
const along = (leg: 0 | 1 | 2 | 3, out: number, y: number): P3 => {
  const { from, way } = LEGS[leg],
    a = (way * Math.PI) / 180;
  return [from[0] + Math.cos(a) * out, y, from[2] + Math.sin(a) * out];
};
/** name, parent, place at rest. The floor is 4u under the joint of a foot. */
export const BUG_JOINTS = jointsOf([
  ["root", null, [0, 0, 0]],
  ["body", "root", [0, 24, 4]],
  ["head", "body", [0, 24, 20]],
  ["fang.L", "head", [6, 20, 32]],
  ["belly", "body", [0, 26, -8]],
  ["case.L", "belly", [3, 39, -8]],
  ["leg1.L", "body", [...LEGS[0].from]],
  ["shin1.L", "leg1.L", along(0, 19, 37)],
  ["foot1.L", "shin1.L", along(0, 40, SOLE)],
  ["leg2.L", "body", [...LEGS[1].from]],
  ["shin2.L", "leg2.L", along(1, 19, 37)],
  ["foot2.L", "shin2.L", along(1, 40, SOLE)],
  ["leg3.L", "body", [...LEGS[2].from]],
  ["shin3.L", "leg3.L", along(2, 19, 37)],
  ["foot3.L", "shin3.L", along(2, 40, SOLE)],
  ["leg4.L", "body", [...LEGS[3].from]],
  ["shin4.L", "leg4.L", along(3, 21, 38)],
  ["foot4.L", "shin4.L", along(3, 44, SOLE)],
]);
export type BugBone = (typeof BUG_JOINTS)[number]["name"];

const J = Object.fromEntries(BUG_JOINTS.map((j) => [j.name, j])) as Record<BugBone, (typeof BUG_JOINTS)[number]>,
  V = (b: BugBone) => new Vector3(...J[b].local),
  NUMBERS = [1, 2, 3, 4] as const,
  SIDES = [
    ["L", 1],
    ["R", -1],
  ] as const;
const rest: Tip = { x: 0, y: 0, z: 0 },
  feet = (of: (n: 1 | 2 | 3 | 4, left: boolean) => Partial<Tip>) =>
    Object.fromEntries(NUMBERS.flatMap((n) => SIDES.map(([S]) => [`foot${n}${S}`, { ...rest, ...of(n, S === "L") }]))) as Record<FootName, Tip>;
const READY: BugPose = {
  body: { x: 0, y: 0, z: 0, ...still },
  head: still,
  fangs: 0,
  belly: { lift: 0, swing: 0 },
  cases: { open: 0, lift: 0, roll: 0 },
  ...feet(() => rest),
};

/** A turn with -Y along `down` and X along `side`, which stands square on it. */
const frame = (down: Vector3, side: Vector3) => {
  const y = down.clone().negate().normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, y, new Vector3().crossVectors(side, y)));
};
/** Square to the plane in which a leg from `a` to `b` stands upright. */
const sideOf = (a: Vector3, b: Vector3) => new Vector3().crossVectors(Y, b.clone().sub(a)).normalize();
function solve(pose: BugPose): Turned<BugBone> {
  const q = Object.fromEntries(BUG_JOINTS.map((j) => [j.name, new Quaternion()])) as Record<BugBone, Quaternion>,
    at = new Vector3(...J.body.world).add(new Vector3(pose.body.x, pose.body.y, pose.body.z));
  q.body = trunk(pose.body);
  q.head = trunk(pose.head);
  q.belly = turnQ(Y, -pose.belly.swing).multiply(turnQ(X, pose.belly.lift));
  for (const [S, s] of SIDES) {
    q[`fang.${S}`] = turnQ(Y, s * pose.fangs);
    q[`case.${S}`] = turnQ(Y, -s * pose.cases.open)
      .multiply(turnQ(X, pose.cases.lift))
      .multiply(turnQ(Z, s * pose.cases.roll));
    for (const n of NUMBERS) {
      const [leg, shin, foot] = [`leg${n}.${S}`, `shin${n}.${S}`, `foot${n}.${S}`] as const,
        from = V(leg).applyQuaternion(q.body).add(at),
        p = pose[`foot${n}${S}`],
        to = new Vector3(J[foot].world[0] + s * p.x, J[foot].world[1] + p.y, J[foot].world[2] + p.z),
        // Two bones and the line from hip to foot are a triangle. The knee is its corner, and it points up.
        [l1, l2] = [V(shin).length(), V(foot).length()],
        line = to.clone().sub(from),
        d = Math.min(line.length(), (l1 + l2) * 0.9995),
        side = sideOf(from, to),
        A = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))),
        first = line.clone().normalize().applyAxisAngle(side, -A),
        second = line.clone().setLength(d).addScaledVector(first, -l1),
        was = sideOf(new Vector3(...J[leg].world), new Vector3(...J[foot].world)),
        upper = frame(first, side).multiply(frame(V(shin), was).invert()),
        lower = frame(second, side).multiply(frame(V(foot), was).invert());
      q[leg] = q.body.clone().invert().multiply(upper);
      q[shin] = upper.clone().invert().multiply(lower);
    }
  }
  return { q, at: { body: at } };
}

const keyed = keysOf(READY),
  now = (d: DeepPartial<BugPose>) => keyed([[0, d], [1, d]])(0), // prettier-ignore
  WALK = { time: 0.8, stride: 20, on: 0.6 },
  /** The door is open. The heart beats under it. */
  OPEN = { open: 82, lift: 14, roll: 16 },
  /** All feet a bit, by one rule. */
  spread = (x: number, z = 0) => feet((n) => ({ x, z: n < 3 ? z : -z }));
const MOVES: Record<string, BodyMove<BugPose>> = {
  idle: {
    group: "Move",
    what: "Stands low, breathes with its belly, and feels about with one front foot, then with the other.",
    time: 2.4,
    loop: true,
    pose: (t) => {
      const p = t / 2.4,
        tap = (at: number) => Math.max(0, wave(p + at)) ** 2;
      return now({
        body: { y: wave(p * 2) * 0.8 - 0.8 },
        head: { turn: wave(p) * 9, lean: wave(p * 2) * 2 },
        fangs: 5 + wave(p * 2 + 0.2) * 5,
        belly: { lift: 2 + wave(p * 2 + 0.1) * 3, swing: wave(p + 0.3) * 4 },
        foot1L: { y: tap(0) * 7, z: tap(0) * 4 },
        foot1R: { y: tap(0.5) * 7, z: tap(0.5) * 4 },
      });
    },
  },
  walk: {
    group: "Move",
    what: "Four feet stand while the other four go ahead.",
    time: WALK.time,
    loop: true,
    speed: WALK.stride / (WALK.on * WALK.time),
    pose: (t) => {
      const p = t / WALK.time;
      return {
        ...READY,
        body: { ...READY.body, y: wave(p * 2) * 1, tilt: wave(p) * 2.5, turn: wave(p + 0.25) * 3 },
        head: { ...still, turn: -wave(p + 0.25) * 4, lean: 3 },
        fangs: 6 + wave(p * 2) * 6,
        belly: { lift: 3 + wave(p * 2 + 0.2) * 2.5, swing: wave(p + 0.1) * 7 },
        // Neighbours take turns. Each pair a little after the one behind it: it runs through the legs like a wave.
        ...feet((n, left) => {
          const { y, z } = step(p + (left === n % 2 > 0 ? 0 : 0.5) - n * 0.03, WALK.stride, 9, WALK.on);
          return { y, z };
        }),
      };
    },
  },
  bite: {
    group: "Attack",
    what: "Rears up on six legs with open jaws, then falls on the enemy and shuts them.",
    time: 1.2,
    hit: 0.5,
    strikes: ["head"],
    danger: [0.45, 0.55],
    free: 0.9,
    pose: keyed([
      [0, {}],
      [0.3, { body: { y: 5, z: -7, lean: -20 }, head: { lean: -8 }, fangs: 38, belly: { lift: -10 }, foot1L: { y: 22, z: 8, x: 2 }, foot1R: { y: 22, z: 8, x: 2 } }, "lift"], // prettier-ignore
      [0.5, { body: { y: -4, z: 13, lean: 9 }, head: { lean: 10 }, fangs: 2, belly: { lift: 14 }, foot1L: { z: 9 }, foot1R: { z: 9 } }, "in"],
      [
        0.65,
        { body: { y: -4, z: 10, lean: 5 }, head: { lean: 4, turn: 9 }, fangs: 0, belly: { lift: 5 }, foot1L: { z: 9 }, foot1R: { z: 9 } },
        "out",
      ],
      [0.9, { body: { y: -2, z: 4 }, head: { turn: -6 }, fangs: 12, foot1L: { z: 5, y: 3 }, foot1R: { z: 5 } }],
      [1.2, {}],
    ]),
  },
  hatch: {
    group: "Skill",
    what: "Lifts its belly and pumps. This is when small ones come out.",
    time: 0.8,
    loop: true,
    pose: (t) => {
      const p = t / 0.8;
      return now({
        body: { y: -3 - wave(p * 2) * 1.5, lean: 7, z: 2 },
        head: { lean: -6 },
        fangs: 16 + wave(p * 2) * 8,
        belly: { lift: 20 + wave(p * 2) * 9, swing: wave(p) * 6 },
        cases: { open: 10 + wave(p * 2) * 7, lift: 5 + wave(p * 2) * 5, roll: 4 },
        ...spread(2, 1),
      });
    },
  },
  unfold: {
    group: "Skill",
    what: "Sinks down and throws its wing cases open. Backwards it shuts them.",
    time: 0.5,
    pose: keyed([
      [0, {}],
      [0.14, { body: { y: -4 }, belly: { lift: -5 }, head: { lean: 8 }, cases: { open: -1 } }, "out"],
      [
        0.34,
        { body: { y: 2, lean: -5 }, belly: { lift: 12 }, head: { lean: -14 }, fangs: 34, cases: { open: 96, lift: 24, roll: 24 }, ...spread(3, 2) },
        "out",
      ],
      [0.5, { body: { y: -3 }, belly: { lift: 5 }, head: { lean: 2 }, fangs: 20, cases: OPEN, ...spread(4, 2) }],
    ]),
  },
  open: {
    group: "Skill",
    what: "Out of breath, with its back open: now it can be hurt.",
    time: 1.2,
    loop: true,
    pose: (t) => {
      const p = t / 1.2,
        beat = wave(p * 2);
      return now({
        body: { y: -3 + beat * 0.9 },
        head: { lean: 2 + beat * 3, turn: wave(p) * 6 },
        fangs: 20 + beat * 6,
        belly: { lift: 5 + beat * 3 },
        cases: { open: OPEN.open + beat * 3, lift: OPEN.lift + wave(p * 2 + 0.15) * 4, roll: OPEN.roll },
        ...spread(4, 2),
      });
    },
  },
  flinch: {
    group: "React",
    what: "Takes a hit in its open back.",
    time: 0.5,
    pose: keyed([
      [0, { body: { y: -3 }, belly: { lift: 5 }, head: { lean: 2 }, fangs: 20, cases: OPEN, ...spread(4, 2) }],
      [0.08, { body: { y: -8, z: -5, tilt: 7 }, belly: { lift: -6, swing: 10 }, head: { lean: -16, turn: 14 }, fangs: 42, cases: { open: 98, lift: 4, roll: 28 }, ...spread(7, 3) }, "out"], // prettier-ignore
      [0.24, { body: { y: -1, z: -2, tilt: -3 }, belly: { lift: 12, swing: -4 }, head: { lean: 6, turn: -6 }, fangs: 8, cases: { open: 74, lift: 20, roll: 10 }, ...spread(5, 2) }], // prettier-ignore
      [0.5, { body: { y: -3 }, belly: { lift: 5 }, head: { lean: 2 }, fangs: 20, cases: OPEN, ...spread(4, 2) }],
    ]),
  },
  collapse: {
    group: "React",
    what: "Rears up, falls on its belly, and its legs curl in.",
    time: 1.1,
    pose: keyed([
      [0, { body: { y: -3 }, cases: OPEN, fangs: 20, ...spread(4, 2) }],
      [0.24, { body: { y: 9, lean: -16, tilt: 8 }, belly: { lift: 16 }, head: { lean: -20, turn: 12 }, fangs: 44, cases: { open: 100, lift: 30, roll: 30 }, ...spread(-3) }, "out"], // prettier-ignore
      [0.52, { body: { y: -13, lean: 4, tilt: -3 }, belly: { lift: 3 }, head: { lean: 14, turn: 10 }, fangs: 26, cases: { open: 50, lift: 6, roll: 8 }, ...spread(9, 4) }, "in"], // prettier-ignore
      [0.66, { body: { y: -11, lean: 2, tilt: -4 }, belly: { lift: 7 }, head: { lean: 8, turn: 12 }, fangs: 22, cases: { open: 58, lift: 14, roll: 14 }, ...spread(5, 2) }, "out"], // prettier-ignore
      [1.1, { body: { y: -13, lean: 3, tilt: -4 }, belly: { lift: 2 }, head: { lean: 13, turn: 13 }, fangs: 12, cases: { open: 54, lift: 8, roll: 10 }, ...feet((n) => ({ x: -9, y: n % 2 ? 1 : 4, z: n < 3 ? -5 : 3 })), foot4L: { x: -4, y: 4, z: -2 }, foot4R: { x: -4, y: 4, z: -2 } }], // prettier-ignore
    ]),
  },
};

export const BUG: Body<BugPose, BugBone> = {
  name: "bug",
  joints: BUG_JOINTS,
  frame: [
    { name: "core", bone: "body", shape: "box", size: [16, 8, 24], pos: [0, -1, -1], chamfer: 2, color: "frame" },
    { name: "neck", bone: "head", shape: "box", size: [9, 8, 9], pos: [0, 0, -2], color: "frame" },
    { name: "stem", bone: "belly", shape: "box", size: [11, 9, 12], pos: [0, -1, 0], color: "frame" },
    ...NUMBERS.flatMap((n) => [
      { name: `hip${n}`, bone: `leg${n}.L`, shape: "box", size: [5, 5, 5], color: "frame" } as const,
      { name: `knee${n}`, bone: `shin${n}.L`, shape: "box", size: [4, 4, 4], color: "frame" } as const,
    ]),
  ],
  solve,
  moves: MOVES,
  rub: {
    group: (b) => {
      const leg = /^(?:leg|shin|foot)(\d)\.(.)/.exec(b);
      if (leg) return b.startsWith("leg") ? null : `leg${leg[1]}${leg[2]}`;
      return b.startsWith("case") ? "cases" : b === "body" || b === "root" ? null : b.startsWith("fang") ? "head" : b;
    },
    pairs: [
      ...SIDES.flatMap(([S]) => [
        ["leg1", "leg2"],
        ["leg2", "leg3"],
        ["leg3", "leg4"],
        ["leg1", "head"],
        ["leg4", "belly"],
        ["leg3", "belly"],
      ].map(([a, b]) => [`${a}${S}`, b!.startsWith("leg") ? `${b}${S}` : b!] as const)), // prettier-ignore
      ["cases", "head"],
    ],
  },
  feet: NUMBERS.flatMap((n) => SIDES.map(([S]) => `foot${n}.${S}` as const)),
  sole: SOLE,
  regions: {
    head: { bones: ["head", "fang.L", "fang.R"], hp: 60 },
    body: { bones: ["body"], hp: 100 },
    belly: { bones: ["belly"], hp: 90, carries: ["case.L", "case.R"] },
    "case.L": { bones: ["case.L"], hp: 50 },
    ...Object.fromEntries(NUMBERS.map((n) => [`leg${n}.L`, { bones: [`leg${n}.L`, `shin${n}.L`, `foot${n}.L`] as const, hp: 30 }])),
  },
  start: [
    { name: "shield", bone: "body", shape: "box", size: [26, 15, 26], pos: [0, 2, 0], chamfer: 4, color: "main" },
    { name: "head", bone: "head", shape: "box", size: [20, 13, 15], pos: [0, 0, 7], chamfer: 3, color: "second" },
    { name: "eye", bone: "head", shape: "box", size: [4, 4, 2], pos: [5, 2, 14.5], mirror: true, color: "eye" },
    { name: "fang", bone: "fang.L", shape: "box", size: [3, 3, 12], pos: [-1, 0, 6], color: "accent" },
    { name: "belly", bone: "belly", shape: "box", size: [30, 20, 36], pos: [0, 0, -20], chamfer: 5, color: "second" },
    { name: "case", bone: "case.L", shape: "box", size: [16, 3, 36], pos: [6, 0, -18], chamfer: 1, color: "main" },
    ...NUMBERS.flatMap((n) => {
      // Each block lies along its bone.
      const way = LEGS[n - 1]!.way,
        [dx, dy, dz] = J[`shin${n}.L`].local,
        [ex, ey, ez] = J[`foot${n}.L`].local,
        up = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI,
        down = (Math.atan2(ey, Math.hypot(ex, ez)) * 180) / Math.PI;
      return [
        { name: `thigh${n}`, bone: `leg${n}.L`, shape: "box", size: [Math.hypot(dx, dy, dz) - 2, 6, 6], pos: [dx / 2, dy / 2, dz / 2], rot: [0, -way, up], chamfer: 1, color: "second" } as const, // prettier-ignore
        { name: `shin${n}`, bone: `shin${n}.L`, shape: "box", size: [Math.hypot(ex, ey, ez) - 4, 5, 5], pos: [ex / 2, ey / 2, ez / 2], rot: [0, -way, down], chamfer: 1, color: "main" } as const, // prettier-ignore
        { name: `claw${n}`, bone: `foot${n}.L`, shape: "box", size: [6, 6, 6], pos: [0, -1, 0], chamfer: 1, color: "accent" } as const,
      ];
    }),
  ],
};
