// Transforming mechs. A form is a second pose of the SAME bones. The body only slides and turns: no part of it changes size.
// Two things do hide: what the hands and arms carry goes away before the fold, and the parts of the form come out after it.
// In the blueprint:  modes: { ship: { nose: "pack", bones: { back: { pos: [0, 9, 4], rot: [0, 0, 0], when: [0.5, 0.9] } } } }
//   pos   how far the joint slides from its rest place, along its parent's axes
//   rot   how the bone is turned from rest
//   when  [start, end] of its move, as shares of the whole change. Staggered moves look mechanical; all at once looks like melting.
// What the blueprint leaves out comes from FORMS below.
import { AnimationClip, Euler, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { BONE, BONES, HIDDEN, U, isFormBone, muzzleName, runtimeName } from "./skeleton.ts";
import { CLIPS, type Need, type SharedClip } from "./clips.ts";
import { FPS, type Pose, type PoseChange, READY, blend, change, mirrored, solve } from "./pose.ts";
import { type Both, type Second, kindOf, solveBoth } from "./both.ts";
import { SLOTS, SLOT_TYPES, slotsOf } from "./slots.ts";
import type { Bone, Fold, FormName, Hold, Mode, SlotName, Vec3 } from "./types.ts";

const DEG = Math.PI / 180;
/** The share of the whole change in which he crouches and the weapon goes away. */
export const START = 0.14;
/** Seconds. The fold itself is 1.4 s, in the 25 to 40 frames film shots use. */
export const TIME = +(1.4 / (1 - START)).toFixed(2);

/**
 * "ship" lies the mech face down: its back becomes the deck, the top of its head points forward, its soles are the engines.
 * So on every bone: bone +Y = ship forward, bone -Z = ship up, bone +X = ship left.
 */
type Folds = Partial<Record<Bone, Fold>>;
export const FORMS: Record<FormName, { bones: Folds; leap: number }> = {
  // A chain, not a melt: arms tuck, the body tips over, the head sinks, the legs trail out straight, the cowl slides over, wings open, soles lock.
  ship: {
    leap: 34,
    bones: {
      hips: { pos: [0, 2, -4], rot: [90, 0, 0], when: [0.08, 0.56] },
      "upperArm.L": { when: [0, 0.3], via: { rot: [0, 0, 56] } },
      "foreArm.L": { when: [0.04, 0.34] },
      "hand.L": { pos: [0, 7.5, 0], when: [0.16, 0.42] },
      "shoulder.L": { when: [0, 0.3] },
      "shield.L": { when: [0.06, 0.4] },
      chest: { when: [0.08, 0.4] },
      head: { rot: [-90, 0, 0], when: [0.14, 0.44] },
      "upperLeg.L": { when: [0.2, 0.54] },
      "lowerLeg.L": { when: [0.24, 0.6] },
      "skirtF.L": { when: [0.24, 0.56] },
      "skirtS.L": { when: [0.24, 0.56] },
      skirtB: { when: [0.3, 0.6] },
      back: { when: [0.38, 0.72] },
      "wing.L": { rot: [0, 0, 48], when: [0.62, 0.92] },
      "foot.L": { rot: [62, 0, 0], when: [0.7, 0.96] },
      "drone.L": { pos: [8, -46, 4], when: [0.3, 0.9] },
    },
  },
  // He sits down and leans right back: the chest is the deck, the legs lie along it, the head and the pack stay upright as the turret.
  tank: {
    leap: 8,
    bones: {
      hips: { pos: [0, -17, 2], rot: [-90, 0, 0], when: [0.12, 0.56] },
      "upperArm.L": { pos: [3, 2, 7], when: [0, 0.3], via: { rot: [0, 0, 40] } },
      "foreArm.L": { when: [0.04, 0.34] },
      "hand.L": { pos: [0, 7.5, 0], when: [0.16, 0.42] },
      "shoulder.L": { pos: [2, 1, 7], when: [0, 0.3] },
      "shield.L": { when: [0.06, 0.4] },
      chest: { when: [0.12, 0.44] },
      head: { pos: [0, 3, 6], rot: [90, 0, 0], when: [0.06, 0.5] },
      back: { pos: [0, 19, 9], rot: [90, 0, 0], when: [0.12, 0.56] },
      "upperLeg.L": { pos: [10, 24, -6], when: [0.3, 0.7] },
      "lowerLeg.L": { when: [0.3, 0.7] },
      "foot.L": { rot: [90, 0, 0], when: [0.12, 0.56] },
      "skirtF.L": { when: [0.24, 0.56] },
      "skirtS.L": { when: [0.24, 0.56] },
      skirtB: { pos: [0, 4, 5], when: [0.3, 0.6] },
      "drone.L": { pos: [8, -30, 4], when: [0.3, 0.9] },
    },
  },
};
export type Modes = Partial<Record<FormName, Mode>>;
/** How many barrels the gun in a slot has. */
export type Guns = Partial<Record<SlotName, number>>;
/** What moves: what its hands hold, its guns, and what it can become. An Assembly is one. Without `guns` it is any robot, and plays every shared move. */
export interface Mover {
  holds?: Holds;
  guns?: Guns;
  modes?: Modes;
}

/** A weapon in a fist: how it is held, and where the other hand closes, if it is free to. */
export interface Held {
  hold: Hold;
  second?: Second;
}
export type Holds = Partial<Record<SlotName, Held>>;
/** The weapon that takes both hands, if there is one. */
export function bothOf(holds?: Holds): Both | null {
  for (const [slot, h] of Object.entries(holds ?? {}))
    if (h.second && h.hold !== "staff") return { hold: h.hold, second: h.second, main: slot.slice(-1) as "L" | "R" };
  return null;
}
/** How far a staff leans away from the face, in degrees. */
const STAFF_LEAN = 16;
/** Any pose, with one hand or both on the weapon, or with a staff. */
export function posed(pose: Pose, holds?: Holds): Sample & { miss: number } {
  const both = bothOf(holds);
  if (!both) {
    const sides = (["L", "R"] as const).filter((S) => holds?.[`hand.${S}`]?.hold === "staff"),
      { q, hipsAt, drones } = solve(sides.reduce((p, S) => ({ ...p, [`arm${S}`]: staffArm(p[`arm${S}`]) }), pose));
    for (const S of sides) plant(q, S, pose[`arm${S}`].wrist * 0.6);
    return { q, at: { hips: hipsAt, ...drones }, miss: 0 };
  }
  const { q, hipsAt, drones, slides, miss } = solveBoth(pose, both);
  return { q, at: { hips: hipsAt, ...drones, ...slides }, miss };
}

type Route = Required<Omit<Fold, "note" | "via">> & Pick<Fold, "via">;
/** The elbow out, clear of the head, and the forearm level: it goes up and down less than with a blade. */
const staffArm = (a: Pose["armR"]): Pose["armR"] => {
  const fwd = Math.min(70, Math.max(-10, a.fwd * 0.45));
  return { ...READY.armR, fwd, out: 38, bend: 88 - fwd };
};
/** Turns the hand so that the staff in it stands upright in the world, however the body leans. `tip` tips it forward, in a strike. */
function plant(q: Sample["q"], S: "L" | "R", tip: number) {
  const chest = q.hips.clone().multiply(q.chest),
    ahead = new Vector3(0, 0, 1).applyQuaternion(chest),
    way = new Quaternion().setFromEuler(new Euler((tip - 90) * DEG, Math.atan2(ahead.x, ahead.z), (S === "L" ? -1 : 1) * STAFF_LEAN * DEG, "YZX"));
  q[`hand.${S}`].copy(chest.multiply(q[`upperArm.${S}`]).multiply(q[`foreArm.${S}`]).invert().multiply(way));
}
/** bone -> {pos, rot, when, via} for both sides, the form and the blueprint combined. */
export function modeBones(form: FormName, mode: Mode): Partial<Record<Bone, Route>> {
  const out: Partial<Record<Bone, Route>> = {},
    turned = ([x, y, z]: Vec3): Vec3 => [x, -y, -z],
    slid = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
  for (const src of [FORMS[form].bones, mode.bones ?? {}] as Folds[])
    for (const [name, d] of Object.entries(src) as [Bone, Fold][]) {
      const f: Route = (out[name] = { pos: [0, 0, 0], rot: [0, 0, 0], when: [0.1, 0.8], ...out[name], ...d });
      const r = `${name.slice(0, -2)}.R` as Bone;
      if (name.endsWith(".L") && !(src === mode.bones && src[r]))
        out[r] = {
          pos: slid(f.pos),
          rot: turned(f.rot),
          when: f.when,
          ...(f.via && { via: { ...(f.via.pos && { pos: slid(f.via.pos) }), ...(f.via.rot && { rot: turned(f.via.rot) }) } }),
        };
    }
  return out;
}
const clamp = (t: number) => Math.min(1, Math.max(0, t)),
  smooth = (t: number) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  };
