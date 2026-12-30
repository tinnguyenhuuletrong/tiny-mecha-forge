// The default animation set. Written once for the shared skeleton, so every mech gets all of it.
//
// A pose says what the mech DOES, not what each bone's angles are:
//   hips  {x,y,z, lean,turn,tilt}   offset from standing, and degrees (lean + = forward, turn + = to its left)
//   chest {lean,turn,tilt}  head {lean,turn,tilt}
//   armL / armR {fwd,out,in,twist,bend, wrist,cock}   all + = natural direction, same signs on both sides
//   footL / footR {x,y,z,pitch,yaw}   where the SOLE is: x outward from the middle, y above the floor,
//                                     pitch + = heel up, yaw + = toes out. Knees are solved from this.
//   carry {x,y,z, turn,pitch,roll, aim,kick, free}   only for a weapon held in both hands: how far it moves (u) and turns
//                                     (degrees) from its ready carry in front of the chest. aim 1 = level and straight ahead
//                                     whatever the body does, kick = muzzle up, free 1 = the second hand lets go
//   wings, shield  0..1  wings spread / shield turned square to the front
// Shoulders and skirt armour follow the limbs by themselves (see solve).
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { BONES, BONE, HOLDS, SOLE } from "./skeleton.ts";
import type { Bone, Vec3 } from "./types.ts";

const DEG = Math.PI / 180;
const Q = () => new Quaternion(),
  V = (a: Vec3) => new Vector3(...a);
const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1);
const turnQ = (axis: Vector3, deg: number) => Q().setFromAxisAngle(axis, deg * DEG);

interface Trunk {
  lean: number;
  turn: number;
  tilt: number;
}
interface Arm {
  fwd: number;
  out: number;
  in: number;
  twist: number;
  bend: number;
  wrist: number;
  cock: number;
}
interface Foot {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
}
interface Carry {
  x: number;
  y: number;
  z: number;
  turn: number;
  pitch: number;
  roll: number;
  aim: number;
  kick: number;
  free: number;
}
/** How a weapon is held in both hands: the second fist ahead on a shaft, behind on a long hilt, or under a gun. */
export type Kind = "pole" | "hilt" | "gun";
export interface Pose {
  hips: Trunk & { x: number; y: number; z: number };
  chest: Trunk;
  head: Trunk;
  armL: Arm;
  armR: Arm;
  footL: Foot;
  footR: Foot;
  carry: Carry;
  wings: number;
  shield: number;
}
/** Changes from READY; anything left out stays as it is there. */
export type PoseChange = { [K in keyof Pose]?: Pose[K] extends number ? number : Partial<Pose[K]> };
export interface SharedClip {
  time: number;
  loop?: boolean;
  /** Ground speed in u/s at which the feet do not slide. */
  speed?: number;
  /** The second at which the attack lands. */
  hit?: number;
  use?: "hand" | "shoulder";
  /** The second at which held weapons are locked away (to a mode) or let go again (from it). */
  stowed?: number;
  pose: (t: number) => Pose;
  /** Its own version for a weapon in both hands, where swapping the arms is not enough. */
  both?: Partial<Record<Kind, (t: number) => Pose>>;
}
type Ease = "smooth" | "linear" | "in" | "out" | "back";
type Key = [time: number, change: PoseChange, ease?: Ease];

export const READY: Pose = {
  hips: { x: 0, y: -4, z: 0, lean: 3, turn: 0, tilt: 0 },
  chest: { lean: 3, turn: 0, tilt: 0 },
  head: { lean: -4, turn: 0, tilt: 0 },
  armL: { fwd: 6, out: 24, in: 0, twist: 0, bend: 38, wrist: 0, cock: 0 },
  armR: { fwd: 6, out: 24, in: 0, twist: 0, bend: 38, wrist: 0, cock: 0 },
  footL: { x: 13, y: 0, z: 4, pitch: 0, yaw: 14 },
  footR: { x: 13, y: 0, z: -4, pitch: 0, yaw: 18 },
  carry: { x: 0, y: 0, z: 0, turn: 0, pitch: 0, roll: 0, aim: 0, kick: 0, free: 0 },
  wings: 0.2,
  shield: 0,
};

