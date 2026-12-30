// Transforming mechs. A form is a second pose of the SAME bones. The body only slides and turns: no part of it changes size.
// Two things do hide: what the hands and arms carry goes away before the fold, and the parts of the form come out after it.
// In the blueprint:  modes: { ship: { nose: "pack", bones: { back: { pos: [0, 9, 4], rot: [0, 0, 0], when: [0.5, 0.9] } } } }
//   pos   how far the joint slides from its rest place, along its parent's axes
//   rot   how the bone is turned from rest
//   when  [start, end] of its move, as shares of the whole change. Staggered moves look mechanical; all at once looks like melting.
// What the blueprint leaves out comes from FORMS below.
import { AnimationClip, Euler, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { BONE, BONES, HIDDEN, U, isFormBone, runtimeName } from "./skeleton.ts";
import { CLIPS, type Pose, type PoseChange, READY, type SharedClip, blend, change, solve } from "./clips.ts";
import { type Both, type Second, kindOf, mirrored, solveBoth } from "./both.ts";
import { SLOTS, SLOT_TYPES, slotsOf } from "./slots.ts";
import type { Bone, Fold, FormName, Hold, Mode, SlotName, Vec3 } from "./types.ts";

const DEG = Math.PI / 180,
  FPS = 30;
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
/** What moves: what its hands hold, and what it can become. An Assembly is one. */
export interface Mover {
  holds?: Holds;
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
  /** Degrees it leans over to its left, and u it is higher than it should be. */
  bank?: number;
  bob?: number;
  /** A turret: degrees it turns to its left, and u the gun jumps back. */
  aim?: number;
  kick?: number;
}
export function modeAt(form: FormName, mode: Mode, k: number, { holds = {}, bank = 0, bob = 0, aim = 0, kick = 0 }: Doing = {}): Sample {
  const g = clamp(k / START),
    u = k >= 1 ? 1 : clamp((k - START) / (1 - START)),
    start = blend(READY, change(READY, CROUCH), smooth(g)),
    // A weapon in the left hand is posed in a mirror; the crouch above is already drawn for the hand it is in.
    from = posed(bothOf(holds)?.main === "L" ? mirrored(start) : start, holds);
  const to = modeBones(form, mode),
    q = {} as Record<Bone, Quaternion>,
    at = {} as Record<Bone, Vector3>,
    size: Partial<Record<Bone, Vector3>> = {};
  for (const b of BONES) {
    const d: Route = to[b.name] ?? { pos: [0, 0, 0], rot: [0, 0, 0], when: [0.1, 0.8] },
      e = u >= 1 ? 1 : swing((u - d.when[0]) / (d.when[1] - d.when[0]));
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
  at.hips.y += FORMS[form].leap * Math.sin(Math.PI * u) + bob;
  q.hips = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), bank * DEG).multiply(q.hips);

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
    if (SLOT_TYPES[type].ground) at[slot] = new Vector3(0, -M.elements[13]!, 0).applyQuaternion(back);
    size[slot] = new Vector3().setScalar(Math.max(HIDDEN, swing(t)));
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
  if (kick) at["tank-gun"] = new Vector3(0, 0, -kick).applyQuaternion(q["tank-gun"]);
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

/** Any clip: posed by the shared rules, or sampled bone by bone. */
export type Clip = Omit<SharedClip, "pose"> &
  ({ pose: SharedClip["pose"]; sample?: undefined } | { sample: (t: number) => Sample; pose?: undefined });
/** What a form can do: to-<form>, <form> (a loop), its own moves, from-<form>. */
export function modeClips({ modes, holds }: Mover): Record<string, Clip> {
  const out: Record<string, Clip> = {},
    wave = (t: number) => Math.sin(t * Math.PI * 2);
  for (const [form, mode] of Object.entries(modes ?? {}) as [FormName, Mode][]) {
    const at = (doing: Doing) => modeAt(form, mode, 1, { holds, ...doing });
    out[`to-${form}`] = { time: TIME, sample: (t) => modeAt(form, mode, t / TIME, { holds }) };
    Object.assign(
      out,
      form === "ship"
        ? {
            ship: { time: 2.4, loop: true, sample: (t: number) => at({ bob: wave(t / 2.4) * 1.8, bank: wave(t / 2.4 - 0.2) * 5 }) },
            "ship-roll": { time: 0.8, sample: (t: number) => at({ bank: -360 * smooth(t / 0.8), bob: Math.sin((Math.PI * t) / 0.8) * 26 }) }, // up, or a wing goes through the ground
          }
        : {
            tank: { time: 1.2, loop: true, sample: (t: number) => at({ bob: Math.abs(wave(t / 1.2)) * 0.35 }) },
            "tank-drive": {
              time: 0.8,
              loop: true,
              speed: 60,
              sample: (t: number) => at({ bob: Math.abs(wave(t / 0.8)) * 0.9, bank: wave(t / 0.8) * 1.2 }),
            },
            "tank-turn": { time: 2.4, sample: (t: number) => at({ aim: 45 * wave(t / 2.4) }) },
            "tank-fire": {
              time: 0.8,
              hit: 0.1,
              sample: (t: number) => at({ kick: t < 0.1 ? 0 : 7 * Math.exp(-(t - 0.1) * 7) * (1 - smooth((t - 0.6) / 0.2)) }),
            },
          },
    );
    out[`from-${form}`] = { time: TIME, sample: (t) => modeAt(form, mode, 1 - t / TIME, { holds }) };
  }
  return out;
}

/** Everything it can play: the shared set, and what its forms add. */
export const clipsOf = ({ modes, holds }: Mover = {}): Record<string, Clip> => {
  const both = bothOf(holds);
  const shared = Object.entries(CLIPS).map(([name, { pose, both: own, ...c }]): [string, Clip] => {
    const play = (both && own?.[kindOf(both)]) ?? pose;
    return [name, { ...c, sample: (t) => posed(play(t), holds) }];
  });
  return { ...Object.fromEntries(shared), ...modeClips({ modes, holds }) };
};
/** Any clip at any time -> {q, at}. at holds joint positions in the parent's space, in u. */
export function sample(clip: Clip, t: number): Sample {
  if (clip.sample) return clip.sample(t);
  return posed(clip.pose(t));
}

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
      ...(c.use && { use: c.use }),
    };
    return clip;
  });
}
