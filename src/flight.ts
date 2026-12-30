// The change from robot to form and back. The design says where each part goes and in which order; the mass says how fast.
//
//   ROBOT TO FORM   GATHER          PUSH    AIR                          TANK: LAND      SHIP: CAUGHT
//                   he sinks, the   legs    he flies a true curve,       the springs     the engines stop
//                   weapon hides            turns, and folds             give way        the fall
//
//   AND BACK        a tank jumps off its springs, a ship gets a last push and falls. The same flight, the other way round.
//                   He lands on his feet, and his knees give way.
//
//   time in the air = half a second + the slowest part         height = what gravity needs for that long
import { Euler, Quaternion, Vector3 } from "three";
import { GRAVITY, type Lump, inertiaOf, massOf, middleOf } from "./mass.ts";
import { type Doing, type Holds, type Sample, clamp, modeAt, modeBones, posed, smooth, worldMatrices } from "./modes.ts";
import { FPS, type Pose, type PoseChange, READY, blend, change } from "./pose.ts";
import { BONE, BONES } from "./skeleton.ts";
import type { Bone, FormName, Mode } from "./types.ts";

export interface Change {
  time: number;
  /** When his feet leave the ground, and when the fold is done. A `when` of 0 is the first, 1 the second. */
  leap: number;
  land: number;
  sample: (t: number) => Sample;
}
const DEG = Math.PI / 180,
  /** A robot of this mass needs the plain times below. A heavy one is slower: by the root, as a heavy thing on a spring is. */
  PLAIN = 130,
  LOW: PoseChange = {
    hips: { y: -14, z: -3, lean: 20 },
    chest: { lean: 12 },
    head: { lean: -20 },
    wings: 0.7,
    footL: { z: 6 },
    footR: { z: -6 },
    armL: { fwd: -40, out: 34, bend: 40 },
    armR: { fwd: -40, out: 34, bend: 40 },
  },
  TALL: PoseChange = {
    hips: { y: 4, z: 0, lean: 2 },
    chest: { lean: -4 },
    head: { lean: -6 },
    wings: 0.2,
    footL: { z: 5 },
    footR: { z: -5 },
    armL: { fwd: 30, out: 40, bend: 50 },
    armR: { fwd: 30, out: 40, bend: 50 },
  },
  low = change(READY, LOW),
  tall = change(READY, TALL),
  /** How far his hips go down between the two. */
  KNEES = 18,
  /** The share of the flight in which the body turns. He comes down with the turn done. */
  TURN = 0.7,
  /** Every move ends on a frame. */
  frames = (t: number) => Math.round(t * FPS) / FPS;

/** A motor drives a part to its stop: it speeds up, brakes late, still has some speed when it arrives, and bounces off the stop. */
function toTheStop(t: number, long: number): number {
  const GAS = 0.62, // the share of the way, in time, with the motor on
    LEFT = 0.4, // the share of its top speed that it still has at the stop
    top = 2 / (GAS + (1 - GAS) * (1 + LEFT)),
    x = t / long;
  if (x <= 0) return 0;
  if (x < GAS) return (top * x * x) / GAS / 2;
  if (x < 1) return (top * GAS) / 2 + top * (x - GAS) - (top * (1 - LEFT) * (x - GAS) ** 2) / (1 - GAS) / 2;
  const w = 2 * Math.PI * 5;
  return 1 - ((0.45 * LEFT * top) / long / w) * Math.exp(-0.28 * w * (t - long)) * Math.abs(Math.sin(w * (t - long)));
}
/** How long each part needs. A wide turn, a long way and much inertia take longer; the motor grows with the part, but not as fast. */
function motors(form: FormName, mode: Mode, holds: Holds, body: readonly Lump[]): Partial<Record<Bone, number>> {
  const start = posed(tall, holds),
    at = worldMatrices(start),
    out: Partial<Record<Bone, number>> = {};
  for (const [name, { pos, rot }] of Object.entries(modeBones(form, mode)) as [Bone, { pos: readonly number[]; rot: readonly number[] }][]) {
    const joint = new Vector3().setFromMatrixPosition(at[name]),
      I = inertiaOf(
        body.filter((l) => hangsFrom(l.bone, name)),
        at,
        joint,
      ),
      goal = new Quaternion().setFromEuler(new Euler(rot[0]! * DEG, rot[1]! * DEG, rot[2]! * DEG)),
      rest = new Vector3(...BONE[name].local),
      way = (start.at[name] ?? rest).distanceTo(rest.clone().add(new Vector3(...pos))),
      turn = start.q[name].angleTo(goal);
    out[name] = 0.1 + 0.0135 * Math.sqrt(turn + way / 15) * Math.max(1, (I.x + I.y + I.z) / 2) ** 0.25;
  }
  return out;
}
function hangsFrom(bone: Bone, from: Bone): boolean {
  for (let b: Bone | null = bone; b; b = BONE[b].parent) if (b === from) return true;
  return false;
}

