// The moves every mech shares. Written once for the shared skeleton: a mech plays each one that fits what it carries (`needs`).
import { type Carry, EASE, FPS, type Foot, type Key, type Kind, type Pose, type PoseChange, READY, change, keyed, mirrored } from "./pose.ts";
import type { Hold, Skill } from "./types.ts";

/** What a move needs him to carry: something of this kind in a hand, or a launcher, which is any gun that is not in a hand. */
export type Need = Hold | "launcher";
export const GROUPS = ["Move", "Attack", "Skill", "React"] as const;
/** The form that a move belongs to: "ship", "suitcase". Nothing, if it is a move of the robot or the creature itself. */
export const formOf = ({ group }: { group: string }) => ((GROUPS as readonly string[]).includes(group) ? undefined : group);
/** What a move does, and when. */
interface Beat {
  time: number;
  /** The second at which a blow lands, and from when to when it hurts. */
  hit?: number;
  danger?: readonly [from: number, to: number];
  /** The seconds at which his feet leave the ground, and come down again. */
  leap?: number;
  land?: number;
  /** The seconds at which a gun fires. */
  shots?: readonly number[];
  /** From this second on the next move may start: most of the weight is back. */
  free?: number;
  /** Drawn for a weapon in the right hand. For one in the left hand it is mirrored. */
  pose: (t: number) => Pose;
}
export interface SharedClip extends Beat {
  /** Where a menu puts it, and one line for people. */
  group: (typeof GROUPS)[number];
  what: string;
  /** One of these is enough. Without it, every mech can do it. */
  needs?: readonly Need[];
  loop?: boolean;
  /** Ground speed in u/s at which the feet do not slide. */
  speed?: number;
  /** It goes to one side of the world, so a weapon in the left hand does not turn it round. */
  sideways?: boolean;
  /** Its own version for a weapon in both hands: other arms, and a slower clock, because it is heavy. */
  both?: Partial<Record<Kind, Beat>>;
  /** He needs such a thing in each hand, and uses the two at once. */
  pair?: boolean;
}
/** A two-handed cut: wound up to the right, through the front, out to the left. The carry at the three key moments, and how far the body has turned (to its left) at the hit so that the edge is in front. */
type Cut = Record<"back" | "front" | "through", Partial<Carry>> & { body: number };
// Found by search: every two-handed weapon on every mech, scored by the checker (reach, clashes, floor), starting from drawn poses.
const CUTS: Record<"pole" | "hilt", Cut> = {
  pole: {
    back: { x: -1, y: 1, z: 1, turn: -33, pitch: 26, roll: 30 },
    front: { x: 3.5, y: 4.3, z: 2.5, turn: 2, pitch: -27, roll: 74 },
    through: { x: -1.4, y: 5, z: 4.4, turn: 25, pitch: -23, roll: 80 },
    body: -34,
  },
  hilt: {
    back: { x: 0, y: 8.4, z: -0.6, turn: -48, pitch: 18 },
    front: { x: -1.5, y: 3.8, z: 0.3, turn: 3, pitch: -44, roll: 44 },
    through: { x: -1.9, y: 5, z: 0.2, turn: 8, pitch: -44, roll: 60 },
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
  head: { turn: -turn * 0.85, lean: Math.max(-12, Math.min(8, -lean)) }, // farther, and a helmet cuts into its collar
});
type Arms = Pick<PoseChange, "armL" | "armR" | "carry">;
/** One moment of a blow: how far the body is turned, and what the arms do. */
type Blow = [turn: number, arms: Arms];