type Nums = { [k: string]: number | Nums };
const mixAny = (a: Nums, b: Nums, t: number): Nums =>
  Object.fromEntries(
    Object.entries(a).map(([k, v]) => {
      const w = b[k]!;
      return [k, typeof v === "number" ? v + ((w as number) - v) * t : mixAny(v, w as Nums, t)];
    }),
  );
const mix = (a: Pose, b: Pose, t: number) => mixAny(a as unknown as Nums, b as unknown as Nums, t) as unknown as Pose;
const over = (base: Pose, d: PoseChange = {}): Pose =>
  Object.fromEntries(
    Object.entries(base).map(([k, v]) => {
      const c = d[k as keyof Pose];
      return [k, typeof v === "number" ? (c ?? v) : { ...v, ...(c as object) }];
    }),
  ) as unknown as Pose;
const EASE: Record<Ease, (t: number) => number> = {
  smooth: (t) => t * t * (3 - 2 * t),
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, // overshoots, then settles: weight
};
export const blend = mix,
  change = over;
/** keys: [time, pose changes from READY, ease into this key]. */
const keyed =
  (keys: Key[]) =>
  (t: number): Pose => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1]![0]) i++;
    const [t0, a] = keys[i]!,
      [t1, b, ease = "smooth"] = keys[i + 1]!;
    return mix(over(READY, a), over(READY, b), EASE[ease](Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))));
  };
/** A two-handed cut: wound up to the right, through the front at 0.36, out to the left. */
/** The carry at the three key moments, and how far the body has turned (to its left) at the hit so that the edge is in front. */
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

