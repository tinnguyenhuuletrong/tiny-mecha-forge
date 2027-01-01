// Transforming mechs. A form is a second pose of the SAME bones. The body only slides and turns: no part of it changes size.
// Two things do hide: what the hands and arms carry goes away before the fold, and the parts of the form come out after it.
// In the blueprint:  modes: { ship: { nose: "pack", bones: { back: { pos: [0, 9, 4], rot: [0, 0, 0], when: 0.3 } } } }
//   pos   how far the joint slides from its rest place, along its parent's axes
//   rot   how the bone is turned from rest
//   when  when it starts, as a share of the jump. How long it takes comes from its mass, see flight.ts.
// What the blueprint leaves out comes from FORMS below.
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import { BONE, BONES, HIDDEN, type Joint, isFormBone } from "./skeleton.ts";
import { type Pose, READY, solve } from "./pose.ts";
import { type Both, type Second, solveBoth } from "./both.ts";
import { SLOTS, SLOT_TYPES, slotsOf } from "./slots.ts";
import type { Bone, Fold, FormName, Hold, Mode, SlotName, Vec3 } from "./types.ts";

const DEG = Math.PI / 180;
/**
 * "ship" lies the mech face down: its back becomes the deck, the top of its head points forward, its soles are the engines.
 * So on every bone: bone +Y = ship forward, bone -Z = ship up, bone +X = ship left.
 */
type Folds = Partial<Record<Bone, Fold>>;
export const FORMS: Record<FormName, Folds> = {
  // No `when`: it turns with the body, so a head that turns back as much as the body turns stays upright all the way.
  // A chain, not a melt: arms tuck, the body tips over, the head sinks, the legs trail out straight, the cowl slides over, wings open, soles lock.
  ship: {
    hips: { pos: [0, 2, -4], rot: [90, 0, 0] },
    "upperArm.L": { when: 0, via: { rot: [0, 0, 56] } },
    "foreArm.L": { when: 0 },
    "hand.L": { pos: [0, 7.5, 0], when: 0.06 },
    "shoulder.L": { when: 0 },
    "shield.L": { when: 0 },
    chest: { when: 0 },
    head: { rot: [-90, 0, 0] },
    "upperLeg.L": { when: 0.09 },
    "lowerLeg.L": { when: 0.12 },
    "skirtF.L": { when: 0.12 },
    "skirtS.L": { when: 0.12 },
    skirtB: { when: 0.17 },
    back: { when: 0.23 },
    "wing.L": { rot: [0, 0, 48], when: 0.41 },
    "foot.L": { rot: [62, 0, 0], when: 0.47 },
    "drone.L": { pos: [8, -46, 4], when: 0.17 },
  },
  // He sits down and leans right back: the chest is the deck, the legs lie along it, the head and the pack stay upright as the turret.
  tank: {
    hips: { pos: [0, -17, 2], rot: [-90, 0, 0] },
    "upperArm.L": { pos: [3, 2, 4], when: 0, via: { rot: [0, 0, 40] } },
    "foreArm.L": { when: 0 },
    "hand.L": { pos: [0, 7.5, 0], when: 0.06 },
    "shoulder.L": { pos: [2, 1, -1], when: 0 },
    "shield.L": { when: 0 },
    chest: { when: 0.03 },
    head: { pos: [0, 3, 16], rot: [90, 0, 0] }, // high enough to turn over the shoulders
    back: { pos: [0, 19, 34], rot: [90, 0, 0] },
    "upperLeg.L": { pos: [10, 24, -6], when: 0.17 },
    "lowerLeg.L": { when: 0.17 },
    "foot.L": { rot: [90, 0, 0] },
    "skirtF.L": { when: 0.12 },
    "skirtS.L": { when: 0.12 },
    skirtB: { pos: [0, 4, 5], when: 0.17 },
    "drone.L": { pos: [8, -30, 4], when: 0.17 },
  },
};
/** A form of one robot: with the place where its gun stands, if only that turns. */
export type Formed = Mode & { pivot?: Vec3 };
export type Modes = Partial<Record<FormName, Formed>>;
/** A weapon in a fist: how it is held, and where the other hand closes, if it is free to. */
export interface Held {
  hold: Hold;
  second?: Second;
}
export type Holds = Partial<Record<SlotName, Held>>;
/** The weapon that takes both hands, if there is one. */
export function bothOf(holds?: Holds): Both | null {
  for (const [slot, h] of Object.entries(holds ?? {}))
    if (h.second && h.hold !== "staff" && h.hold !== "palm") return { hold: h.hold, second: h.second, main: slot.slice(-1) as "L" | "R" };
  return null;
}
/** How far a staff leans away from the face, in degrees. */
export const STAFF_LEAN = 16;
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