/** All of the flight that is the same in both directions. Its clock `f` runs from the robot (0) to the form (`air`). */
function flight(form: FormName, mode: Mode, holds: Holds, body: readonly Lump[]) {
  const route = modeBones(form, mode),
    long = motors(form, mode, holds, body),
    slowest = Math.max(...BONES.map((b) => (route[b.name]?.when === undefined ? 0 : long[b.name]!))),
    air = frames(0.5 + slowest),
    STEPS = 60,
    turned: number[] = [], // how far the body is turned, step by step
    withBody = (f: number) => {
      const x = clamp(f / air / TURN) * STEPS,
        i = Math.min(STEPS - 1, Math.floor(x));
      return turned.length ? turned[i]! + (turned[i + 1]! - turned[i]!) * (x - i) : 0;
    },
    part = (b: Bone, f: number) => {
      if (!route[b]) return clamp(f / air);
      const { when } = route[b];
      return when === undefined ? withBody(f) : toTheStop(f - Math.min(when * air, air - 0.04 - long[b]!), long[b]!);
    },
    /** `still` 1 takes the last of the bouncing out: he is in the pose of the form. */
    folded = (f: number, { start = tall, hide = 1, still = 0 }: { start?: Pose; hide?: number; still?: number } = {}, doing: Doing = {}) =>
      modeAt(
        form,
        mode,
        { holds, ...doing },
        {
          start,
          hide,
          part: (b) => 1 - (1 - part(b, f)) * (1 - still),
          slot: (order) => {
            const x = f - air * (0.55 + 0.07 * order);
            return x <= 0 ? 0 : 1 - Math.exp(-22 * x) * Math.cos(30 * x) * (1 - still);
          },
        },
      );
  // He turns like a skater: what is close to his middle makes him faster.
  const rate = Array.from({ length: STEPS }, (_, i) => {
      const pose = folded(((i + 0.5) / STEPS) * air * TURN);
      return 1 / inertiaOf(body, worldMatrices(pose), middleOf(body, pose)).x;
    }),
    all = rate.reduce((n, x) => n + x, 0);
  rate.reduce((sum, x, i) => (turned[i + 1] = sum + x / all), (turned[0] = 0));

  const robot = middleOf(body, folded(0)),
    whole = middleOf(body, modeAt(form, mode, { holds })),
    /** Moves the body so that the middle of its mass is at this height, and as far along as the time says. */
    carry = (pose: Sample, f: number, y: number) => {
      const now = middleOf(body, pose);
      pose.at.hips!.y += y - now.y;
      pose.at.hips!.z += robot.z + (whole.z - robot.z) * clamp(f / air) - now.z;
      return pose;
    };
  return { air, slow: Math.sqrt(massOf(body) / PLAIN), folded, carry, robot, whole };
}
/** A throw that comes down at another height `long` seconds later: its speed at the start, and its height at any time. */
function thrown(from: number, to: number, long: number) {
  const up = (to - from) / long + (GRAVITY * long) / 2;
  return { up, at: (t: number) => from + up * t - (GRAVITY * t * t) / 2 };
}
/** A weight on a spring: pushed down at speed 1, how far it is from its rest. `damp` 1 = it does not swing. */
const spring = (t: number, w: number, damp: number) => (t <= 0 ? 0 : (Math.exp(-damp * w * t) * Math.sin(w * t)) / w);

