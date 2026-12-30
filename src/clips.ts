// The moves every mech shares. Written once for the shared skeleton: a mech plays each one that fits what it carries (`needs`).
import { type Carry, EASE, FPS, type Foot, type Key, type Kind, type Pose, type PoseChange, READY, change, keyed, mirrored } from "./pose.ts";
import type { Hold } from "./types.ts";

/** What a move needs him to carry: something of this kind in a hand, or a launcher, which is any gun that is not in a hand. */
export type Need = Hold | "launcher";
export const GROUPS = ["Move", "Attack", "React"] as const;
export interface SharedClip {
  /** Where a menu puts it, and one line for people. */
  group: (typeof GROUPS)[number];
  what: string;
  /** One of these is enough. Without it, every mech can do it. */
  needs?: readonly Need[];
  time: number;
  loop?: boolean;
  /** Ground speed in u/s at which the feet do not slide. */
  speed?: number;
  /** The second at which a blow lands, and from when to when it hurts. */
  hit?: number;
  danger?: readonly [from: number, to: number];
  /** The seconds at which a gun fires. */
  shots?: readonly number[];
  /** From this second on the next move may start: most of the weight is back. */
  free?: number;
  /** It goes to one side of the world, so a weapon in the left hand does not turn it round. */
  sideways?: boolean;
  /** Drawn for a weapon in the right hand. For one in the left hand it is mirrored. */
  pose: (t: number) => Pose;
  /** Its own version for a weapon in both hands, where swapping the arms is not enough. */
  both?: Partial<Record<Kind, (t: number) => Pose>>;
}
/** A two-handed cut: wound up to the right, through the front at 0.36, out to the left. The carry at the three key moments, and how far the body has turned (to its left) at the hit so that the edge is in front. */
type Cut = Record<"back" | "front" | "through", Partial<Carry>> & { body: number };
// Found by search: every two-handed weapon on every mech, scored by the checker (reach, clashes, floor), starting from drawn poses.
const CUTS: Record<"pole" | "hilt", Cut> = {
  pole: {
    back: { x: -1, y: 1, z: 1, turn: -33, pitch: 26, roll: 30 },
    front: { x: 2.5, y: 5.3, z: 1.5, turn: 2, pitch: -27, roll: 74 },
    through: { x: -1.7, y: 4.5, z: 4, turn: 25, pitch: -23, roll: 80 },
    body: -34,
  },
  hilt: {
    back: { x: 0, y: 8.4, z: -0.6, turn: -48, pitch: 18 },
    front: { x: -0.5, y: 4.8, z: 1.3, turn: -1, pitch: -48, roll: 40 },
    through: { x: -0.9, y: 5, z: 0, turn: 6, pitch: -44, roll: 60 },
    body: 20,
  },
};
/** Two changes on top of each other. */
const plus = (a: PoseChange, b: PoseChange): PoseChange => {
  const out: Record<string, unknown> = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = typeof v === "object" ? { ...(out[k] as object), ...v } : v;
  return out as PoseChange;
};
/** The body turned (degrees, to its left) and leaning ahead, with the face still on the enemy. */
const facing = (turn: number, lean = 6): PoseChange => ({
  hips: { turn: turn * 0.45, lean },
  chest: { turn: turn * 0.55, lean: lean * 0.6 },
  head: { turn: -turn * 0.85, lean: -lean },
});
type Arms = Pick<PoseChange, "armL" | "armR" | "carry">;
/** One moment of a blow: how far the body is turned, and what the arms do. */
type Blow = [turn: number, arms: Arms];