/** A hinge under power: eases off its stop, swings, runs a touch too far, then locks. */
const swing = (t: number) => {
  t = clamp(t);
  return t < 0.82 ? 1.04 * smooth(t / 0.82) : 1.04 - 0.04 * smooth((t - 0.82) / 0.18);
};

/** Bone rotations and joint positions (u, in the parent's space). `size` is for what hides: never for a bone of the body. */
export interface Sample {
  q: Record<Bone, Quaternion>;
  at: Partial<Record<Bone, Vector3>>;
  size?: Partial<Record<Bone, Vector3>>;
  /** With both hands on a weapon: how far the worse one falls short, in u. */
  miss?: number;
}
/** Its size when nothing else is said: the parts of a form are hidden. */
export const sizeOf = (b: Bone) => new Vector3().setScalar(isFormBone(b) ? HIDDEN : 1);
/** World matrix of each bone, in u. */
export function worldMatrices({ q, at, size }: Sample): Record<Bone, Matrix4> {
  const m = {} as Record<Bone, Matrix4>;
  for (const b of BONES) {
    const l = new Matrix4().compose(at[b.name] ?? new Vector3(...b.local), q[b.name], size?.[b.name] ?? sizeOf(b.name));
    m[b.name] = b.parent ? m[b.parent].clone().multiply(l) : l;
  }
  return m;
}