export function toForm(form: FormName, mode: Mode, holds: Holds, body: readonly Lump[]): Change {
  const { air, slow, folded, carry, robot, whole } = flight(form, mode, holds, body),
    gather = frames(0.4 * slow),
    push = 4 / FPS,
    leap = gather + push,
    land = leap + air,
    time = land + frames(0.7 * slow),
    start = (t: number) => (t < gather ? blend(READY, low, smooth(t / (gather - 0.06))) : blend(low, tall, clamp((t - gather) / push) ** 2)),
    { up, at } = thrown(robot.y, whole.y, air),
    calm = (t: number) => 1 - smooth((t - (time - 0.2)) / 0.2), // it ends where the resting form starts
    sample = {
      tank(t: number) {
        const y = t - land,
          w = (2 * Math.PI * 4.6) / slow,
          fall = GRAVITY * air - up,
          deep = 4.5 * Math.tanh((0.8 * fall) / w / 4.5); // the springs are short
        if (y < 0) return carry(folded(t - leap), t - leap, at(t - leap));
        return folded(
          t - leap,
          { still: 1 - calm(t) },
          { bob: -deep * w * spring(y, w, 0.3) * calm(t), pitch: 4.4 * w * spring(y, w * 0.8, 0.27) * calm(t) },
        );
      },
      ship(t: number) {
        const f = t - leap,
          top = up / GRAVITY, // here the engines take over
          w = (2 * Math.PI * 1.15) / slow,
          wd = w * Math.sqrt(1 - 0.62 ** 2),
          y = f - top,
          over = (at(top) - whole.y) * Math.exp(-0.62 * w * y) * (Math.cos(wd * y) + ((0.62 * w) / wd) * Math.sin(wd * y));
        return carry(folded(f, { still: 1 - calm(t) }), f, y < 0 ? at(f) : whole.y + over * calm(t));
      },
    }[form];
  return { time, leap, land, sample: (t) => (t < leap ? folded(t - leap, { start: start(t), hide: clamp(t / gather) }) : sample(t)) };
}

export function fromForm(form: FormName, mode: Mode, holds: Holds, body: readonly Lump[]): Change {
  const { air, slow, folded, carry, robot, whole } = flight(form, mode, holds, body),
    sink = frames(0.24 * slow),
    leap = sink + 3 / FPS,
    land = leap + air,
    rise = frames(0.7 * slow),
    { up, at } = thrown(whole.y, robot.y, air),
    // His knees take up the speed of the fall, so they start as fast as he comes down.
    deep = Math.min(1, 0.8 * slow),
    soft = (deep * KNEES * Math.E) / (GRAVITY * air - up),
    sample = (t: number): Sample => {
      const y = t - land,
        back = air - (t - leap),
        still = 1 - smooth(t / 0.1);
      if (y >= 0) {
        const down = blend(tall, low, deep * (y / soft) * Math.exp(1 - y / soft));
        return folded(back, { start: blend(down, READY, smooth((y - 0.12) / (rise - 0.12))), hide: 1 - clamp((y - 0.08) / (rise - 0.2)) });
      }
      // Down on the springs and up again, or down on the engines, with the nose up already.
      const dip = t < sink ? smooth(t / sink) : 1 - clamp((t - sink) / (leap - sink)) ** 2,
        nose = form === "ship" ? 9 * smooth(t / leap) * (1 - smooth((t - leap) / (air * 0.4))) : 0;
      if (t < leap) return folded(back, { still }, { bob: -4 * dip, pitch: nose });
      return carry(folded(back, { still }, { pitch: nose }), back, at(t - leap));
    };
  return { time: land + rise, leap, land, sample };
}