/** Seconds. A shot must sit on a frame, and the kick wait one more: a file keeps only the frames, and a game blends between them. */
const frame = (n: number) => +(n / FPS).toFixed(3);
/** When the beats of a blow come, in frames. A light weapon snaps. A heavy one is lifted slowly, hangs in the air, falls at once, and is slow to come back. */
interface Pace {
  /** He goes down to get under the weight. 0 for a light one. */
  gather: number;
  /** Wound up to here, almost still for the last frames, so that the eye can read it. */
  up: number;
  hit: number;
  /** All that weight has stopped. */
  sunk: number;
  /** He starts to pull it back. */
  rest: number;
  home: number;
  end: number;
  /** By how many frames the hips and the feet are ahead of the arms: the body throws the weapon. */
  lead: number;
}
interface Blows {
  up: PoseChange;
  hit: PoseChange;
  sunk: PoseChange;
  home: PoseChange;
  /** On the way up, to go round the head: at which frame, and how. */
  via?: Key;
  /** Degrees by which it springs back when it lands. */
  jolt?: number;
}
const UNDER: PoseChange = {
  hips: { y: -9, lean: 11 },
  chest: { lean: 6 },
  head: { lean: -9 },
  carry: { z: 1, pitch: -9 },
  footL: { z: 6 },
  footR: { z: -7 },
};
/** Every cut and stab is made of the same beats. */
function blow(p: Pace, { up, hit, sunk, home, via, jolt = 0 }: Blows): Beat {
  const drawn = keyed([
      [0, {}],
      ...(p.gather ? [[frame(p.gather), UNDER] as Key] : []),
      ...(via ? [via] : []),
      [frame(p.up), up, "lift"],
      [frame(p.hit), hit, "in"],
      [frame(p.sunk), sunk, "out"],
      [frame(p.rest), sunk],
      [frame(p.home), home],
      [frame(p.end), {}],
    ]),
    end = frame(p.end);
  return {
    time: end,
    hit: frame(p.hit),
    danger: [frame(p.hit - 1), frame(p.hit + 2)],
    free: frame(Math.round((p.rest + p.home) / 2)),
    pose: (t) => {
      // At both ends all of him is in the ready pose, so there nobody is ahead.
      const ahead = (n: number) => drawn(t + frame(n) * Math.min(1, t / 0.15, (end - t) / 0.15)),
        body = ahead(p.lead),
        neck = ahead(p.lead / 2),
        now = drawn(t),
        since = t - frame(p.hit),
        spring = since > 0 ? jolt * Math.exp(-11 * since) * Math.sin(since * 40) : 0;
      return {
        ...now,
        hips: { ...body.hips, y: body.hips.y + spring * 0.12 },
        footL: body.footL,
        footR: body.footR,
        chest: neck.chest,
        head: neck.head,
        carry: { ...now.carry, pitch: now.carry.pitch + spring },
        armR: { ...now.armR, fwd: now.armR.fwd + spring * 0.7 },
      };
    },
  };
}
/** Drawn back, a leap ahead, held out so that the eye can read it. The arms are short: most of the way is the body's. */
const thrust = (p: Pace, back: Blow, hit: Blow, home: Arms): Beat => {
  const out = plus(facing(hit[0], 12), { hips: { y: -10, z: 18 }, footL: { z: 27 }, footR: { z: -3, pitch: 34 }, wings: 1, ...hit[1] }),
    b = blow(p, {
      up: plus(facing(back[0], 0), { hips: { y: -9, z: -8 }, footL: { z: 4, y: 3 }, footR: { z: -11 }, wings: 0.4, ...back[1] }),
      hit: out,
      sunk: plus(out, { hips: { y: -11, z: 19 } }),
      home: plus(facing(hit[0] * 0.4, 5), { hips: { y: -6 }, footL: { z: 9 }, ...home }),
    });
  return { ...b, danger: [b.danger![0], frame(p.rest)] }; // it hurts for as long as it is out
};
/** Low on both feet, from his left to his right: the way back after `slash`. */
const sweep = (p: Pace, back: Blow, hit: Blow, end: Blow, home: Arms) =>
  blow(p, {
    up: plus(facing(back[0], 8), { hips: { y: -9 }, footL: { z: 9 }, footR: { z: -9 }, wings: 0.5, ...back[1] }),
    hit: plus(facing(hit[0], 12), { hips: { y: -11, z: 4 }, footL: { z: 9 }, footR: { z: -9 }, wings: 1, ...hit[1] }),
    sunk: plus(facing(end[0], 9), { hips: { y: -9, z: 2 }, footL: { z: 12, pitch: 12 }, footR: { z: -9 }, wings: 0.8, ...end[1] }),
    home: plus(facing(end[0] * 0.3, 5), { hips: { y: -6 }, ...home }),
  });
/** From high above, with a stamp of the front foot. */
const chop = (p: Pace, up: Blow, hit: Blow, home: Arms) => {
  const low = plus(facing(hit[0], 16), { hips: { y: -10.5, z: 7 }, footL: { z: 17 }, footR: { z: -12, pitch: 26 }, wings: 1, ...hit[1] });
  return blow(p, {
    up: plus(facing(up[0], -16), { hips: { y: 0, z: -4 }, footL: { y: 8, z: 11, pitch: -10 }, footR: { z: -7, pitch: 12 }, wings: 0.8, ...up[1] }),
    hit: low,
    sunk: plus(low, { hips: { y: -11.5, z: 8 }, footL: { x: 14.5 }, carry: { y: (low.carry?.y ?? 0) + 1.5 } }), // the weight sinks in
    home: plus(facing(hit[0] * 0.4, 6), { hips: { y: -7 }, footL: { z: 9 }, ...home }),
    jolt: 9,
  });
};
/** One hand. */
const CUT: Pace = { gather: 0, up: 11, hit: 14, sunk: 18, rest: 20, home: 25, end: 31, lead: 1 },
  STAB: Pace = { gather: 0, up: 8, hit: 11, sunk: 13, rest: 16, home: 21, end: 26, lead: 1 },
  CHOP: Pace = { gather: 0, up: 15, hit: 18, sunk: 22, rest: 26, home: 32, end: 39, lead: 1 },
  /** Two hands. */
  BIG_CUT: Pace = { gather: 5, up: 18, hit: 21, sunk: 27, rest: 30, home: 38, end: 46, lead: 1 },
  BIG_STAB: Pace = { gather: 4, up: 16, hit: 19, sunk: 22, rest: 27, home: 35, end: 42, lead: 1 },
  BIG_CHOP: Pace = { gather: 6, up: 27, hit: 30, sunk: 35, rest: 42, home: 51, end: 60, lead: 1 };