/** Drawn back, a long step ahead, held out so that the eye can read it. */
const thrust = (back: Blow, hit: Blow, home: Arms) => {
  const out = plus(facing(hit[0], 12), { hips: { y: -9, z: 8 }, footL: { z: 16 }, footR: { z: -10, pitch: 24 }, wings: 1, ...hit[1] });
  return keyed([
    [0, {}],
    [0.22, plus(facing(back[0], 2), { hips: { y: -7, z: -3 }, footL: { z: 6 }, footR: { z: -10 }, wings: 0.5, ...back[1] })],
    [0.32, out, "in"],
    [0.44, out],
    [0.6, plus(facing(hit[0] * 0.4, 5), { hips: { y: -6 }, footL: { z: 9 }, ...home })],
    [0.8, {}],
  ]);
};
/** Low on both feet, from his left to his right: the way back after `slash`. */
const sweep = (back: Blow, hit: Blow, end: Blow, home: Arms) =>
  keyed([
    [0, {}],
    [0.2, plus(facing(back[0], 8), { hips: { y: -8 }, footL: { z: 9 }, footR: { z: -9 }, wings: 0.7, ...back[1] })],
    [0.32, plus(facing(hit[0], 10), { hips: { y: -9, z: 3 }, footL: { z: 9 }, footR: { z: -9 }, wings: 1, ...hit[1] }), "in"],
    [0.44, plus(facing(end[0], 8), { hips: { y: -8, z: 2 }, footL: { z: 11 }, footR: { z: -9 }, wings: 0.8, ...end[1] }), "out"],
    [0.62, plus(facing(end[0] * 0.3, 5), { hips: { y: -6 }, ...home })],
    [0.85, {}],
  ]);
/** Slow on purpose: up, a breath, and down in front of him. It stops level, never in the floor. */
const chop = (up: Blow, hit: Blow, home: Arms) => {
  const high = plus(facing(up[0], -6), { hips: { y: -2, z: -2 }, footL: { z: 7 }, footR: { z: -8, pitch: 8 }, wings: 0.8, ...up[1] }),
    low = plus(facing(hit[0], 14), { hips: { y: -9, z: 5 }, footL: { z: 14 }, footR: { z: -11, pitch: 18 }, wings: 1, ...hit[1] });
  return keyed([
    [0, {}],
    [0.34, high],
    [0.42, high],
    [0.52, low, "in"],
    [0.72, plus(low, { hips: { y: -10 } }), "out"], // the weight sinks in
    [0.9, plus(facing(hit[0] * 0.4, 6), { hips: { y: -7 }, footL: { z: 9 }, ...home })],
    [1.15, {}],
  ]);
};
/** Seconds. A shot must sit on a frame, and the kick wait one more: a file keeps only the frames, and a game blends between them. */
const frame = (n: number) => +(n / FPS).toFixed(3);
/** Three quick shots. */
const BURST = [8, 12, 16];
const burst = (aim: PoseChange, kick: PoseChange) =>
  keyed([
    [0, {}],
    [0.2, aim, "back"],
    ...BURST.flatMap((n): Key[] => [
      [frame(n), aim],
      [frame(n + 1), aim],
      [frame(n + 2), kick, "out"],
    ]),
    [0.68, aim],
    [1, {}],
  ]);