/**
 * The change, done to share k (0 = robot, 1 = form). It goes the way film and game animators stage it:
 *   1 HIDE   feet planted, sinking into a crouch: the weapon goes into the fist, the shield into the arm
 *   2 LEAP   the crouch goes off; the body's own arc carries the change, so nothing has to swap on the spot
 *   3 FOLD   part after part turns on its own joint, each in its own `when`, so the eye can follow one thing to the next
 *   4 ARM    the parts of the form come out one after the other, and it settles
 * `when` in a blueprint counts within 2-4, so it means the same whatever the mech is holding.
 */
const CROUCH: PoseChange = {
  hips: { y: -11, z: -3, lean: 15 },
  chest: { lean: 9 },
  head: { lean: -14 },
  wings: 0.7,
  footL: { z: 6 },
  footR: { z: -6 },
  armL: { fwd: -16, out: 36, bend: 46 },
  armR: { fwd: -16, out: 36, bend: 46 },
};
/** When the first part of a form comes out, how long it takes, and how much later the next one starts. */
const OUT = { from: 0.66, long: 0.16, next: 0.06 };
export interface Doing {
  holds?: Holds;
  /** The body, in degrees: over to its left, nose up, nose to its left. */
  bank?: number;
  pitch?: number;
  yaw?: number;
  /** The body, in u: up, and ahead. Wheels stay on the ground and only go ahead. */
  bob?: number;
  push?: number;
  /** Degrees the turret turns to its left. */
  aim?: number;
  /** How far each gun jumps back, in u. */
  kick?: Partial<Record<SlotName, number>>;
}
/** Another clock for the change: experiments/physics gives one that comes from mass. */
export interface Clock {
  /** The robot he starts from, and how far his weapon is hidden. */
  start: Pose;
  hide: number;
  /** How far a bone is on its way, and a part of the form. */
  part: (bone: Bone) => number;
  slot: (slot: SlotName, order: number) => number;
}
export function modeAt(
  form: FormName,
  mode: Mode,
  k: number,
  { holds = {}, bank = 0, pitch = 0, yaw = 0, bob = 0, push = 0, aim = 0, kick = {} }: Doing = {},
  clock?: Clock,
): Sample {
  const g = clock ? clock.hide : clamp(k / START),
    u = k >= 1 ? 1 : clamp((k - START) / (1 - START)),
    start = clock ? clock.start : blend(READY, change(READY, CROUCH), smooth(g)),
    // A weapon in the left hand is posed in a mirror; the crouch above is already drawn for the hand it is in.
    from = posed(bothOf(holds)?.main === "L" ? mirrored(start) : start, holds);
  const to = modeBones(form, mode),
    q = {} as Record<Bone, Quaternion>,
    at = {} as Record<Bone, Vector3>,
    size: Partial<Record<Bone, Vector3>> = {};
  for (const b of BONES) {
    const d: Route = to[b.name] ?? { pos: [0, 0, 0], rot: [0, 0, 0], when: [0.1, 0.8] },
      e = clock ? clock.part(b.name) : u >= 1 ? 1 : swing((u - d.when[0]) / (d.when[1] - d.when[0]));
    const start = from.q[b.name],
      goal = quat(d.rot),
      rest = new Vector3(...b.local),
      a = from.at[b.name] ?? rest,
      z = rest.clone().add(new Vector3(...d.pos)),
      r = clamp(e);
    q[b.name] = d.via?.rot ? start.clone().slerp(quat(d.via.rot), r).slerp(quat(d.via.rot).slerp(goal, r), r) : start.clone().slerp(goal, r);
    if (e > 1) q[b.name].slerp(goal.clone().multiply(start.clone().invert()).multiply(goal), e - 1);
    at[b.name] = a.clone().lerp(z, e);
    if (d.via?.pos)
      at[b.name].addScaledVector(
        rest
          .clone()
          .add(new Vector3(...d.via.pos))
          .sub(a.clone().lerp(z, 0.5)),
        4 * r * (1 - r) * 0.75,
      );
  }
  if (!clock) at.hips.y += FORMS[form].leap * Math.sin(Math.PI * u);
  // It rocks about its axles, or about its middle in the air, and not about the hips: the nose would swing too far.
  const calm = new Matrix4().compose(at.hips, q.hips, new Vector3(1, 1, 1)),
    rock = new Quaternion().setFromEuler(new Euler(-pitch * DEG, yaw * DEG, bank * DEG, "YXZ")),
    middle = form === "tank" ? new Vector3(0, 10, -3) : at.hips.clone().add(new Vector3(0, 0, 7));
  at.hips
    .sub(middle)
    .applyQuaternion(rock)
    .add(middle)
    .add(new Vector3(0, bob, push));
  q.hips = rock.multiply(q.hips);
  const steady = new Matrix4()
    .compose(at.hips, q.hips, new Vector3(1, 1, 1))
    .invert()
    .multiply(new Matrix4().makeTranslation(0, 0, push))
    .multiply(calm);

  // A long thing goes into the hand along its length first, then what is left of it.
  const long = Math.max(HIDDEN, 1 - smooth(g / 0.75)),
    thin = Math.max(HIDDEN, 1 - smooth((g - 0.4) / 0.6));
  for (const S of ["L", "R"] as const) {
    size[`grip.${S}`] = holds[`hand.${S}`]?.hold === "gun" ? new Vector3(thin, long, thin) : new Vector3(thin, thin, long); // a gun points down its bone
    size[`shield.${S}`] = new Vector3(thin, thin, thin);
  }
  // Each part of the form has its bone where the form has the bone above it, but upright: +Y is up and +Z is ahead for all of them.
  const above = new Map<Bone, Matrix4>(),
    order = [...new Set(slotsOf(form).map((s) => SLOTS[s].type))];
  for (const slot of slotsOf(form)) {
    const { parent } = BONE[slot],
      { type } = SLOTS[slot],
      M = above.get(parent!) ?? goalOf(to, parent),
      back = new Quaternion().setFromRotationMatrix(M).invert(),
      t = clamp((u - OUT.from - OUT.next * order.indexOf(type)) / OUT.long);
    above.set(parent!, M);
    q[slot] = back;
    if (SLOT_TYPES[type].ground) {
      at[slot] = new Vector3(0, -M.elements[13]!, 0).applyQuaternion(back).applyMatrix4(steady); // wheels hang from the hips
      q[slot] = new Quaternion().setFromRotationMatrix(steady).multiply(back);
    }
    if (kick[slot]) at[slot] = new Vector3(0, 0, -kick[slot]).applyQuaternion(back);
    size[slot] = new Vector3().setScalar(Math.max(HIDDEN, clock ? clock.slot(slot, order.indexOf(type)) : swing(t)));
  }
  if (aim) {
    // The pack is the back of the turret: it turns about the same upright line, through the neck.
    const neck = at.head.clone(),
      turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), aim * DEG); // the chest lies on its back: its +z is up
    for (const b of ["head", "back"] as const) {
      at[b].sub(neck).applyQuaternion(turn).add(neck);
      q[b].premultiply(turn);
    }
  }
  return { q, at, size };
}
/** Where a bone is when the form is complete. */
const goalOf = (to: ReturnType<typeof modeBones>, bone: Bone | null): Matrix4 => {
  if (!bone) return new Matrix4();
  const { parent, local } = BONE[bone],
    { pos = [0, 0, 0], rot = [0, 0, 0] } = to[bone] ?? {};
  return goalOf(to, parent).multiply(new Matrix4().compose(new Vector3(...local).add(new Vector3(...pos)), quat(rot), new Vector3(1, 1, 1)));
};
const quat = (r: Vec3) => new Quaternion().setFromEuler(new Euler(r[0] * DEG, r[1] * DEG, r[2] * DEG));