/** When the beats of one shot come, in frames. A gun in both hands is heavy: he gathers first, and takes his time. */
interface Aim {
  gather: number;
  shot: number;
  free: number;
  end: number;
}
const SHOT: Aim = { gather: 0, shot: 8, free: 17, end: 26 },
  BIG_SHOT: Aim = { gather: 4, shot: 16, free: 29, end: 40 };
/**
 * One shot. Up, still for a moment, and then the kick pushes him back a step. It takes three frames: in one, the gun is at his head
 * before the eye has seen the shot, and it looks as if he kicks first and fires then.
 */
const shot = (p: Aim, aim: PoseChange, kick: PoseChange): Beat => ({
  time: frame(p.end),
  shots: [frame(p.shot)],
  free: frame(p.free),
  pose: keyed([
    [0, {}],
    ...(p.gather ? [[frame(p.gather), UNDER] as Key] : []),
    [frame(p.shot - 2), aim, p.gather ? "smooth" : "back"],
    [frame(p.shot + 1), aim],
    [frame(p.shot + 4), kick, "smooth"],
    [frame(p.shot + 6), kick],
    [frame(p.free), aim],
    [frame(p.end), {}],
  ]),
});
/** Three quick shots. Each one throws him a little farther back. */
const burst = (aim: PoseChange, kick: PoseChange, slow = 0): Beat => {
  const at = [8, 12, 16].map((n) => n + slow);
  return {
    time: frame(32 + slow),
    shots: at.map(frame),
    free: frame(23 + slow),
    pose: keyed([
      [0, {}],
      [frame(6 + slow), aim, slow ? "smooth" : "back"],
      ...at.flatMap((n): Key[] => [
        [frame(n), aim],
        [frame(n + 1), aim],
        [frame(n + 3), kick, "smooth"],
      ]),
      [frame(at[2]! + 6), aim],
      [frame(32 + slow), {}],
    ]),
  };
};
/** A palm shot is a ray, not a bang: he leans into it as long as it burns, and it pushes him back little by little. A quick kick looks like a shot before the ray. */
const ray = (at: readonly [back: number, up: number, out: number, end: number], back: PoseChange, up: PoseChange, push: PoseChange): Beat => ({
  time: frame(at[3]),
  shots: [frame(at[1])],
  free: frame(at[2] + 2),
  pose: keyed([
    [0, {}],
    [frame(at[0]), back, "smooth"],
    [frame(at[0] + 2), back],
    [frame(at[1] - 1), up, "out"],
    [frame(at[1] + 1), up],
    [frame(at[1] + 10), push, "smooth"],
    [frame(at[2]), push],
    [frame(at[3]), {}],
  ]),
});
/** A low hop to his left. The game moves him; the hop hides that the feet slide. */
const dodge = keyed([
  [0, {}],
  [0.08, { hips: { y: -6, x: -4, lean: 8, tilt: 7 }, armL: { out: 40 }, armR: { out: 38 }, carry: { y: 3 } }],
  [
    0.2,
    {
      hips: { y: -1, x: 5, lean: 10, tilt: -16 },
      chest: { tilt: -6 },
      head: { tilt: 2, lean: -8 },
      armL: { fwd: -4, out: 40, bend: 60 },
      armR: { fwd: 6, out: 38, bend: 34 },
      carry: { y: 7.5, z: 1.5 },
      footL: { x: 19, y: 8, z: 2, pitch: 14 },
      footR: { x: 10, y: 5, z: -6, pitch: 32 },
      wings: 1,
    },
    "out",
  ],
  [
    0.34,
    {
      hips: { y: -9.5, x: 2, lean: 11, tilt: 5 },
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
  blow(BIG_CUT, {
    up: {
      hips: { y: -3, z: -3, turn: -26, lean: -6 },
      chest: { turn: -40, lean: -8 },
      head: { turn: 53 },
      carry: back,
      footL: { z: 7, y: 4 },
      footR: { z: -7 },
      wings: 0.7,
    },
    hit: {
      hips: { y: -10, z: 6, turn: body * 0.45, lean: 13 },
      chest: { turn: body * 0.55, lean: 12 },
      head: { turn: -body * 0.8, lean: -13 },
      carry: front,
      footL: { z: 15 },
      footR: { z: -11, pitch: 18 },
      wings: 1,
    },
    sunk: {
      hips: { y: -12, z: 7, turn: 30, lean: 16 },
      chest: { turn: 36, lean: 14 },
      head: { turn: -43, lean: -7 },
      carry: through,
      footL: { z: 15 },
      footR: { z: -11, pitch: 26 },
      wings: 0.8,
    },
    home: { hips: { y: -6, turn: 6 }, chest: { turn: 10 }, head: { turn: -10 }, footL: { z: 8 } },
  });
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
/** The great moves: only who has one as his `skill` can do it. Each one has one moment, `hit`, and holds its pose a little after it: then his effects are seen, not his arms. */
const SKILLS: Record<Skill, SharedClip> = {
  stomp: {
    group: "Skill",
    what: "His great move: he leaps, and comes down with all his weight.",
    time: frame(50),
    leap: frame(11),
    hit: frame(24),
    land: frame(24),
    free: frame(40),
    pose: (() => {
      const down: PoseChange = {
        hips: { y: -14, lean: 22 },
        chest: { lean: 12 },
        head: { lean: -12 },
        armL: { fwd: 16, out: 52, bend: 14 },
        armR: { fwd: 14, out: 56, bend: 46 },
        footL: { x: 16, z: 9 },
        footR: { x: 16, z: -8 },
        carry: { free: 1 },
        wings: 0.7,
      };
      return keyed([
        [0, {}],
        [frame(8), { hips: { y: -12, lean: 18 }, chest: { lean: 10 }, head: { lean: -10 }, armL: { fwd: -46, out: 30, bend: 16 }, armR: { fwd: 36, out: 66, bend: 52 }, carry: { free: 1 } }, "lift"], // prettier-ignore
        [
          frame(17),
          {
            hips: { y: 24, lean: -8 },
            chest: { lean: -12 },
            head: { lean: 8 },
            armL: { fwd: 104, out: 66, bend: 24 },
            armR: { fwd: 62, out: 66, bend: 40 },
            footL: { y: 32, z: 8, pitch: 14 },
            footR: { y: 25, z: -8, pitch: 40 },
            carry: { free: 1 },
            wings: 1,
          },
          "out",
        ],
        [frame(24), down, "in"],
        [frame(27), { ...down, hips: { y: -11, lean: 19 } }, "out"],
        [frame(38), down],
        [frame(44), { hips: { y: -7, lean: 10 }, chest: { lean: 7 }, head: { lean: -8 }, armR: { fwd: 16, out: 48, bend: 62 }, carry: { free: 1 } }],
        [frame(50), {}],
      ]);
    })(),
  },
  call: {
    group: "Skill",
    what: "His great move: one arm goes up and calls, and comes down on them.",
    time: frame(56),
    hit: frame(30),
    free: frame(46),
    pose: (() => {
      const up: PoseChange = {
          hips: { y: -2, lean: -6, turn: -12 },
          chest: { lean: -8, turn: -12 },
          head: { lean: -6, turn: 14 },
          armL: { fwd: 126, out: 56, bend: 8 },
          armR: { fwd: 8, out: 50, bend: 62 },
          footL: { x: 15, z: 7 },
          footR: { x: 15, z: -7 },
          carry: { free: 1 },
          wings: 0.9,
        },
        down: PoseChange = {
          ...up,
          hips: { y: -9, lean: 14, turn: -16 },
          chest: { lean: 8, turn: -16 },
          head: { lean: -8, turn: 20 },
          armL: { fwd: 82, out: 16, bend: 6 },
          footL: { x: 14, z: 12 },
          footR: { x: 14, z: -11 },
          wings: 0.5,
        };
      return keyed([
        [0, {}],
        [frame(8), { hips: { y: -8, lean: 10 }, chest: { lean: 7 }, head: { lean: -9 }, armL: { fwd: -18, out: 36, bend: 60 }, armR: { fwd: 16, out: 46, bend: 66 }, carry: { free: 1 } }, "lift"], // prettier-ignore
        [frame(15), up, "back"],
        [frame(25), { ...up, hips: { ...up.hips, y: 0 } }],
        [frame(30), down, "in"],
        [frame(42), { ...down, hips: { ...down.hips, y: -8 } }],
        [frame(56), {}],
      ]);
    })(),
  },
  whirl: {
    group: "Skill",
    what: "His great move: he turns twice on the spot, like a top.",
    time: frame(52),
    hit: frame(14),
    free: frame(42),
    pose: (() => {
      const wide: PoseChange = {
          hips: { y: -3, lean: 2 },
          chest: { lean: 0 },
          head: { lean: -2 },
          armL: { fwd: 4, out: 84, bend: 8 },
          armR: { fwd: 4, out: 84, bend: 8 },
          carry: { free: 1 },
          wings: 1,
        },
        arms = keyed([
          [0, {}],
          [frame(9), { ...wide, hips: { y: -10, lean: 8 }, armL: { fwd: 40, out: 30, bend: 70 }, armR: { fwd: 12, out: 54, bend: 48 } }, "lift"],
          [frame(14), wide, "out"],
          [frame(40), wide],
          [frame(52), {}],
        ]);
      return (t) => {
        const p = arms(t),
          k = EASE.smooth(Math.min(1, Math.max(0, (t - frame(9)) / frame(33)))),
          turn = (720 * k * Math.PI) / 180,
          [s, c] = [Math.sin(turn), Math.cos(turn)],
          hop = 4 * Math.sin(Math.PI * k),
          // His feet go round with him: they would be left behind on the floor.
          foot = (side: 1 | -1, f: Foot): Foot => ({
            ...f,
            x: side * (side * f.x * c + f.z * s),
            z: f.z * c - side * f.x * s,
            y: f.y + hop,
            yaw: f.yaw + side * 720 * k,
          });
        return { ...p, hips: { ...p.hips, y: p.hips.y + hop, turn: p.hips.turn + 720 * k }, footL: foot(1, p.footL), footR: foot(-1, p.footR) };
      };
    })(),
  },
  open: {
    group: "Skill",
    what: "His great move: he curls up, then his chest opens and lets it out.",
    time: frame(56),
    hit: frame(20),
    free: frame(46),
    pose: (() => {
      const wide: PoseChange = {
        hips: { y: -6, z: 2, lean: -8 },
        chest: { lean: -14 },
        head: { lean: 8 },
        armL: { fwd: -28, out: 62, bend: 18 },
        armR: { fwd: -28, out: 62, bend: 18 },
        footL: { x: 16, z: 8 },
        footR: { x: 16, z: -9 },
        carry: { free: 1 },
        wings: 1,
      };
      return keyed([
        [0, {}],
        [frame(12), { hips: { y: -12, lean: 20 }, chest: { lean: 14 }, head: { lean: -6 }, armL: { fwd: 34, out: 30, bend: 74 }, armR: { fwd: 12, out: 50, bend: 56 }, carry: { free: 1 }, wings: 0 }, "lift"], // prettier-ignore
        [frame(16), { hips: { y: -13, lean: 21 }, chest: { lean: 15 }, head: { lean: -6 }, armL: { fwd: 34, out: 30, bend: 74 }, armR: { fwd: 12, out: 50, bend: 56 }, carry: { free: 1 }, wings: 0 }], // prettier-ignore
        [frame(20), wide, "out"],
        [frame(42), { ...wide, hips: { ...wide.hips, y: -7, z: -1 } }],
        [frame(56), {}],
      ]);
    })(),
  },
};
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
        hips: { x: sin(p + 0.05) * 1.8, y: -4.7 - cos(p * 2 + 0.1) * 1.2, lean: 5, turn: -cos(p) * 7, tilt: sin(p) * 3 },
        chest: { lean: 3, turn: cos(p) * 13, tilt: -sin(p) * 2 },
        head: { lean: -5 + cos(p * 2 - 0.15) * 2, turn: -cos(p) * 6 },
        footL: step(p, g),
        footR: step(p + 0.5, g),
        armL: { fwd: -cos(p) * 29 + 5, out: 23, bend: 32 - cos(p) * 10 },
        armR: { fwd: cos(p) * 15 + 8, out: 26, bend: 48 + cos(p) * 6 },
        carry: { x: -cos(p) * 0.2, y: cos(p * 2) * 1.6, turn: -cos(p) * 2.5 },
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
        hips: { y: -4 - cos((p - 0.18) * 2) * 3.4, z: 2, lean: 14, turn: -cos(p) * 10, tilt: sin(p) * 3.5 },
        chest: { lean: 8, turn: cos(p) * 20 },
        head: { lean: -18, turn: -cos(p) * 9 },
        footL: step(p, g),
        footR: step(p + 0.5, g),
        wings: 0.45,
        armL: { fwd: -cos(p) * 44 + 8, out: 34, bend: 67 },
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
    leap: 0.24,
    land: 0.87,
    pose: keyed([
      [0, {}],
      [
        0.18,
        {
          hips: { y: -11.5, lean: 16 },
          chest: { lean: 12 },
          head: { lean: -17 },
          armL: { fwd: -50, bend: 16 },
          armR: { fwd: -6, out: 46, bend: 68 },
          carry: { y: 2, z: 1 },
        },
      ],
      [
        0.34,
        {
          hips: { y: 12, lean: -3 },
          chest: { lean: -9 },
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
          hips: { y: 26, lean: 10 },
          chest: { lean: 6 },
          footL: { y: 33, z: 10, pitch: 12 },
          footR: { y: 23, z: -9, pitch: 40 },
          armL: { out: 58, bend: 40 },
          armR: { out: 58, bend: 40 },
          wings: 1,
        },
        "out",
      ],
      [0.86, { hips: { y: 0 }, footL: { y: 0.5, pitch: 10 }, footR: { y: 0.5, pitch: 10 }, armL: { out: 62 }, armR: { out: 62 }, wings: 0.8 }, "in"],
      [
        0.95,
        { hips: { y: -11.5, lean: 15 }, chest: { lean: 12 }, head: { lean: -16 }, armL: { out: 48, bend: 16 }, armR: { out: 46, bend: 52 } },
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
    ...blow(CUT, {
      via: [
        frame(4),
        { hips: { y: -6, turn: -12 }, chest: { turn: -22 }, head: { turn: 29 }, armR: { fwd: 58, out: 76, bend: 10 }, armL: { fwd: 20, bend: 50 } },
        "linear",
      ],
      up: {
        hips: { y: -3, z: -3, turn: -24, lean: -8 },
        chest: { turn: -38, lean: -9 },
        head: { turn: 46 },
        armR: { fwd: 168, out: 50, bend: 52 },
        armL: { fwd: 48, out: 30, bend: 50 },
        footL: { z: 6, y: 4 },
        footR: { z: -9 },
        wings: 0.7,
      },
      hit: {
        hips: { y: -10, z: 6, turn: 18, lean: 16 },
        chest: { turn: 30, lean: 15 },
        head: { turn: -32, lean: -10 },
        armR: { fwd: 72, in: 20, out: 6, bend: 6, wrist: 50 },
        armL: { fwd: -42, out: 38 },
        footL: { z: 15 },
        footR: { z: -11, pitch: 20 },
        wings: 1,
      },
      sunk: {
        hips: { y: -11, z: 7, turn: 26, lean: 18 },
        chest: { turn: 42, lean: 18 },
        head: { turn: -44, lean: -11 },
        armR: { fwd: 58, in: 30, out: 6, bend: 10, wrist: 50 },
        armL: { fwd: -50, out: 42 },
        footL: { z: 15 },
        footR: { z: -11, pitch: 26 },
        wings: 0.8,
      },
      home: { hips: { y: -6 }, chest: { turn: 8 }, armR: { fwd: 34, out: 34, bend: 40 }, footL: { z: 8 } },
    }),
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
    ...sweep(
      CUT,
      [44, { armR: { fwd: 66, in: 26, out: 4, bend: 24, wrist: 74 }, armL: { fwd: -14, out: 48 } }],
      [-8, { armR: { fwd: 70, in: 4, out: 10, bend: 8, wrist: 60 }, armL: { fwd: 10, out: 34 } }],
      [-48, { armR: { fwd: 60, in: -30, out: 24, bend: 10, wrist: 56 }, armL: { fwd: 26, out: 30 } }],
      { armR: { fwd: 30, out: 34, bend: 40, wrist: 20 } },
    ),
    both: {
      pole: sweep(
        BIG_CUT,
        [52, { carry: { x: 1.5, y: 7.7, z: 3.6, turn: 17, pitch: -25, roll: -96 } }],
        [-52, { carry: { x: 3.5, y: 3.6, z: 1.5, turn: -16, pitch: -22, roll: -63 } }],
        [-80, { carry: { x: 2.3, y: 3.5, z: 3.9, turn: -8, pitch: -30, roll: -66 } }],
        { carry: { y: 5, z: 3 } },
      ),
      hilt: sweep(
        BIG_CUT,
        [66, { carry: { x: -2, y: 3.9, z: -0.5, turn: 31.4, pitch: -30, roll: -105 } }],
        [-1, { carry: { x: -4, y: -2.8, z: 0.9, turn: 15, pitch: -37, roll: -66 } }],
        [-44, { carry: { x: -2.4, y: 4, z: 2.6, turn: 0, pitch: -36, roll: -60 } }],
        { carry: { y: 2 } },
      ),
    },
  },
  thrust: {
    group: "Attack",
    what: "A stab straight ahead with a long step. It reaches farthest.",
    needs: ["blade"],
    ...thrust(
      STAB,
      [-40, { armR: { fwd: -22, out: 26, bend: 92, wrist: 64 }, armL: { fwd: 40, out: 20, bend: 50 } }],
      [38, { armR: { fwd: 84, in: -30, out: 4, bend: 6, wrist: 71 }, armL: { fwd: -30, out: 34 } }],
      { armR: { fwd: 30, out: 26, bend: 60, wrist: 40 } },
    ),
    // The shoulder of the fist that is ahead leads, or that fist cannot reach.
    both: {
      pole: thrust(BIG_STAB, [-60, { carry: { x: -11.8, y: 0.1, z: -4.4, aim: 1 } }], [-30, { carry: { x: 9.4, y: -1.9, z: 0.7, aim: 1 } }], {
        carry: { y: 4, z: 2 },
      }),
      hilt: thrust(BIG_STAB, [15, { carry: { x: -4.6, y: -2.6, z: -1.6, aim: 1 } }], [30, { carry: { x: -3, y: 7, z: 1, aim: 1 } }], {
        carry: { y: 4, z: 2 },
      }),
    },
  },
  chop: {
    group: "Attack",
    what: "Slow and heavy, from high above. For big enemies.",
    needs: ["blade", "staff"],
    ...chop(
      CHOP,
      [-14, { armR: { fwd: 165, out: 34, bend: 20, wrist: 10 }, armL: { fwd: 40, out: 24, bend: 40 } }],
      [12, { armR: { fwd: 66, in: 12, out: 8, bend: 8, wrist: 56 }, armL: { fwd: -26, out: 34 } }],
      { armR: { fwd: 34, out: 30, bend: 44, wrist: 20 } },
    ),
    both: {
      pole: chop(
        BIG_CHOP,
        [-53, { carry: { x: 2.4, y: 6, z: 2.3, turn: -15, pitch: 40, roll: 13 } }],
        [-48, { carry: { x: 3.8, y: -0.7, z: 4.1, turn: -3, pitch: -22, roll: 20 } }],
        { carry: { y: 3 } },
      ),
      hilt: chop(
        BIG_CHOP,
        [15, { carry: { x: 1, y: 12.5, z: 2.6, turn: 14.5, pitch: 37 } }],
        [20, { carry: { x: 1.6, y: 3.4, z: -0.3, turn: 7.5, pitch: -35.5, roll: -4 } }],
        { carry: { y: 3 } },
      ),
    },
  },

  // Level the right arm, fire once, ride the recoil.
  shoot: {
    group: "Attack",
    what: "Takes aim, fires once, rides the kick.",
    needs: ["gun"],
    ...(() => {
      const aim: PoseChange = {
          hips: { turn: 10, y: -6.5, lean: 6 },
          chest: { turn: 14, lean: 2 },
          head: { turn: -22, lean: -7 },
          armR: { fwd: 95, in: -24, out: 0, bend: 3 },
          armL: { fwd: 26, out: 30, bend: 70 },
          footL: { z: 9 },
          footR: { z: -9 },
        },
        // Side on, so that both hands reach: the far shoulder leads and the head looks along the barrel.
        side: PoseChange = {
          hips: { turn: -26, y: -7, lean: 5 },
          chest: { turn: -32, lean: 3 },
          head: { turn: 50, lean: -7 },
          carry: { y: 3, aim: 1 },
          footL: { x: 12, z: 11 },
          footR: { x: 14, z: -10, yaw: 40 },
          wings: 0.4,
        };
      return {
        ...shot(SHOT, aim, {
          ...aim,
          hips: { turn: 4, y: -7.5, z: -6, lean: 0 },
          chest: { turn: 8, lean: -4 },
          head: { turn: -10, lean: -4 },
          armR: { fwd: 98, in: -20, out: 2, bend: 9 },
          footL: { z: 9, pitch: -12 },
          footR: { z: -11 },
          wings: 0.8,
        }),
        both: {
          gun: shot(BIG_SHOT, side, {
            ...side,
            hips: { turn: -30, y: -10, z: -8, lean: -3 },
            chest: { turn: -36, lean: -5 },
            head: { turn: 58, lean: 1 },
            carry: { y: 4, z: -3, aim: 1, kick: 16 },
            footL: { x: 12, z: 10, y: 2, pitch: -14 },
            footR: { x: 14, z: -13, yaw: 40 },
            wings: 1,
          }),
        },
      };
    })(),
  },

  palm: {
    group: "Attack",
    what: "One open hand goes up, and the palm shoots a ray.",
    needs: ["palm"],
    ...(() => {
      const up: PoseChange = {
        hips: { turn: 8, y: -5, lean: 5 },
        chest: { turn: 16, lean: 2 },
        head: { turn: -22, lean: -6 },
        armR: { fwd: 92, in: -24, out: 0, bend: 3, wrist: -88 },
        armL: { fwd: -12, out: 38, bend: 56 },
        footL: { z: 9 },
        footR: { z: -9 },
        wings: 0.4,
      };
      return ray(
        [6, 11, 24, 34],
        {
          hips: { turn: -12, y: -6 },
          chest: { turn: -14 },
          head: { turn: 20 },
          armR: { fwd: -14, out: 34, bend: 92, wrist: -50 },
          armL: { fwd: 34, out: 30, bend: 44 },
        },
        up,
        plus(up, {
          hips: { turn: 2, z: -3.5, lean: -2 },
          chest: { turn: 8, lean: -4 },
          head: { turn: -10, lean: 2 },
          armR: { bend: 14, fwd: 84, in: -14, wrist: -76 },
          wings: 0.8,
        }),
      );
    })(),
  },

  "palm-both": {
    group: "Attack",
    what: "Both palms at once. He gathers it at his hips first.",
    needs: ["palm"],
    pair: true,
    ...(() => {
      const arm = { fwd: 90, in: 6, out: 4, bend: 4, wrist: -98 },
        up: PoseChange = {
          hips: { y: -8, z: 2, lean: 9 },
          chest: { lean: 4 },
          head: { lean: -12 },
          armL: arm,
          armR: arm,
          footL: { x: 13, z: 9 },
          footR: { x: 13, z: -9 },
          wings: 0.6,
        },
        low = { fwd: -26, out: 30, bend: 96, wrist: -40 };
      return ray(
        [14, 21, 40, 54],
        {
          hips: { y: -11, lean: 12 },
          chest: { lean: 8 },
          head: { lean: -16 },
          armL: low,
          armR: low,
          footL: { x: 13, z: 6 },
          footR: { x: 13, z: -6 },
          wings: 1,
        },
        up,
        plus(up, {
          hips: { y: -9, z: -5, lean: -4 },
          chest: { lean: -5 },
          head: { lean: 4 },
          armL: { bend: 16, fwd: 86, wrist: -69 },
          armR: { bend: 16, fwd: 86, wrist: -69 },
          wings: 1,
        }),
      );
    })(),
  },

  burst: {
    group: "Attack",
    what: "Three quick shots from a low stance.",
    needs: ["gun"],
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
        ...burst(low, plus(low, { hips: { z: -4, lean: 2 }, chest: { turn: 11, lean: 2 }, armR: { fwd: 100, bend: 8 } })),
        both: { gun: burst(side, plus(side, { hips: { z: -4, lean: -3 }, chest: { lean: -2 }, carry: { y: 3.6, z: -2.2, kick: 9 } }), 5) },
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
      const kick: PoseChange = { ...brace, hips: { y: -14, z: -8, lean: -2 }, chest: { lean: -5 }, head: { lean: 0 }, wings: 1 };
      return keyed([
        [0, {}],
        [0.13, { hips: { y: -1, lean: -5 }, chest: { lean: -6 }, armL: { out: 36 }, armR: { out: 38 }, carry: { y: 2 }, wings: 0.6 }], // up, to come down hard
        [0.3, brace, "in"],
        [frame(13), brace],
        [frame(16), kick, "smooth"],
        [0.6, brace],
        [frame(19), brace],
        [frame(22), kick, "smooth"],
        [0.95, brace],
        [1.3, {}],
      ]);
    })(),
  },

  ...SKILLS,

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
    time: 0.65,
    pose: keyed([
      [0, {}],
      [
        0.08,
        {
          hips: { y: -5, z: -8, lean: -13, turn: -14 },
          chest: { lean: -18, turn: -17 },
          head: { lean: 16, turn: 10, tilt: 12 },
          armL: { fwd: 32, out: 46, bend: 30 },
          armR: { fwd: 26, out: 50, bend: 26 },
          footL: { pitch: -12 },
          wings: 1, // the blow throws them open, and lifts a long cape off the floor
        },
        "out",
      ],
      [
        0.14,
        {
          hips: { y: -7, z: -8, lean: -9, turn: -10 },
          chest: { lean: -12, turn: -11 },
          head: { lean: -4 },
          armL: { out: 44 },
          armR: { out: 46 },
          wings: 0.8,
        },
      ],
      [0.32, { hips: { y: -7, z: -4, lean: 8 }, chest: { lean: 10 }, head: { lean: 6 }, armL: { out: 32 }, armR: { out: 32 } }],
      [0.65, {}],
    ]),
  },

  // Power fails: down on one knee, head drops, arms go slack. Holds the last frame.
  shutdown: {
    group: "React",
    what: "The power fails: down on one knee. It holds the last frame.",
    time: 1.6,
    pose: (() => {
      const knee: PoseChange = {
        hips: { y: -14.3, lean: 12 },
        chest: { lean: 16 },
        head: { lean: 10 },
        footL: { x: 13, z: 12, yaw: 12 },
        footR: { x: 11, z: -12, pitch: 62, yaw: 2 },
        armL: { fwd: 26, out: 33, bend: 18 },
        armR: { fwd: 20, out: 54, bend: 40 },
        carry: { free: 1 },
        wings: 0,
      };
      return keyed([
        [0, {}],
        [0.25, { hips: { y: -5, lean: -4 }, chest: { lean: -6 }, head: { lean: -14 } }],
        [0.75, knee, "in"],
        [0.9, { ...knee, hips: { y: -12.4, lean: 11 }, chest: { lean: 20 } }, "out"],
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
        armR: { fwd: 134, out: 54, bend: 10 },
        armL: { fwd: -8, out: 42, bend: 86, twist: 40 },
        carry: { free: 1 },
        footL: { x: 15 },
        footR: { x: 15 },
        wings: 0.4,
      };
      return keyed([
        [0, {}],
        [
          0.3,
          {
            hips: { y: -10, lean: 13, turn: -6 },
            chest: { lean: 12, turn: -8 },
            head: { lean: -18 },
            armR: { fwd: 36, out: 66, bend: 52 },
            armL: { bend: 60 },
          },
        ],
        [0.6, up, "back"],
        [1.1, { ...up, hips: { ...up.hips, y: -4 } }],
        [1.6, up],
        [2, up],
      ]);
    })(),
  },
};