/** A low hop to his left. The game moves him; the hop hides that the feet slide. */
const dodge = keyed([
  [0, {}],
  [0.08, { hips: { y: -6, x: -2, lean: 8, tilt: 6 }, armL: { out: 40 }, armR: { out: 38 }, carry: { y: 3 } }],
  [
    0.2,
    {
      hips: { y: -3, x: 3, lean: 10, tilt: -16 },
      chest: { tilt: -6 },
      head: { tilt: 2, lean: -8 },
      armL: { fwd: -10, out: 40, bend: 60 },
      armR: { fwd: 6, out: 38, bend: 34 },
      carry: { y: 6, z: 1 },
      footL: { x: 17, y: 7, z: 2, pitch: 14 },
      footR: { x: 9, y: 6, z: -6, pitch: 34 },
      wings: 1,
    },
    "out",
  ],
  [
    0.34,
    {
      hips: { y: -8, x: 1, lean: 10, tilt: 4 },
      head: { lean: -10 },
      footL: { x: 16 },
      footR: { x: 15 },
      armL: { out: 40 },
      armR: { out: 40 },
      carry: { y: 4 },
      wings: 0.7,
    },
    "in",
  ],
  [0.5, {}],
]);
const swing = ({ back, front, through, body }: Cut) =>
  keyed([
    [0, {}],
    [
      0.26,
      {
        hips: { y: -4, turn: -22, lean: -3 },
        chest: { turn: -34, lean: -5 },
        head: { turn: 48 },
        carry: back,
        footL: { z: 6 },
        footR: { z: -9 },
        wings: 0.7,
      },
    ],
    [
      0.36,
      {
        hips: { y: -8, z: 5, turn: body * 0.45, lean: 10 },
        chest: { turn: body * 0.55, lean: 10 },
        head: { turn: -body * 0.8, lean: -10 },
        carry: front,
        footL: { z: 13 },
        footR: { z: -11, pitch: 14 },
        wings: 1,
      },
      "in",
    ],
    [
      0.5,
      {
        hips: { y: -9, z: 5, turn: 22, lean: 13 },
        chest: { turn: 34, lean: 14 },
        head: { turn: -44, lean: -12 },
        carry: through,
        footL: { z: 13 },
        footR: { z: -11, pitch: 18 },
        wings: 0.8,
      },
      "out",
    ],
    [0.68, { hips: { y: -6, turn: 6 }, chest: { turn: 10 }, head: { turn: -10 }, footL: { z: 8 } }],
    [0.9, {}],
  ]);
const sin = (p: number) => Math.sin(p * Math.PI * 2),
  cos = (p: number) => Math.cos(p * Math.PI * 2);

/** One foot of a gait at phase p: on the floor for `down` of the cycle, moving back at a constant speed, then swinging through. */
function step(p: number, { stride, down, lift, x = 11, yaw = 8 }: { stride: number; down: number; lift: number; x?: number; yaw?: number }): Foot {
  p = ((p % 1) + 1) % 1;
  if (p < down) {
    const k = p / down;
    return { x, yaw, y: 0, z: stride * (0.5 - k), pitch: k < 0.18 ? -14 * (1 - k / 0.18) : k > 0.7 ? 26 * ((k - 0.7) / 0.3) : 0 };
  }
  const k = (p - down) / (1 - down),
    s = EASE.smooth(k);
  return { x, yaw, y: lift * Math.sin(Math.PI * k), z: stride * (s - 0.5), pitch: 26 + (-14 - 26) * k + 20 * Math.sin(Math.PI * k) };
}