/** One shot: when, and from which empty point it flies along +z. */
export interface Shot {
  at: number;
  from: string;
}
/** A move of one robot: what CLIPS or a form says, and what follows from what he carries. */
export interface Clip extends Omit<SharedClip, "group" | "pose" | "both" | "shots" | "sideways"> {
  group: SharedClip["group"] | FormName;
  shots?: Shot[];
  /** The slots whose parts do the hurting. */
  strikes?: SlotName[];
  sample: (t: number) => Sample;
}
/** When the gun in each slot fires. Its barrels share the shots, so each one fires. */
type Fire = Partial<Record<SlotName, readonly number[]>>;
const shotsOf = (fire: Fire, guns: Guns): Shot[] =>
  (Object.entries(fire) as [SlotName, readonly number[]][])
    .flatMap(([slot, times]) => {
      const barrels = Array.from({ length: guns[slot] ?? 0 }, (_, k) => k);
      return times.flatMap((at, i) => barrels.filter((k) => k % times.length === i % barrels.length).map((k) => ({ at, from: muzzleName(slot, k) })));
    })
    .sort((a, b) => a.at - b.at);

const wave = (t: number) => Math.sin(t * Math.PI * 2),
  /** Up between a and b, and down again between c and d. */
  bump = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c))),
  /** A thing that was struck at 0: it swings to 1, a little the other way, and is still after `long` seconds. */
  ring = (t: number, wide = 0.6, long = 0.9) => {
    const w = (2 * Math.PI) / wide,
      swing = (x: number) => Math.exp(-5 * x) * Math.sin(w * x),
      top = Math.atan(w / 5) / w; // when it is farthest out
    return t <= 0 ? 0 : (swing(t) / swing(top)) * (1 - smooth((t - long + 0.2) / 0.2));
  },
  /** Back in one frame, home slowly: a quick return looks light. `long` is when it is home. */
  recoil = (t: number, long: number) =>
    t <= 0 ? 0 : Math.min(1, t * FPS) * Math.exp(-7 * Math.max(0, t - 1 / FPS)) * (1 - smooth((t - long + 0.15) / 0.15));