const pose = (d: PoseChange) => over(READY, d);
export const CLIPS: Record<string, SharedClip> = {
  idle: {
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

  // Overhead cut with a blade in the right hand. `hit` is the moment to deal damage.
  slash: {
    time: 0.9,
    hit: 0.36,
    use: "hand",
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

  // Level the right arm, fire once, ride the recoil.
  shoot: {
    time: 0.8,
    hit: 0.26,
    use: "hand",
    pose: (() => {
      const aim: PoseChange = {
        hips: { turn: 10, y: -5.5 },
        chest: { turn: 14, lean: 2 },
        head: { turn: -22 },
        armR: { fwd: 84, in: -24, out: 0, bend: 3 },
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
        [0.26, aim],
        [0.31, kick, "out"],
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
          [0.26, aim],
          [0.31, kick, "out"],
          [0.5, aim],
          [0.8, {}],
        ]);
      })(),
    },
  },

  // Brace and let the shoulder, back or crest weapons go. `hit` is when the first round leaves.
  launch: {
    time: 1.3,
    hit: 0.42,
    use: "shoulder",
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
        [0.42, brace],
        [0.48, kick, "out"],
        [0.62, brace],
        [0.68, kick, "out"],
        [0.95, brace],
        [1.3, {}],
      ]);
    })(),
  },

  guard: {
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

// --- pose -> bone rotations ---------------------------------------------------------------------

const trunk = ({ lean, turn, tilt }: Trunk) => Q().setFromEuler(new Euler(lean * DEG, turn * DEG, tilt * DEG, "YXZ"));
const basis = (down: Vector3, front: Vector3) => {
  // turns -Y onto `down`, keeping +Z near `front`
  const y = down.clone().negate().normalize(),
    x = new Vector3().crossVectors(y, front).normalize(),
    z = new Vector3().crossVectors(x, y);
  return Q().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
};

/** One pose to local rotations for every bone, plus where the hips are (u). */
export function solve(pose: Pose) {
  const q = Object.fromEntries(BONES.map((b) => [b.name, Q()])) as Record<Bone, Quaternion>;
  const hipsAt = V(BONE.hips.world).add(new Vector3(pose.hips.x, pose.hips.y, pose.hips.z));
  q.hips = trunk(pose.hips);
  q.chest = trunk(pose.chest);
  q.head = trunk(pose.head);
  const back: number[] = [],
    drones = {} as Record<"drone.L" | "drone.R", Vector3>;
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const a = pose[`arm${S}`];
    q[`upperArm.${S}`] = turnQ(Y, -s * a.in)
      .multiply(turnQ(X, -a.fwd))
      .multiply(turnQ(Z, s * a.out))
      .multiply(turnQ(Y, -s * a.twist));
    q[`foreArm.${S}`] = turnQ(X, -a.bend);
    q[`hand.${S}`] = turnQ(X, a.wrist).multiply(turnQ(Z, s * a.cock));
    q[`shoulder.${S}`] = Q().slerp(turnQ(X, -a.fwd).multiply(turnQ(Z, s * a.out)), 0.32);
    q[`wing.${S}`] = turnQ(Z, s * pose.wings * 26).multiply(turnQ(Y, -s * pose.wings * 12));
    if (pose.shield) {
      const world = q.hips.clone().multiply(q.chest).multiply(q[`upperArm.${S}`]).multiply(q[`foreArm.${S}`]);
      q[`shield.${S}`] = Q().slerp(world.invert().multiply(turnQ(Y, -HOLDS.shield[S][1])), pose.shield);
    }

    // Leg: put the sole where the pose says, then solve hip and knee.
    const f = pose[`foot${S}`],
      c = Math.cos(f.pitch * DEG),
      n = Math.sin(f.pitch * DEG);
    const lowest = Math.min(SOLE.y * c - SOLE.toe * n, SOLE.y * c - SOLE.heel * n);
    const ankle = new Vector3(s * f.x, f.y - lowest, f.z);
    const footQ = turnQ(Y, s * f.yaw).multiply(turnQ(X, f.pitch));
    const thigh = V(BONE[`lowerLeg.${S}`].local),
      shin = V(BONE[`foot.${S}`].local),
      l1 = thigh.length(),
      l2 = shin.length();
    const joint = V(BONE[`upperLeg.${S}`].local).applyQuaternion(q.hips).add(hipsAt);
    const to = ankle.sub(joint),
      d = Math.min(to.length(), (l1 + l2) * 0.9995),
      dir = to.normalize();
    const front = new Vector3(0, 0, 1).applyQuaternion(turnQ(Y, s * f.yaw));
    const side = new Vector3().crossVectors(dir, front).normalize(); // turning about this swings the thigh toward the front
    const A = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const t = dir.clone().applyAxisAngle(side, A),
      k = dir.clone().multiplyScalar(d).addScaledVector(t, -l1);
    const thighQ = basis(t, front).multiply(basis(thigh, Z).invert()),
      shinQ = basis(k, front).multiply(basis(shin, Z).invert());
    const hipsInv = q.hips.clone().invert();
    q[`upperLeg.${S}`] = hipsInv.clone().multiply(thighQ);
    q[`lowerLeg.${S}`] = thighQ.clone().invert().multiply(shinQ);
    q[`foot.${S}`] = shinQ.clone().invert().multiply(footQ);

    // Skirt plates are pushed by the thigh and never swing into it.
    const rel = t.clone().applyQuaternion(hipsInv);
    const fwd = Math.atan2(rel.z, -rel.y) / DEG,
      out = Math.atan2(s * rel.x, -rel.y) / DEG;
    q[`skirtF.${S}`] = turnQ(X, -Math.max(0, fwd) * 0.8);
    q[`skirtS.${S}`] = turnQ(Z, s * Math.max(0, out) * 0.7);
    back.push(-fwd);
  }
  q.skirtB = turnQ(X, Math.max(0, ...back) * 0.7);
  // Drones hold their place in the air and trail the body a little.
  for (const [S, s] of [
    ["L", 1],
    ["R", -1],
  ] as const)
    drones[`drone.${S}`] = V(BONE[`drone.${S}`].world).add(new Vector3(pose.hips.x * 0.5, (pose.hips.y + 4) * 0.7 + s * 1.2, pose.hips.z * 0.4));
  return { q, hipsAt, drones };
}