type Route = Required<Pick<Fold, "pos" | "rot">> & Pick<Fold, "via" | "when">;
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
  for (const src of [FORMS[form], mode.bones ?? {}] as Folds[])
    for (const [name, d] of Object.entries(src) as [Bone, Fold][]) {
      const f: Route = (out[name] = { pos: [0, 0, 0], rot: [0, 0, 0], ...out[name], ...d });
      const r = `${name.slice(0, -2)}.R` as Bone;
      if (name.endsWith(".L") && !(src === mode.bones && src[r]))
        out[r] = {
          pos: slid(f.pos),
          rot: turned(f.rot),
          ...(f.when !== undefined && { when: f.when }),
          ...(f.via && { via: { ...(f.via.pos && { pos: slid(f.via.pos) }), ...(f.via.rot && { rot: turned(f.via.rot) }) } }),
        };
    }
  return out;
}
export const clamp = (t: number) => Math.min(1, Math.max(0, t)),
  smooth = (t: number) => {
    t = clamp(t);
    return t * t * (3 - 2 * t);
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
export function worldMatrices({ q, at, size }: Sample, joints: readonly Joint[] = BONES): Record<Bone, Matrix4> {
  const m = {} as Record<Bone, Matrix4>;
  for (const b of joints) {
    const l = new Matrix4().compose(at[b.name] ?? new Vector3(...b.local), q[b.name], size?.[b.name] ?? sizeOf(b.name));
    m[b.name] = b.parent ? m[b.parent].clone().multiply(l) : l;
  }
  return m;
}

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
  /** How well these guns keep pointing ahead while the body rocks: 0 not at all, 1 fully. */
  level?: number;
}
/** How far he is on his way from the robot to the form, everything from 0 to 1. */
export interface Folding {
  /** The robot he starts from. */
  start: Pose;
  /** How far what he carries is hidden. */
  hide: number;
  part: (bone: Bone) => number;
  /** A part of the form. `order` counts the kinds of slot: they come out one after the other. */
  slot: (order: number) => number;
}
const DONE: Folding = { start: READY, hide: 1, part: () => 1, slot: () => 1 };
/** The pose of a form, or one on the way to it. */
export function modeAt(
  form: FormName,
  mode: Formed,
  { holds = {}, bank = 0, pitch = 0, yaw = 0, bob = 0, push = 0, aim = 0, kick = {}, level = 0 }: Doing = {},
  { start: robot, hide, part, slot: out }: Folding = DONE,
): Sample {
  const from = posed(robot, holds),
    to = modeBones(form, mode),
    q = {} as Record<Bone, Quaternion>,
    at = {} as Record<Bone, Vector3>,
    size: Partial<Record<Bone, Vector3>> = {};
  for (const b of BONES) {
    const d: Route = to[b.name] ?? { pos: [0, 0, 0], rot: [0, 0, 0] },
      e = part(b.name),
      start = from.q[b.name],
      goal = quat(d.rot),
      rest = new Vector3(...b.local),
      a = from.at[b.name] ?? rest,
      z = rest.clone().add(new Vector3(...d.pos));
    q[b.name] = d.via?.rot ? start.clone().slerp(quat(d.via.rot), e).slerp(quat(d.via.rot).slerp(goal, e), e) : start.clone().slerp(goal, e);
    at[b.name] = a.clone().lerp(z, e);
    if (d.via?.pos)
      at[b.name].addScaledVector(
        rest
          .clone()
          .add(new Vector3(...d.via.pos))
          .sub(a.clone().lerp(z, 0.5)),
        4 * e * (1 - e) * 0.75,
      );
  }
  // It rocks about its axles, or about its middle in the air, and not about the hips: the nose would swing too far.
  const calm = new Matrix4().compose(at.hips, q.hips, new Vector3(1, 1, 1)),
    rock = new Quaternion().setFromEuler(new Euler(-pitch * DEG, yaw * DEG, bank * DEG, "YXZ")),
    straight = rock.clone().invert().multiply(rock.clone().slerp(new Quaternion(), level)),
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
  const long = Math.max(HIDDEN, 1 - smooth(hide / 0.75)),
    thin = Math.max(HIDDEN, 1 - smooth((hide - 0.4) / 0.6));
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
      back = new Quaternion().setFromRotationMatrix(M).invert();
    above.set(parent!, M);
    q[slot] = back;
    if (SLOT_TYPES[type].ground) {
      at[slot] = new Vector3(0, -M.elements[13]!, 0).applyQuaternion(back).applyMatrix4(steady); // wheels hang from the hips
      q[slot] = new Quaternion().setFromRotationMatrix(steady).multiply(back);
    }
    if (slot in kick) {
      at[slot] = new Vector3(0, 0, -kick[slot]!).applyQuaternion(back);
      q[slot] = back.clone().multiply(straight);
    }
    size[slot] = new Vector3().setScalar(Math.max(HIDDEN, out(order.indexOf(type))));
  }
  const made: Sample = { q, at, size };
  return aim ? turnTurret(made, mode, aim) : made;
}
/** The bones that turn in a tank, with all that hangs from them. */
export const turretOf = ({ turret }: Mode): Bone[] => (turret === "gun" ? ["tank-gun"] : ["head", "back"]);
/** Turns the turret of a tank by so many degrees to its left. The pack is its back: it turns about the same upright line, through the neck. */
export function turnTurret(s: Sample, mode: Formed, deg: number): Sample {
  const bones = turretOf(mode),
    deck = new Quaternion().setFromRotationMatrix(goalOf(modeBones("tank", mode), BONE[bones[0]!].parent)).invert(),
    turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0).applyQuaternion(deck), deg * DEG),
    middle = mode.pivot ? new Vector3(...mode.pivot).applyQuaternion(deck) : s.at[bones[0]!]!.clone(),
    q = { ...s.q },
    at = { ...s.at };
  for (const b of bones) {
    at[b] = at[b]!.clone().sub(middle).applyQuaternion(turn).add(middle);
    q[b] = turn.clone().multiply(q[b]);
  }
  return { ...s, q, at };
}
/** Where a bone is when the form is complete. */
const goalOf = (to: ReturnType<typeof modeBones>, bone: Bone | null): Matrix4 => {
  if (!bone) return new Matrix4();
  const { parent, local } = BONE[bone],
    { pos = [0, 0, 0], rot = [0, 0, 0] } = to[bone] ?? {};
  return goalOf(to, parent).multiply(new Matrix4().compose(new Vector3(...local).add(new Vector3(...pos)), quat(rot), new Vector3(1, 1, 1)));
};
const quat = (r: Vec3) => new Quaternion().setFromEuler(new Euler(r[0] * DEG, r[1] * DEG, r[2] * DEG));