type FormClip = Omit<Clip, "group" | "shots" | "sample"> & { fire?: Fire; doing: (t: number) => Doing };
const SIDE_FIRE = { L: [0.1, 0.4], R: [0.25, 0.55] },
  TOP_FIRE = [0.1, 0.2, 0.3],
  /** The kick of a gun that fires more than once. */
  kicks = (t: number, times: readonly number[], long: number) => Math.max(...times.map((x) => recoil(t - x, long)));
/** What a form does once it is complete. Every one-shot starts and ends on the resting pose. */
export const FORM_CLIPS: Record<FormName, Record<string, FormClip>> = {
  ship: {
    ship: { what: "It hovers.", time: 2.4, loop: true, doing: (t) => ({ bob: wave(t / 1.2) * 1.4, bank: wave(t / 2.4) * 5 }) },
    // Up, or a wing goes through the ground.
    "ship-roll": {
      what: "One full roll.",
      time: 1.1,
      free: 0.85,
      doing: (t) => ({
        bank: 14 * bump(t, 0, 0.16, 0.16, 0.36) - 360 * smooth((t - 0.16) / 0.6) - 9 * bump(t, 0.6, 0.78, 0.78, 1.1), // the other way first, and a little too far
        bob: 28 * bump(t, 0.12, 0.42, 0.5, 0.95),
      }),
    },
    "ship-boost": {
      what: "It gathers, then leaps ahead.",
      time: 1.2,
      free: 0.7,
      doing: (t) => {
        const back = bump(t, 0, 0.27, 0.3, 0.37),
          go = bump(t, 0.3, 0.4, 0.62, 1.2);
        return { push: 22 * go - 9 * back, pitch: 9 * back - 9 * go, bob: 2 * go - 2 * back, bank: 2 * go * wave(t * 7.5) };
      },
    },
    "ship-fire": {
      what: "The bow gun, once. Nothing holds a ship, so it is pushed far back.",
      time: 0.9,
      free: 0.5,
      fire: { "ship-gun": [0.1] },
      doing: (t) => ({
        kick: { "ship-gun": 6 * recoil(t - 0.1, 0.5) },
        pitch: 9 * ring(t - 0.1 - 1 / FPS, 0.6, 0.75),
        push: -15 * recoil((t - 0.1) * 0.6, 0.45),
      }),
    },
    "ship-fire-side": {
      what: "The side guns, left and right in turn.",
      time: 1,
      free: 0.7,
      fire: { "ship-side-gun.L": SIDE_FIRE.L, "ship-side-gun.R": SIDE_FIRE.R },
      doing: (t) => {
        const L = (at: number) => kicks(at, SIDE_FIRE.L, 0.35),
          R = (at: number) => kicks(at, SIDE_FIRE.R, 0.35),
          late = t - 1 / FPS, // the hull goes after the barrels: a shot leaves straight
          turn = L(late) - R(late);
        return {
          kick: { "ship-side-gun.L": 4 * L(t), "ship-side-gun.R": 4 * R(t) },
          yaw: 5 * turn,
          bank: -9 * turn,
          push: -4 * Math.max(L(late), R(late)),
        };
      },
    },
  },
  tank: {
    tank: { what: "It stands, and the engine shakes it.", time: 1.2, loop: true, doing: (t) => ({ bob: Math.abs(wave(t / 1.2)) * 0.35 }) },
    "tank-drive": {
      what: "It drives.",
      time: 0.8,
      loop: true,
      speed: 60,
      doing: (t) => ({ bob: Math.abs(wave(t / 0.8)) * 0.9, bank: wave(t / 0.8) * 1.2 }),
    },
    "tank-turn": { what: "The turret looks left and right.", time: 2.4, doing: (t) => ({ aim: 45 * wave(t / 2.4) }) },
    "tank-fire": {
      what: "The cannon, once. The hull rocks on its wheels.",
      time: 1.1,
      free: 0.6,
      fire: { "tank-gun": [0.1] },
      doing: (t) => ({ kick: { "tank-gun": 6 * recoil(t - 0.1, 0.75) }, pitch: 5 * ring(t - 0.1 - 1 / FPS), push: -6 * recoil(t - 0.1, 0.8) }),
    },
    "tank-fire-top": {
      what: "The small gun on the turret, three quick shots.",
      time: 0.6,
      free: 0.45,
      fire: { "tank-top-gun": TOP_FIRE },
      doing: (t) => ({ kick: { "tank-top-gun": 2.5 * kicks(t, TOP_FIRE, 0.2) }, pitch: 0.8 * kicks(t - 1 / FPS, TOP_FIRE, 0.25) }),
    },
    "tank-ram": {
      what: "Backs up and runs into the enemy.",
      time: 1.4,
      hit: 0.567,
      danger: [0.5, 0.667],
      free: 1,
      strikes: ["tank-plate", "tank-wheel.L", "tank-wheel.R"],
      doing: (t) => {
        const back = bump(t, 0, 0.4, 0.45, 0.6),
          go = smooth((t - 0.47) / 0.1) ** 2 * (1 - smooth((t - 0.75) / 0.6));
        return { push: 17 * go - 9 * back, pitch: 4 * back - 4 * ring(t - 0.567, 0.5, 0.7) };
      },
    },
    "tank-hit": {
      what: "Takes a blow.",
      time: 0.7,
      doing: (t) => ({ bank: 4.5 * ring(t, 0.5, 0.7), pitch: 3 * ring(t, 0.5, 0.7), push: -6 * recoil(t - 1 / FPS, 0.6) }),
    },
  },
};
/** What a form can do: to-<form>, <form> (a loop), its own moves, from-<form>. A gun that is not there has no move. */
export function modeClips({ modes, holds, guns }: Mover): Record<string, Clip> {
  const out: Record<string, Clip> = {};
  for (const [form, mode] of Object.entries(modes ?? {}) as [FormName, Mode][]) {
    out[`to-${form}`] = { group: form, what: `The robot becomes a ${form}.`, time: TIME, sample: (t) => modeAt(form, mode, t / TIME, { holds }) };
    for (const [name, { fire, doing, ...clip }] of Object.entries(FORM_CLIPS[form])) {
      const shots = fire && guns && shotsOf(fire, guns);
      if (shots && !shots.length) continue;
      const hit = clip.hit ?? shots?.[0]?.at;
      out[name] = {
        ...clip,
        group: form,
        ...(hit && { hit }),
        ...(shots && { shots }),
        sample: (t) => modeAt(form, mode, 1, { holds, ...doing(t) }),
      };
    }
    out[`from-${form}`] = { group: form, what: "And back to the robot.", time: TIME, sample: (t) => modeAt(form, mode, 1 - t / TIME, { holds }) };
  }
  return out;
}