const pose = (d: PoseChange) => change(READY, d);
export const CLIPS: Record<string, SharedClip> = {
  idle: {
    group: "Move",
    what: "Stands ready and breathes.",
    time: 2.4,
    loop: true,
    pose: (t) => {
      const b = sin(t / 2.4),
        late = sin(t / 2.4 - 0.12);
      return pose({
        hips: { y: -4.4 + b * 0.6 },
        chest: { lean: 3 - b * 1.4 },
        head: { lean: -4 + late * 1.6, turn: sin(t / 2.4 - 0.2) * 3 },
        armL: { out: 24 + late * 2.5, bend: 38 + late * 3 },
        armR: { out: 24 + late * 2.5, bend: 38 + late * 3 },
        carry: { y: late * 0.5, pitch: late * 1.5 },
        wings: 0.2 + late * 0.08,
      });
    },
  },

  walk: {
    group: "Move",
    what: "A heavy walk.",
    time: 0.96,
    loop: true,
    speed: 24 / (0.96 * 0.6),
    pose: (t) => {
      const p = t / 0.96,
        g = { stride: 24, down: 0.6, lift: 6 };
      return pose({
        hips: { x: -sin(p + 0.05) * -1.6, y: -5 - cos(p * 2 + 0.1) * 0.9, lean: 5, turn: -cos(p) * 7, tilt: sin(p) * 3 },
        chest: { lean: 3, turn: cos(p) * 13, tilt: -sin(p) * 2 },
        head: { lean: -5, turn: -cos(p) * 5 },
        footL: step(p, g),
        footR: step(p + 0.5, g),
        armL: { fwd: -cos(p) * 26 + 4, out: 20, bend: 32 - cos(p) * 10 },
        armR: { fwd: cos(p) * 15 + 8, out: 26, bend: 48 + cos(p) * 6 },
        carry: { x: cos(p) * 0.6, y: cos(p * 2) * 0.6, turn: -cos(p) * 3 },
      });
    },
  }, // steadier than the left: it carries the weapon

  run: {
    group: "Move",
    what: "Leans in and runs.",
    time: 0.6,
    loop: true,
    speed: 32 / (0.6 * 0.36),
    pose: (t) => {
      const p = t / 0.6,
        g = { stride: 32, down: 0.36, lift: 10, x: 9, yaw: 5 };
      return pose({
        hips: { y: -4.5 - cos((p - 0.18) * 2) * 2.6, z: 2, lean: 14, turn: -cos(p) * 10, tilt: sin(p) * 3 },
        chest: { lean: 8, turn: cos(p) * 20 },
        head: { lean: -18, turn: -cos(p) * 9 },
        footL: step(p, g),
        footR: step(p + 0.5, g),
        wings: 0.45,
        armL: { fwd: -cos(p) * 48 + 2, out: 20, bend: 72 },
        armR: { fwd: cos(p) * 28 - 4, out: 36, bend: 62 },
        carry: { x: cos(p) * 1.6, y: 6.5 + cos(p * 2) * 1, z: 2.5, turn: -cos(p) * 10, pitch: 10 },
      });
    },
  },

  // Thruster glide just above the floor. Move the mech as fast as you like: no foot touches.
  boost: {
    group: "Move",
    what: "Slides over the ground on its engines.",
    time: 1.2,
    loop: true,
    pose: (t) => {
      const b = sin(t / 1.2),
        c = sin(t / 0.6);
      return pose({
        hips: { y: 4 + b * 1.2, lean: 24, tilt: b * 2 },
        chest: { lean: 8 },
        head: { lean: -17 },
        wings: 1 + c * 0.04,
        footL: { x: 11, y: 9 + b * 1.2, z: -6, pitch: 34 },
        footR: { x: 11, y: 6 + b * 1.2, z: -13, pitch: 44 },
        armL: { fwd: -22 + c, out: 34, bend: 28 },
        armR: { fwd: -14 + c, out: 30, bend: 40 },
      });
    },
  },

  jump: {
    group: "Move",
    what: "Up and down on the spot. The game moves him.",
    time: 1.2,
    pose: keyed([
      [0, {}],
      [
        0.18,
        {
          hips: { y: -11, lean: 16 },
          chest: { lean: 10 },
          head: { lean: -20 },
          armL: { fwd: -38, bend: 20 },
          armR: { fwd: -6, out: 44, bend: 66 },
          carry: { y: 2, z: 1 },
        },
      ],
      [
        0.34,
        {
          hips: { y: 10, lean: 2 },
          chest: { lean: -4 },
          footL: { y: 9, z: 1, pitch: 42 },
          footR: { y: 6, z: -6, pitch: 50 },
          armL: { fwd: 30, out: 40 },
          armR: { fwd: 30, out: 40 },
          wings: 1,
        },
        "out",
      ],
      [
        0.6,
        {
          hips: { y: 22, lean: 8 },
          chest: { lean: 6 },
          footL: { y: 27, z: 9, pitch: 12 },
          footR: { y: 20, z: -8, pitch: 36 },
          armL: { out: 58, bend: 40 },
          armR: { out: 58, bend: 40 },
          wings: 1,
        },
        "out",
      ],
      [0.86, { hips: { y: 0 }, footL: { y: 0.5, pitch: 10 }, footR: { y: 0.5, pitch: 10 }, armL: { out: 62 }, armR: { out: 62 }, wings: 0.8 }, "in"],
      [
        0.95,
        { hips: { y: -11, lean: 14 }, chest: { lean: 12 }, head: { lean: -16 }, armL: { out: 40, bend: 20 }, armR: { out: 42, bend: 56 } },
        "out",
      ],
      [1.2, {}],
    ]),
  },

  "dodge-left": { group: "Move", what: "A quick hop to his left.", time: 0.5, free: 0.36, sideways: true, pose: dodge },
  "dodge-right": { group: "Move", what: "A quick hop to his right.", time: 0.5, free: 0.36, sideways: true, pose: (t) => mirrored(dodge(t)) },

  slash: {
    group: "Attack",
    what: "A cut from above, from his right to his left.",
    needs: ["blade", "staff"],
    time: 0.9,
    hit: 0.36,
    danger: [0.32, 0.42],
    free: 0.5,
    pose: keyed([
      [0, {}],
      [
        0.13,
        { hips: { y: -6, turn: -10 }, chest: { turn: -18 }, head: { turn: 20 }, armR: { fwd: 62, out: 62, bend: 40 }, armL: { fwd: 20, bend: 50 } },
        "linear",
      ],
      [
        0.26,
        {
          hips: { y: -4, turn: -16, lean: -4 },
          chest: { turn: -30, lean: -6 },
          head: { turn: 36 },
          armR: { fwd: 150, out: 40, bend: 50 },
          armL: { fwd: 34, out: 30, bend: 60 },
          footR: { z: -9 },
          wings: 0.7,
        },
      ],
      [
        0.36,
        {
          hips: { y: -8, z: 5, turn: 14, lean: 14 },
          chest: { turn: 26, lean: 14 },
          head: { turn: -30, lean: -10 },
          armR: { fwd: 72, in: 20, out: 6, bend: 6, wrist: 50 },
          armL: { fwd: -30, out: 34 },
          footL: { z: 13 },
          footR: { z: -11, pitch: 16 },
          wings: 1,
        },
        "in",
      ],
      [
        0.5,
        {
          hips: { y: -9, z: 5, turn: 18, lean: 16 },
          chest: { turn: 32, lean: 18 },
          head: { turn: -34, lean: -12 },
          armR: { fwd: 58, in: 28, out: 6, bend: 8, wrist: 50 },
          armL: { fwd: -34, out: 36 },
          footL: { z: 13 },
          footR: { z: -11, pitch: 18 },
          wings: 0.8,
        },
        "out",
      ],
      [0.68, { hips: { y: -6 }, chest: { turn: 8 }, armR: { fwd: 34, out: 34, bend: 40 }, footL: { z: 8 } }],
      [0.9, {}],
    ]),
    // With both hands the arms hardly move on the body: the hips and chest wind up and throw the weapon round.
    both: {
      pole: swing(CUTS.pole),
      hilt: swing(CUTS.hilt),
    },
  },

  sweep: {
    group: "Attack",
    what: "A flat cut back, from his left to his right. Goes well after slash.",
    needs: ["blade"],
    time: 0.85,
    hit: 0.32,
    danger: [0.28, 0.38],
    free: 0.48,
    pose: sweep(
      [44, { armR: { fwd: 66, in: 26, out: 4, bend: 24, wrist: 74 }, armL: { fwd: -14, out: 48 } }],
      [-8, { armR: { fwd: 70, in: 4, out: 10, bend: 8, wrist: 60 }, armL: { fwd: 10, out: 34 } }],
      [-48, { armR: { fwd: 60, in: -30, out: 24, bend: 10, wrist: 56 }, armL: { fwd: 26, out: 30 } }],
      { armR: { fwd: 30, out: 34, bend: 40, wrist: 20 } },
    ),
    both: {
      pole: sweep(
        [36, { carry: { y: 6.2, z: 3.6, turn: 7.4, pitch: -25, roll: -96 } }],
        [-52, { carry: { x: 0.5, y: 5.1, z: -3.9, turn: -12, pitch: -22, roll: -63 } }],
        [-97, { carry: { y: 3.3, z: -0.3, turn: -25, pitch: -35, roll: -66 } }],
        { carry: { y: 2 } },
      ),
      hilt: sweep(
        [70, { carry: { x: -2, y: 1.9, z: -0.5, turn: 35.4, pitch: -32.6, roll: -105 } }],
        [-1, { carry: { x: -4, y: -2.8, z: 0.9, turn: 15, pitch: -37, roll: -66 } }],
        [-48, { carry: { x: -3.3, y: 5.9, z: -0.7, turn: -14, pitch: -38, roll: -52 } }],
        { carry: { y: 2 } },
      ),
    },
  },
  thrust: {
    group: "Attack",
    what: "A stab straight ahead with a long step. It reaches farthest.",
    needs: ["blade"],
    time: 0.8,
    hit: 0.32,
    danger: [0.31, 0.44],
    free: 0.5,
    pose: thrust(
      [-40, { armR: { fwd: -22, out: 26, bend: 92, wrist: 64 }, armL: { fwd: 40, out: 20, bend: 50 } }],
      [38, { armR: { fwd: 84, in: -30, out: 4, bend: 6, wrist: 71 }, armL: { fwd: -30, out: 34 } }],
      { armR: { fwd: 30, out: 26, bend: 60, wrist: 40 } },
    ),
    // The shoulder of the fist that is ahead leads, or that fist cannot reach.
    both: {
      pole: thrust([-60, { carry: { x: -11.8, y: 0.1, z: -4.4, aim: 1 } }], [-30, { carry: { x: 9.4, y: -1.9, z: 0.7, aim: 1 } }], {
        carry: { y: 4, z: 2 },
      }),
      hilt: thrust([12, { carry: { x: -5.7, y: -2.5, z: -1.1, aim: 1 } }], [9, { carry: { x: -4.8, y: 3.2, z: 1.9, aim: 1 } }], {
        carry: { y: 4, z: 2 },
      }),
    },
  },
  chop: {
    group: "Attack",
    what: "Slow and heavy, from high above. For big enemies.",
    needs: ["blade", "staff"],
    time: 1.15,
    hit: 0.52,
    danger: [0.48, 0.58],
    free: 0.8,
    pose: chop(
      [-14, { armR: { fwd: 165, out: 34, bend: 20, wrist: 10 }, armL: { fwd: 40, out: 24, bend: 40 } }],
      [12, { armR: { fwd: 66, in: 12, out: 8, bend: 8, wrist: 56 }, armL: { fwd: -26, out: 34 } }],
      { armR: { fwd: 34, out: 30, bend: 44, wrist: 20 } },
    ),
    both: {
      pole: chop(
        [-53, { carry: { x: 2.4, y: 6, z: 2.3, turn: -15, pitch: 40, roll: 13 } }],
        [-48, { carry: { x: 3.8, y: -0.7, z: 4.1, turn: -3, pitch: -22, roll: 20 } }],
        { carry: { y: 3 } },
      ),
      hilt: chop(
        [15, { carry: { x: 1, y: 12.5, z: 2.6, turn: 14.5, pitch: 37 } }],
        [24, { carry: { x: 1.6, y: 1.9, z: -0.3, turn: 7.5, pitch: -35.5, roll: -4 } }],
        { carry: { y: 3 } },
      ),
    },
  },

  // Level the right arm, fire once, ride the recoil.
  shoot: {
    group: "Attack",
    what: "Takes aim, fires once, rides the kick.",
    needs: ["gun"],
    time: 0.8,
    shots: [frame(8)],
    free: 0.5,
    pose: (() => {
      const aim: PoseChange = {
        hips: { turn: 10, y: -5.5 },
        chest: { turn: 14, lean: 2 },
        head: { turn: -22 },
        armR: { fwd: 92, in: -24, out: 0, bend: 3 },
        armL: { fwd: 20, out: 26, bend: 62 },
        footL: { z: 7 },
        footR: { z: -7 },
      };
      const kick: PoseChange = {
        ...aim,
        hips: { turn: 6, y: -6, z: -2.5, lean: -4 },
        chest: { turn: 6, lean: -5 },
        armR: { fwd: 100, in: -18, bend: 26 },
      };
      return keyed([
        [0, {}],
        [0.2, aim, "back"],
        [frame(9), aim],
        [frame(10), kick, "out"],
        [0.5, aim],
        [0.8, {}],
      ]);
    })(),
    // Side on, so that both hands reach: the far shoulder leads and the head looks along the barrel.
    both: {
      gun: (() => {
        const aim: PoseChange = {
          hips: { turn: -26, y: -6 },
          chest: { turn: -32, lean: 2 },
          head: { turn: 50, lean: -3 },
          carry: { y: 3, aim: 1 },
          footL: { x: 12, z: 9 },
          footR: { x: 14, z: -9, yaw: 40 },
        };
        const kick: PoseChange = {
          ...aim,
          hips: { turn: -30, y: -6.5, z: -3, lean: -5 },
          chest: { turn: -36, lean: -6 },
          carry: { y: 4, z: -2, aim: 1, kick: 14 },
        };
        return keyed([
          [0, {}],
          [0.2, aim, "back"],
          [frame(9), aim],
          [frame(10), kick, "out"],
          [0.5, aim],
          [0.8, {}],
        ]);
      })(),
    },
  },

  burst: {
    group: "Attack",
    what: "Three quick shots from a low stance.",
    needs: ["gun"],
    time: 1,
    shots: BURST.map(frame),
    free: 0.7,
    ...(() => {
      const low: PoseChange = {
          hips: { turn: 10, y: -6.5, lean: 6 },
          chest: { turn: 14, lean: 4 },
          head: { turn: -22, lean: -8 },
          armR: { fwd: 98, in: -24, out: 0, bend: 3 },
          armL: { fwd: 20, out: 26, bend: 62 },
          footL: { z: 9 },
          footR: { z: -9 },
        },
        side: PoseChange = {
          hips: { turn: -26, y: -7, lean: 5 },
          chest: { turn: -32, lean: 3 },
          head: { turn: 50, lean: -6 },
          carry: { y: 3, aim: 1 },
          footL: { x: 12, z: 10 },
          footR: { x: 14, z: -10, yaw: 40 },
        };
      return {
        pose: burst(low, plus(low, { hips: { z: -1.5, lean: 3 }, armR: { fwd: 104, bend: 12 } })),
        both: { gun: burst(side, plus(side, { hips: { z: -2, lean: 1 }, carry: { y: 3.4, z: -1.4, kick: 5 } })) },
      };
    })(),
  },
  launch: {
    group: "Attack",
    what: "Braces, and all that he carries on his body fires twice.",
    needs: ["launcher"],
    time: 1.3,
    shots: [0.4, 0.6],
    free: 0.95,
    pose: (() => {
      const brace: PoseChange = {
        hips: { y: -11, lean: 10 },
        chest: { lean: 4 },
        head: { lean: -10 },
        armL: { fwd: -6, out: 44, bend: 66 },
        armR: { fwd: 0, out: 56, bend: 58 },
        footL: { x: 16, z: 7 },
        footR: { x: 16, z: -7 },
        wings: 0.8,
      };
      const kick: PoseChange = { ...brace, hips: { y: -12.5, z: -3, lean: 0 }, chest: { lean: -6 }, head: { lean: -2 } };
      return keyed([
        [0, {}],
        [0.3, brace, "back"],
        [frame(13), brace],
        [0.5, kick, "out"],
        [0.6, brace],
        [frame(19), brace],
        [0.7, kick, "out"],
        [0.95, brace],
        [1.3, {}],
      ]);
    })(),
  },

  guard: {
    group: "React",
    what: "Behind the shield, or behind the weapon.",
    time: 1.6,
    loop: true,
    pose: (t) => {
      const b = sin(t / 1.6);
      return pose({
        hips: { y: -8 + b * 0.4, lean: 8, turn: -10 },
        chest: { lean: 6, turn: -12 },
        head: { lean: -10, turn: 20 },
        shield: 1,
        armL: { fwd: 58 + b, out: 14, twist: 60, bend: 72 },
        armR: { fwd: 0, out: 34, bend: 66 },
        carry: { y: 6 + b * 0.4, turn: 12, pitch: -14 },
        footL: { z: 9 },
        footR: { z: -9 },
      });
    },
  },

  hit: {
    group: "React",
    what: "Takes a blow.",
    time: 0.55,
    pose: keyed([
      [0, {}],
      [
        0.08,
        {
          hips: { y: -6, z: -5, lean: -12, turn: -10 },
          chest: { lean: -16, turn: -12 },
          head: { lean: 14, turn: 8, tilt: 10 },
          armL: { fwd: 32, out: 46, bend: 30 },
          armR: { fwd: 26, out: 50, bend: 26 },
          footL: { pitch: -12 },
          wings: 1, // the blow throws them open, and lifts a long cape off the floor
        },
        "out",
      ],
      [0.24, { hips: { y: -8, z: -4, lean: 8 }, chest: { lean: 10 }, head: { lean: 6 }, armL: { out: 30 }, armR: { out: 30 } }],
      [0.55, {}],
    ]),
  },

  // Power fails: down on one knee, head drops, arms go slack. Holds the last frame.
  shutdown: {
    group: "React",
    what: "The power fails: down on one knee. It holds the last frame.",
    time: 1.6,
    pose: (() => {
      const knee: PoseChange = {
        hips: { y: -15.5, lean: 10 },
        chest: { lean: 16 },
        head: { lean: 10 },
        footL: { x: 13, z: 12, yaw: 12 },
        footR: { x: 11, z: -12, pitch: 62, yaw: 2 },
        armL: { fwd: 14, out: 26, bend: 18 },
        armR: { fwd: 14, out: 62, bend: 40 },
        carry: { free: 1 },
        wings: 0,
      };
      return keyed([
        [0, {}],
        [0.25, { hips: { y: -5, lean: -4 }, chest: { lean: -6 }, head: { lean: -14 } }],
        [0.75, knee, "in"],
        [0.9, { ...knee, hips: { y: -14.6, lean: 11 }, chest: { lean: 18 } }, "out"],
        [1.25, { ...knee, chest: { lean: 24 }, head: { lean: 18, tilt: 6 } }],
        [1.6, { ...knee, chest: { lean: 24 }, head: { lean: 17, tilt: 6 } }],
      ]);
    })(),
  },

  victory: {
    group: "React",
    what: "Weapon up. It holds the last frame.",
    time: 2.0,
    pose: (() => {
      const up: PoseChange = {
        hips: { y: -3, lean: -3, turn: 10 },
        chest: { lean: -5, turn: 10 },
        head: { lean: -8, turn: -16 },
        armR: { fwd: 158, out: 34, bend: 14 },
        armL: { fwd: -8, out: 42, bend: 86, twist: 40 },
        carry: { free: 1 },
        footL: { x: 15 },
        footR: { x: 15 },
        wings: 1,
      };
      return keyed([
        [0, {}],
        [0.3, { hips: { y: -9, lean: 10 }, chest: { lean: 10 }, armR: { fwd: 26, out: 58, bend: 52 }, armL: { bend: 60 } }],
        [0.6, up, "back"],
        [1.1, { ...up, hips: { ...up.hips, y: -4 } }],
        [1.6, up],
        [2, up],
      ]);
    })(),
  },
};
