// Transforming mechs. A mode is a second pose of the SAME bones: nothing appears, vanishes or changes size.
// In the blueprint:  modes: { ship: { nose: "pack", bones: { back: { pos: [0, 9, 4], rot: [0, 0, 0], when: [0.5, 0.9] } } } }
//   pos   how far the joint slides from its rest place, along its parent's axes
//   rot   how the bone is turned from rest
//   when  [start, end] of its move, as shares of the whole change. Staggered moves look mechanical; all at once looks like melting.
// What the blueprint leaves out comes from the base form below.
import { AnimationClip, Euler, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { BONES, HOLDS, U, runtimeName } from "./skeleton.ts";
import { CLIPS, type Pose, type PoseChange, READY, type SharedClip, blend, change, solve } from "./clips.ts";
import { type Both, READY_CARRY, type Second, kindOf, mirrored, solveBoth } from "./both.ts";
import type { Bone, Fold, Hold, Mech, Mode, SlotName, Vec3 } from "./types.ts";

const DEG = Math.PI / 180,
  FPS = 30;
/** Seconds. The fold itself is 1.4 s, in the 25 to 40 frames film shots use; stowing a weapon comes on top. */
const timeOf = (armed: boolean) => +(1.4 / (1 - stowShare(armed))).toFixed(2);

/**
 * "ship" lies the mech face down: its back becomes the deck, the top of its head points forward, its soles are the engines.
 * So on every bone: bone +Y = ship forward, bone -Z = ship up, bone +X = ship left.
 */
type Folds = Partial<Record<Bone, Fold>>;
export type FormName = "ship" | "none" | "tank" | "tower" | "prone";
export const FORMS: Record<FormName, Folds> = {
  // A chain, not a melt: arms tuck, the body tips over, the head sinks, the legs trail out straight, the cowl slides over, wings open, soles lock.
  ship: {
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
  none: { hips: { when: [0.2, 0.75] } },
  // STUDY. Sits down and leans right back: chest = deck, legs = tracks straight ahead, head and pack stay upright = turret, gun on the deck.
  tank: {
    hips: { pos: [0, -20, 2], rot: [-90, 0, 0], when: [0.12, 0.56] },
    "upperArm.L": { pos: [3, 2, 7], when: [0, 0.3], via: { rot: [0, 0, 40] } },
    "foreArm.L": { when: [0.04, 0.34] },
    "hand.L": { pos: [0, 7.5, 0], when: [0.16, 0.42] },
    "shoulder.L": { pos: [2, 1, 7], when: [0, 0.3] },
    "shield.L": { when: [0.06, 0.4] },
    chest: { when: [0.12, 0.44] },
    head: { pos: [0, 0, -2], rot: [90, 0, 0], when: [0.06, 0.5] },
    back: { pos: [0, 19, 9], rot: [90, 0, 0], when: [0.12, 0.56] },
    "upperLeg.L": { pos: [10, 24, -6], when: [0.3, 0.7] },
    "lowerLeg.L": { when: [0.3, 0.7] },
    "foot.L": { rot: [90, 0, 0], when: [0.12, 0.56] },
    "skirtF.L": { when: [0.24, 0.56] },
    "skirtS.L": { when: [0.24, 0.56] },
    skirtB: { pos: [0, 4, 5], when: [0.3, 0.6] },
    "drone.L": { pos: [8, -30, 4], when: [0.3, 0.9] },
  },
  // STUDY. "Sit-down": the torso stays upright and sinks between two flat legs, the head sinks into the collar, the gun looks out of the chest.
  tower: {
    hips: { pos: [0, -22, 0], when: [0.12, 0.5] },
    chest: { pos: [0, -9, 0], when: [0.5, 0.8] },
    head: { pos: [0, -11, 0], when: [0.6, 0.9] },
    back: { pos: [0, -2, 0], when: [0.5, 0.8] },
    "upperArm.L": { pos: [0, -2, 0], when: [0, 0.3] },
    "foreArm.L": { rot: [-90, 0, 0], when: [0.04, 0.34] },
    "hand.L": { pos: [0, 7.5, 0], when: [0.16, 0.42] },
    "shoulder.L": { when: [0.1, 0.4] },
    "upperLeg.L": {
      pos: [10, -1, -22],
      rot: [-90, 0, 0],
      when: [0.2, 0.6],
      via: { rot: [-45, 0, 20] },
    },
    "lowerLeg.L": { when: [0.2, 0.6] },
    "foot.L": { rot: [90, 0, 0], when: [0.24, 0.62] },
    "drone.L": { pos: [8, -30, 4], when: [0.3, 0.9] },
  },
  // STUDY. "All fours": face down like the ship, legs = rear tracks, arms = front tracks, head up in front.
  prone: {
    hips: { pos: [0, -18, -4], rot: [90, 0, 0], when: [0.12, 0.56] },
    "upperArm.L": { pos: [2, -2, 4], rot: [180, 0, 0], when: [0.1, 0.5] },
    "hand.L": { pos: [0, 7.5, 0], when: [0.16, 0.42] },
    head: { pos: [0, -4, -8], rot: [-90, 0, 0], when: [0.12, 0.56] },
    "upperLeg.L": { pos: [10, 4, 4], when: [0.3, 0.66] },
    "foot.L": { rot: [90, 0, 0], when: [0.6, 0.92] },
  },
};
/** What a form is, apart from its folds. */
export const TRAITS: Record<FormName, { leap: number; dock: "keel" | "deck" | "front" | false; ground: boolean }> = {
  ship: { leap: 34, dock: "keel", ground: false },
  none: { leap: 34, dock: "keel", ground: false },
  tank: { leap: 8, dock: "deck", ground: true },
  tower: { leap: 8, dock: "front", ground: true },
  prone: { leap: 8, dock: "keel", ground: true },
};
export const traits = (mode: Mode) => TRAITS[mode.base ?? "ship"];
/** STUDY: how much a form that stands on the ground has to go up or down for this armour. Found by assemble(). */
export const settled = new WeakMap<Mode, number>();

/** A weapon in a fist: how it is held, where its sliding end begins, and where it docks in each mode. */
export interface Held {
  hold: Hold;
  /** Module z at which the sliding end starts, if it has one. */
  tuck?: number;
  /** Where the other hand closes, if it is free to. */
  second?: Second;
  /** Mode -> its way from the fist to the ship. */
  docks?: Record<string, Dock>;
}
/**
 * The way of a stowed weapon, all of it from the chest joint. It locks on across the chest, under the chin, because there it
 * passes no face and no knee. Once the body has tipped over and the head is away, it turns on that lock until it lies along the keel.
 */
export interface Dock {
  /** The grip in the finished ship, and across the chest. */
  pos: Vec3;
  lock: Vec3;
  /** Which way the far end points while it lies across: 1 = to the left. */
  side: 1 | -1;
  /** Module z of its middle: that is what it turns about. */
  mid: number;
  /** How far in front of the chest it has to be to slide over the hull and not through it, at even steps of the fold. */
  rail: number[];
  /** How much higher the ship must fly to clear it. */
  lift: number;
  /** On a deck the far end points to the feet of the robot, and the weapon rolls so that its top stays up. */
  deck?: boolean;
  /** STUDY: out of the chest, along its +z. */
  front?: boolean;
}
/** The turn from across to along, then the push into its seat, in shares of the fold. */
const TURN = [0.44, 0.8] as const;
export const SEAT = [0.82, 0.94] as const;
/** The weapon's own space (+z = its far end), in the chest's, at share u of the fold. */
export function rideAt({ pos, lock, side, mid, rail, deck, front }: Dock, u: number): Matrix4 {
  const t = swing((u - TURN[0]) / (TURN[1] - TURN[0])),
    angle = (deck ? 1 + t : 1 - t) * 90 * DEG * -side,
    along = new Vector3(-Math.sin(angle), Math.cos(angle), 0).multiplyScalar(mid),
    at = new Vector3(lock[0] + side * mid, lock[1], 0).lerp(new Vector3(pos[0], pos[1] + (deck ? -mid : mid), 0), t).sub(along),
    i = Math.min(rail.length - 2, Math.floor(clamp(u) * (rail.length - 1))),
    over = rail[i]! + (rail[i + 1]! - rail[i]!) * smooth(clamp(u) * (rail.length - 1) - i),
    seat = smooth((u - SEAT[0]) / (SEAT[1] - SEAT[0]));
  if (front) {
    const q0 = new Quaternion().setFromRotationMatrix(
        new Matrix4().makeRotationZ(-side * 90 * DEG).multiply(new Matrix4().makeRotationX(-Math.PI / 2)),
      ),
      p0 = new Vector3(...lock).setZ(rail[0]!);
    return new Matrix4().compose(p0.lerp(new Vector3(...pos), t), q0.slerp(new Quaternion(), t), new Vector3(1, 1, 1));
  }
  return new Matrix4()
    .makeTranslation(at.x, at.y, over + (pos[2] - over) * seat)
    .multiply(new Matrix4().makeRotationZ(angle))
    .multiply(new Matrix4().makeRotationX(-Math.PI / 2))
    .multiply(new Matrix4().makeRotationZ(deck ? Math.PI * smooth((u - TURN[0]) / (TURN[1] - TURN[0])) : 0));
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
/** bone -> {pos, rot, when, via} for both sides, base form and blueprint combined. */
export function modeBones(mode: Mode): Partial<Record<Bone, Route>> {
  const out: Partial<Record<Bone, Route>> = {},
    turned = ([x, y, z]: Vec3): Vec3 => [x, -y, -z],
    slid = ([x, y, z]: Vec3): Vec3 => [-x, y, z];
  for (const src of [FORMS[mode.base ?? "ship"], mode.bones ?? {}] as Folds[])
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

/** Bone rotations and joint positions (u, in the parent's space). size only ever holds the sliding end of a weapon. */
export interface Sample {
  q: Record<Bone, Quaternion>;
  at: Partial<Record<Bone, Vector3>>;
  size?: Partial<Record<Bone, Vector3>>;
  /** With both hands on a weapon: how far the worse one falls short, in u. */
  miss?: number;
}
/** World matrix of each bone, in u. */
export function worldMatrices({ q, at, size }: Sample): Record<Bone, Matrix4> {
  const m = {} as Record<Bone, Matrix4>,
    one = new Vector3(1, 1, 1);
  for (const b of BONES) {
    const l = new Matrix4().compose(at[b.name] ?? new Vector3(...b.local), q[b.name], size?.[b.name] ?? one);
    m[b.name] = b.parent ? m[b.parent].clone().multiply(l) : l;
  }
  return m;
}

/**
 * The change, done to share k (0 = robot, 1 = mode). It goes the way film and game animators stage it:
 *   1 STOW   feet planted, sinking into a crouch: the blade or barrel slides in, the hands lay the weapon across the chest, it locks on
 *   2 LEAP   the crouch goes off; the body's own arc carries the change, so nothing has to swap on the spot
 *   3 FOLD   part after part turns on its own joint, each in its own `when`, so the eye can follow one thing to the next
 *   4 LOCK   the last parts snap home with a small overshoot, guns slide out again, and it settles
 * `when` in a blueprint counts within 2-4, so it means the same whatever the mech is holding.
 */
export const stowShare = (armed: boolean) => (armed ? 0.3 : 0.14);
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
const TO_CHEST = { fwd: 40, out: 10, in: 10, twist: 60, bend: 70 };
export function modeAt(
  mode: Mode,
  k: number,
  {
    bank = 0,
    bob = 0,
    aim = 0,
    kick = 0,
    holds = {},
    name = "",
  }: {
    bank?: number;
    bob?: number;
    aim?: number;
    kick?: number;
    holds?: Holds;
    name?: string;
  } = {},
): Sample {
  const armed = (Object.entries(holds) as [SlotName, Held][]).flatMap(([slot, h]) =>
    h.docks?.[name] ? [{ side: slot.slice(-1) as "L" | "R", h, dock: h.docks[name] }] : [],
  );
  const first = stowShare(armed.length > 0),
    g = clamp(k / first),
    u = k >= 1 ? 1 : clamp((k - first) / (1 - first)),
    crouch = change(READY, CROUCH);
  for (const a of armed) Object.assign(crouch[`arm${a.side}`], TO_CHEST);
  // Two hands bring it all the way: the crouch says where the middle between the fists has to be.
  const both = bothOf(holds);
  if (both && armed[0]) Object.assign(crouch.carry, across(both, rideAt(armed[0].dock, 0)));
  const start = blend(READY, crouch, smooth(both ? g / 0.95 : g));
  // A weapon in the left hand is posed in a mirror; the crouch above is already drawn for the hand it is in.
  const from = posed(both?.main === "L" ? mirrored(start) : start, holds),
    loose = armed.some((a) => a.h.hold === "staff") ? posed(start) : null; // a staff stands upright only until he brings it in
  if (loose) for (const b of BONES) from.q[b.name].slerp(loose.q[b.name], smooth(g / 0.6));
  const to = modeBones(mode),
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
  at.hips.y +=
    traits(mode).leap * Math.sin(Math.PI * u) +
    bob +
    smooth(u) * (settled.get(mode) ?? 0) +
    smooth(u) * Math.max(0, ...armed.map((a) => a.dock.lift));
  q.hips = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), bank * DEG).multiply(q.hips);

  // The turret of a tank: head, pack and gun turn about one upright line through the neck. `aim` in degrees, `kick` in u.
  const neck = at.head.clone(),
    turret = new Matrix4()
      .makeTranslation(neck.x, neck.y, neck.z)
      .multiply(new Matrix4().makeRotationZ(aim * DEG))
      .multiply(new Matrix4().makeTranslation(-neck.x, -neck.y, -neck.z));
  if (aim)
    for (const b of ["head", "back"] as const)
      turret
        .clone()
        .multiply(new Matrix4().compose(at[b], q[b], new Vector3(1, 1, 1)))
        .decompose(at[b], q[b], new Vector3());
  for (const { side, h, dock } of armed) {
    // The sliding end goes first. A gun runs out again once it is under the ship; a blade stays in.
    if (h.tuck !== undefined) {
      const short = h.hold === "gun" ? 0.3 : 0.02,
        s = 1 - (1 - short) * (smooth(g / 0.45) - (h.hold === "gun" ? smooth((u - 0.84) / 0.16) : 0)),
        gun = h.hold === "gun";
      size[`tip.${side}`] = gun ? new Vector3(1, s, 1) : new Vector3(1, 1, s); // module +z runs down the grip bone for a gun, forward for a blade
      at[`tip.${side}`] = (gun ? new Vector3(0, -1, 0) : new Vector3(0, 0, 1)).multiplyScalar(h.tuck * (1 - s));
    }
    // It turns level in the fist first, or a long blade would go up past the face. Then the fist sets it on the chest, and from there on it rides on the chest.
    const w = smooth((g - 0.45) / 0.5),
      m = worldMatrices({ q, at }),
      hand = m[`grip.${side}`],
      turn = HOLDS[h.hold][side].map((v) => v * DEG) as [number, number, number];
    const docked = m.chest
      .clone()
      .multiply(turret)
      .multiply(new Matrix4().makeTranslation(0, kick, 0))
      .multiply(rideAt(dock, u))
      .multiply(new Matrix4().makeRotationFromEuler(new Euler(...turn)).invert());
    const p0 = new Vector3(),
      q0 = new Quaternion(),
      p1 = new Vector3(),
      q1 = new Quaternion(),
      s = new Vector3();
    hand.decompose(p0, q0, s);
    docked.decompose(p1, q1, s);
    m[`hand.${side}`]
      .clone()
      .invert()
      .multiply(new Matrix4().compose(p0.lerp(p1, w), q0.slerp(q1, smooth(g / 0.6)), new Vector3(1, 1, 1)))
      .decompose(at[`grip.${side}`], q[`grip.${side}`], s);
  }
  return { q, at, size };
}
/** The two-handed carry that puts the weapon exactly there. */
function across({ hold, second, main }: Both, there: Matrix4) {
  const base = READY_CARRY[kindOf({ hold, second })],
    m = main === "R" ? 1 : -1,
    way = new Vector3(0, 0, 1).transformDirection(there).x * m,
    middle = new Vector3(...second.at).multiplyScalar(0.5).applyMatrix4(there);
  return {
    x: middle.x * m - base.x,
    y: middle.y - base.y,
    z: middle.z - base.z,
    turn: 90 * way - base.turn,
    pitch: -base.pitch,
    roll: -90 * way - base.roll,
  };
}
const quat = (r: Vec3) => new Quaternion().setFromEuler(new Euler(r[0] * DEG, r[1] * DEG, r[2] * DEG));

/** The clips a transforming mech adds: to-<mode>, <mode> (loop), <mode>-roll, from-<mode>. */
/** Any clip: posed by the shared rules, or sampled bone by bone. */
export type Clip = Omit<SharedClip, "pose"> &
  ({ pose: SharedClip["pose"]; sample?: undefined } | { sample: (t: number) => Sample; pose?: undefined });
export function modeClips(mech?: Pick<Mech, "modes"> | null, holds?: Holds): Record<string, Clip> {
  const out: Record<string, Clip> = {};
  for (const [name, mode] of Object.entries(mech?.modes ?? {})) {
    const armed = Object.values(holds ?? {}).some((h) => h.docks?.[name]),
      TIME = timeOf(armed),
      stowed = +(TIME * stowShare(armed)).toFixed(2);
    const wave = (t: number) => Math.sin(t * Math.PI * 2);
    out["to-" + name] = {
      time: TIME,
      ...(armed && { stowed }),
      sample: (t) => modeAt(mode, t / TIME, { holds, name }),
    };
    out[name] = {
      time: 2.4,
      loop: true,
      sample: (t) => modeAt(mode, 1, { holds, name, bob: wave(t / 2.4) * 1.8, bank: wave(t / 2.4 - 0.2) * 5 }),
    };
    if (traits(mode).ground) {
      const at = (o: { aim?: number; kick?: number; bob?: number; bank?: number }) => modeAt(mode, 1, { holds, name, ...o });
      out[name] = {
        time: 1.2,
        loop: true,
        sample: (t) => at({ bob: Math.abs(wave(t / 0.6)) * 0.35 }),
      };
      out[name + "-drive"] = {
        time: 0.8,
        loop: true,
        speed: 60,
        sample: (t) => at({ bob: Math.abs(wave(t / 0.4)) * 0.9, bank: wave(t / 0.8) * 1.2 }),
      };
      out[name + "-turn"] = {
        time: 2.4,
        sample: (t) => at({ aim: 45 * Math.sin((t / 2.4) * Math.PI * 2) }),
      };
      out[name + "-fire"] = {
        time: 0.8,
        hit: 0.1,
        sample: (t) => at({ kick: t < 0.1 ? 0 : 9 * Math.exp(-(t - 0.1) * 7) * (1 - smooth((t - 0.6) / 0.2)) }),
      };
    } else
      out[name + "-roll"] = {
        time: 0.8,
        sample: (t) => {
          const k = t / 0.8,
            s = k * k * (3 - 2 * k);
          return modeAt(mode, 1, { holds, name, bank: -360 * s, bob: Math.sin(Math.PI * k) * 14 });
        },
      };
    out["from-" + name] = {
      time: TIME,
      ...(armed && { stowed: +(TIME - stowed).toFixed(2) }),
      sample: (t) => modeAt(mode, 1 - t / TIME, { holds, name }),
    };
  }
  return out;
}

/** Everything this mech can play: the shared set plus its own modes. */
export const clipsOf = (mech?: Pick<Mech, "modes"> | null, holds?: Holds): Record<string, Clip> => {
  const both = bothOf(holds);
  const shared = Object.entries(CLIPS).map(([name, { pose, both: own, ...c }]): [string, Clip] => {
    const play = (both && own?.[kindOf(both)]) ?? pose;
    return [name, { ...c, sample: (t) => posed(play(t), holds) }];
  });
  return { ...Object.fromEntries(shared), ...modeClips(mech, holds) };
};
/** Any clip at any time -> {q, at}. at holds joint positions in the parent's space, in u. */
export function sample(clip: Clip, t: number): Sample {
  if (clip.sample) return clip.sample(t);
  return posed(clip.pose(t));
}

/** Clips as three.js AnimationClips. */
export function makeClips(mech?: Pick<Mech, "modes"> | null, holds?: Holds): AnimationClip[] {
  return Object.entries(clipsOf(mech, holds)).map(([name, c]) => {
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
        // Shared clips slide only the hips. On a mech with modes they also state every joint a mode moves, so blending back is clean.
        const at = s.at[b.name] ?? (mech?.modes ? new Vector3(...b.local) : null),
          wide = s.size?.[b.name];
        if (mech?.modes && b.name.startsWith("tip")) (size[b.name] ??= []).push(...(wide ?? new Vector3(1, 1, 1)).toArray());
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
      ...(c.stowed && { stowed: c.stowed }),
    };
    return clip;
  });
}