/** Does this move make sense for a thing held like this? A gun is never swung and a blade is never aimed. */
export const suits = ({ needs }: Pick<SharedClip, "needs">, hold: Need) => !needs || needs.includes(hold);
/** Everything it can play: the shared moves that fit what it carries, and what its forms add. */
export function clipsOf(mover: Mover = {}): Record<string, Clip> {
  const { holds = {}, guns } = mover,
    both = bothOf(holds),
    launchers = (Object.keys(guns ?? {}) as SlotName[]).filter((slot) => SLOTS[slot].type !== "hand" && !SLOT_TYPES[SLOTS[slot].type].form),
    out: Record<string, Clip> = {};
  for (const [name, { both: own, sideways, ...shared }] of Object.entries(CLIPS)) {
    // The hand that does it: the right one, if what it holds will do.
    const { needs } = shared,
      hand = needs && (["hand.R", "hand.L"] as const).find((slot) => holds[slot] && suits(shared, holds[slot].hold)),
      launch = !!launchers.length && needs?.includes("launcher");
    if (guns && needs && !hand && !launch) continue;
    const { pose, shots: times, ...clip } = { ...shared, ...(both && own?.[kindOf(both)]) }, // two hands have their own clock
      flip = sideways ? both?.main === "L" : !both && hand === "hand.L", // a weapon in both hands is turned round by solveBoth
      shots = times && guns && shotsOf(Object.fromEntries((hand ? [hand] : launchers).map((slot) => [slot, times])), guns),
      hit = clip.hit ?? times?.[0];
    out[name] = {
      ...clip,
      ...(hit && { hit }),
      ...(shots?.length && { shots }),
      ...(clip.danger && hand && { strikes: [hand] }),
      sample: (t) => posed(flip ? mirrored(pose(t)) : pose(t), holds),
    };
  }
  return { ...out, ...modeClips(mover) };
}
/** A clip at any time -> {q, at}. at holds joint positions in the parent's space, in u. */
export const sample = (clip: Pick<Clip, "sample">, t: number): Sample => clip.sample(t);

