// The moves: every clip a robot can play, from what he carries, what he can become, and what he weighs.
import { AnimationClip, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { kindOf } from "./both.ts";
import { CLIPS, type Need, type SharedClip, formOf } from "./clips.ts";
import { fromForm, toForm } from "./flight.ts";
import { type Looseness, swinging } from "./loose.ts";
import type { Move } from "../fx/events.ts";
import type { Lump } from "./mass.ts";
import { type Doing, type Holds, type Modes, type Sample, bothOf, modeAt, posed, sizeOf, smooth } from "./modes.ts";
import { FPS, mirrored } from "./pose.ts";
import { recoilOf } from "./recoil.ts";
import { type Rig, rigOf } from "./rig.ts";
import { BONES, isFormBone, muzzleName, runtimeName } from "./skeleton.ts";
import { SLOTS, SLOT_TYPES } from "./slots.ts";
import type { Bone, FormName, Mode, SlotName } from "./types.ts";

/** How many barrels the gun in a slot has. */
export type Guns = Partial<Record<SlotName, number>>;
/** What moves: what its hands hold, its guns, and what it can become. An Assembly is one. Without `guns` it is any robot, and plays every shared move. */
export interface Mover {
  holds?: Holds;
  guns?: Guns;
  /** How long the gun in a slot gathers before its ray goes. In a form it holds still so long, and then it fires and kicks. */
  gathers?: Partial<Record<SlotName, number>>;
  /** Which of the great moves is his. */
  skill?: string;
  modes?: Modes;
  /** What each bone carries, on the robot or in a form. The moves of a form take their time and their force from it, and loose plates swing by it. */
  body?: (form?: FormName) => Lump[];
  /** How loose each plate hangs. */
  loose?: Looseness;
  /** Another body than the robot's: its joints, and its own moves. */
  rig?: Rig;
  moves?: () => Record<string, Clip>;
}

/** One shot: when, and from which empty point it flies along +z. */
export interface Shot {
  at: number;
  from: string;
}
/** A move of one robot: what CLIPS or a form says, and what follows from what he carries. */
export interface Clip extends Omit<SharedClip, "group" | "pose" | "both" | "shots" | "sideways" | "pair"> {
  /** A kind of move, or the form it belongs to: a creature gives its forms names of its own. */
  group: SharedClip["group"] | FormName | (string & {});
  shots?: Shot[];
  /** The slots whose parts do the hurting. */
  strikes?: SlotName[];
  /** The change to a form or back: from when to when he is in the air, and folds. */
  fold?: readonly [leap: number, land: number];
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
/** Somebody says how it moves, or it fires, and then the kick of the gun does. */
type FormClip = Omit<Clip, "group" | "shots" | "sample"> & ({ doing: (t: number) => Doing; fire?: undefined } | { fire: Fire });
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
      time: 1.5,
      free: 0.5,
      fire: { "ship-gun": [0.1] },
    },
    "ship-fire-side": {
      what: "The side guns, left and right in turn.",
      time: 1.6,
      free: 0.7,
      fire: { "ship-side-gun.L": [0.1, 0.4], "ship-side-gun.R": [0.25, 0.55] },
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
    "tank-turn": { what: "The turret turns all the way round.", time: 2.4, doing: (t) => ({ aim: 360 * smooth(t / 2.4) }) },
    "tank-fire": {
      what: "The cannon, once. The hull rocks on its wheels.",
      time: 1.5,
      free: 0.6,
      fire: { "tank-gun": [0.1] },
    },
    "tank-fire-top": {
      what: "The small gun on the turret, three quick shots.",
      time: 1.2,
      free: 0.45,
      fire: { "tank-top-gun": [0.1, 0.2, 0.3] },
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
/** Made when it is first asked for: most of these moves are never played. */
const once = <T>(make: () => T) => {
  let made: T | undefined;
  return () => (made ??= make());
};
/** What a form can do: to-<form>, <form> (a loop), its own moves, from-<form>. A gun that is not there has no move. */
export function modeClips({ modes, holds = {}, guns, gathers = {}, body }: Mover): Record<string, Clip> {
  const out: Record<string, Clip> = {};
  for (const [form, mode] of Object.entries(modes ?? {}) as [FormName, Mode][]) {
    if (!body) throw new Error(`A robot that becomes a ${form} needs a "body": its moves take their time from its mass.`);
    const mass = body(form),
      changing = (make: typeof toForm, what: string): Clip => {
        const { time, leap, land, sample } = make(form, mode, holds, mass);
        return { group: form, what, time, fold: [leap, land], sample };
      };
    out[`to-${form}`] = changing(toForm, `The robot becomes a ${form}.`);
    for (const [name, { fire: times, ...drawn }] of Object.entries(FORM_CLIPS[form])) {
      const slots = Object.entries(times ?? {}) as [SlotName, readonly number[]][],
        wait = Math.max(0, ...slots.map(([slot, at]) => (gathers[slot] ?? 0) - (at[0] as number))),
        later = (t: number) => +(t + wait).toFixed(3),
        fire = times && (Object.fromEntries(slots.map(([slot, at]) => [slot, at.map(later)])) as Fire),
        clip = wait ? { ...drawn, time: later(drawn.time), ...(drawn.free && { free: later(drawn.free) }) } : drawn;
      const shots = fire && guns && shotsOf(fire, guns);
      if (shots && !shots.length) continue;
      const hit = clip.hit ?? shots?.[0]?.at,
        doing = once(() => ("doing" in drawn ? drawn.doing : recoilOf(form, mode, holds, mass, fire!, clip.time)));
      out[name] = {
        ...clip,
        group: form,
        ...(hit && { hit }),
        ...(shots && { shots }),
        sample: (t) => modeAt(form, mode, { holds, ...doing()(t) }),
      };
    }
    out[`from-${form}`] = changing(fromForm, "And back to the robot.");
  }
  return out;
}

/**
 * What physics adds to a move that was drawn. Each one gets the move as it is so far, and the robot, and gives the move back
 * with more in it. To add one: write its file, and put its line here. The order counts: a later one sees what an earlier one did.
 * Only a robot whose mass is known has them, and only in the shared moves: a form has its own physics, see modeClips.
 */
const LAYERS: readonly ((move: Clip, robot: Mover & Required<Pick<Mover, "body">>) => Clip)[] = [
  (move, { body, loose }) => swinging(move, () => body(), loose),
];

/** Does this move make sense for a thing held like this? A gun is never swung and a blade is never aimed. */
export const suits = ({ needs }: Pick<SharedClip, "needs">, hold: Need) => !needs || needs.includes(hold);
/** Everything it can play: the shared moves that fit what it carries, and what its forms add. */
export function clipsOf(mover: Mover = {}): Record<string, Clip> {
  if (mover.moves) return mover.moves();
  const { holds = {}, guns, body, skill: own } = mover,
    both = bothOf(holds),
    launchers = (Object.keys(guns ?? {}) as SlotName[]).filter((slot) => SLOTS[slot].type !== "hand" && !SLOT_TYPES[SLOTS[slot].type].form),
    out: Record<string, Clip> = {};
  for (const [name, { both: heavy, sideways, pair, ...shared }] of Object.entries(CLIPS)) {
    if (guns && shared.group === "Skill" && name !== own) continue;
    // The hand that does it: the right one, if what it holds will do.
    const { needs } = shared,
      able = needs ? (["hand.R", "hand.L"] as const).filter((slot) => holds[slot] && suits(shared, holds[slot].hold)) : [],
      hands = able.slice(0, pair ? 2 : 1),
      hand = hands.length === (pair ? 2 : 1) ? hands[0] : undefined,
      launch = !!launchers.length && needs?.includes("launcher");
    if (guns && needs && !hand && !launch) continue;
    const { pose, shots: times, ...clip } = { ...shared, ...(both && heavy?.[kindOf(both)]) }, // two hands have their own clock
      flip = sideways ? both?.main === "L" : !both && !pair && hand === "hand.L", // a weapon in both hands is turned round by solveBoth
      shots = times && guns && shotsOf(Object.fromEntries((hand ? hands : launchers).map((slot) => [slot, times])), guns),
      hit = clip.hit ?? times?.[0];
    const move: Clip = {
      ...clip,
      ...(hit && { hit }),
      ...(shots?.length && { shots }),
      ...(clip.danger && hand && { strikes: [hand] }),
      sample: (t) => posed(flip ? mirrored(pose(t)) : pose(t), holds),
    };
    out[name] = body ? LAYERS.reduce((m, layer) => layer(m, { ...mover, body }), move) : move;
  }
  return { ...out, ...modeClips(mover) };
}
/** A clip at any time -> {q, at}. at holds joint positions in the parent's space, in u. */
export const sample = (clip: Pick<Clip, "sample">, t: number): Sample => clip.sample(t);

/** Clips as three.js AnimationClips. */
export function makeClips(mover: Mover = {}): AnimationClip[] {
  const { modes } = mover,
    { u } = rigOf(mover),
    joints = rigOf(mover).joints as typeof BONES,
    clips = clipsOf(mover),
    folds = !!modes || Object.values(clips).some(formOf);
  return Object.entries(clips).map(([name, c]) => {
    const n = Math.round(c.time * FPS),
      times: number[] = [],
      rot: Partial<Record<Bone, number[]>> = {},
      pos: Partial<Record<Bone, number[]>> = {},
      size: Partial<Record<Bone, number[]>> = {};
    for (let i = 0; i <= n; i++) {
      const t = (c.time * i) / n,
        s = sample(c, c.loop && i === n ? 0 : t);
      times.push(t);
      for (const b of joints) {
        const a = (rot[b.name] ??= []),
          v = s.q[b.name];
        if (i && v.x * a.at(-4)! + v.y * a.at(-3)! + v.z * a.at(-2)! + v.w * a.at(-1)! < 0) v.set(-v.x, -v.y, -v.z, -v.w);
        a.push(v.x, v.y, v.z, v.w);
        // Shared clips slide only the hips. On one that has a form they also state every joint a form moves, and what hides, so blending back is clean.
        const at = s.at[b.name] ?? (folds ? new Vector3(...b.local) : null);
        if (modes && (/^(grip|shield)/.test(b.name) || isFormBone(b.name)))
          (size[b.name] ??= []).push(...(s.size?.[b.name] ?? sizeOf(b.name)).toArray());
        if (at) (pos[b.name] ??= []).push(...at.clone().multiplyScalar(u).toArray());
      }
    }
    const tracks = [
      ...Object.entries(size).map(([b, v]) => new VectorKeyframeTrack(runtimeName(b) + ".scale", times, v)),
      ...Object.entries(pos).map(([b, v]) => new VectorKeyframeTrack(runtimeName(b) + ".position", times, v)),
      ...Object.entries(rot).map(([b, v]) => new QuaternionKeyframeTrack(runtimeName(b) + ".quaternion", times, v)),
    ];
    const clip = new AnimationClip(name, c.time, tracks).optimize();
    clip.userData = {
      time: +c.time.toFixed(3),
      loop: !!c.loop,
      ...(c.speed && { speed: +(c.speed * u).toFixed(3) }),
      ...(c.needs && { needs: c.needs }),
      ...(formOf(c) && { form: formOf(c) }),
      ...(c.fold && { fold: c.fold.map((t) => +t.toFixed(3)) }),
      // What a move says without a robot. gameClips() of facts.ts knows more.
      ...((c.hit || c.free) && {
        events: [...(c.hit ? [{ at: c.hit, do: "hit" } as const] : []), ...(c.free ? [{ at: c.free, do: "free" } as const] : [])],
      }),
    } satisfies Move;
    return clip;
  });
}