/** Clips as three.js AnimationClips. */
export function makeClips(mover: Mover = {}): AnimationClip[] {
  const { modes } = mover;
  return Object.entries(clipsOf(mover)).map(([name, c]) => {
    const n = Math.round(c.time * FPS),
      times: number[] = [],
      rot: Partial<Record<Bone, number[]>> = {},
      pos: Partial<Record<Bone, number[]>> = {},
      size: Partial<Record<Bone, number[]>> = {};
    for (let i = 0; i <= n; i++) {
      const t = (c.time * i) / n,
        s = sample(c, c.loop && i === n ? 0 : t);
      times.push(t);
      for (const b of BONES) {
        const a = (rot[b.name] ??= []),
          v = s.q[b.name];
        if (i && v.x * a.at(-4)! + v.y * a.at(-3)! + v.z * a.at(-2)! + v.w * a.at(-1)! < 0) v.set(-v.x, -v.y, -v.z, -v.w);
        a.push(v.x, v.y, v.z, v.w);
        // Shared clips slide only the hips. On a mech with a form they also state every joint a form moves, and what hides, so blending back is clean.
        const at = s.at[b.name] ?? (modes ? new Vector3(...b.local) : null);
        if (modes && (/^(grip|shield)/.test(b.name) || isFormBone(b.name)))
          (size[b.name] ??= []).push(...(s.size?.[b.name] ?? sizeOf(b.name)).toArray());
        if (at) (pos[b.name] ??= []).push(...at.clone().multiplyScalar(U).toArray());
      }
    }
    const tracks = [
      ...Object.entries(size).map(([b, v]) => new VectorKeyframeTrack(runtimeName(b) + ".scale", times, v)),
      ...Object.entries(pos).map(([b, v]) => new VectorKeyframeTrack(runtimeName(b) + ".position", times, v)),
      ...Object.entries(rot).map(([b, v]) => new QuaternionKeyframeTrack(runtimeName(b) + ".quaternion", times, v)),
    ];
    const clip = new AnimationClip(name, c.time, tracks).optimize();
    clip.userData = {
      loop: !!c.loop,
      ...(c.speed && { speed: +(c.speed * U).toFixed(3) }),
      ...(c.hit && { hit: c.hit }),
      ...(c.danger && { danger: c.danger }),
      ...(c.shots && { shots: c.shots }),
      ...(c.free && { free: c.free }),
      ...(c.needs && { needs: c.needs }),
      ...(c.group in FORM_CLIPS && { form: c.group }),
    };
    return clip;
  });
}
