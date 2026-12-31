// The other thing a creature can be: a suitcase, a mailbox, a stove. Any thing at all, on any body.
// The author says where each joint is in the finished thing. This file makes the fold, the way back, and what it does in between.
//
//   forms: {
//     suitcase: {
//       what: "A big old suitcase.",
//       mould: [{ shape: "box", size: [64, 58, 32], pos: [0, 29, 0] }],   the finished thing in plain blocks: mould.ts compares
//       joints: { hips: { at: [0, 10, 0], when: 0.4 } },                  from the floor, not from the parent
//     },
//   }
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type { Placed } from "./build.ts";
import { type Lump, massOf, middleOf } from "./mass.ts";
import { pointsOf } from "./measure.ts";
import { type Sample, clamp, smooth, worldMatrices } from "./modes.ts";
import type { Clip } from "./moves.ts";
import type { Joint, Turned } from "./rig.ts";
import type { Solid, Vec3 } from "./types.ts";

export interface Place {
  /** Where the joint is in the finished thing: x to its left, y up from the floor, z ahead. */
  at: Vec3;
  /** How the bone is turned there, in degrees. All zero is how it stands at rest: the way its parts are written. */
  turn?: Vec3;
  /** When it starts, 0 to 0.6 of the fold. As its parent, if left out. Each joint takes 0.4 of the fold. */
  when?: number;
  /** A way round, if the straight way goes through something: how far off it is at half way, along the axes of its parent. */
  via?: Vec3;
}
type Plain<S> = S extends unknown ? Omit<S, "name" | "color"> : never;
export interface FreeForm<B extends string = string> {
  what: string;
  /** The finished thing in 1 to 5 plain blocks, on the floor. The checks hold the folded creature against it from every side. */
  mould: readonly Plain<Solid<"mould">>[];
  /** A ".L" joint gets its ".R" twin by itself. A joint that is left out stays where it is on its parent. */
  joints: Partial<Record<B, Place>>;
  /** What opens a little while it waits, and how far, in degrees: a lid, one lock. */
  peek?: Partial<Record<B, Vec3>>;
}
export type FreeForms<B extends string = string> = Readonly<Record<string, FreeForm<B>>>;

/** The share of the fold that one joint takes. */
export const LONG = 0.4;
/** The second at which it opens the most, while it waits. */
export const PEEK = 2.35;
const HOP = 0.8;
const DEG = Math.PI / 180,
  quat = (r: Vec3) => new Quaternion().setFromEuler(new Euler(r[0] * DEG, r[1] * DEG, r[2] * DEG)),
  twin = (j: string) => j.replace(/\.L$/, ".R"),
  mirrored = (r: Vec3): Vec3 => [r[0], -r[1], -r[2]],
  wave = (t: number) => Math.sin(t * Math.PI * 2),
  /** 0, up to 1 at `top`, and 0 again: a thing that opens and shuts. */
  bump = (t: number, from: number, top: number, to: number) => (t < top ? smooth((t - from) / (top - from)) : 1 - smooth((t - top) / (to - top))),
  /** Struck at 0, it rocks and comes to rest. */
  rock = (t: number) => (t <= 0 ? 0 : Math.exp(-6 * t) * Math.sin(t * 21) * (1 - smooth((t - 0.45) / 0.15)));

/** What the author wrote, with both sides. */
export const placesOf = (form: FreeForm): Record<string, Place> => {
  const out: Record<string, Place> = {};
  for (const [j, p] of Object.entries(form.joints) as [string, Place][]) {
    out[j] = p;
    if (j.endsWith(".L") && !(form.joints as Record<string, Place>)[twin(j)])
      out[twin(j)] = {
        ...p,
        at: [-p.at[0], p.at[1], p.at[2]],
        ...(p.turn && { turn: mirrored(p.turn) }),
        ...(p.via && { via: [-p.via[0], p.via[1], p.via[2]] as Vec3 }),
      };
  }
  return out;
};
/** Each joint in the finished thing, seen from its parent, and when it goes there. */
function goalsOf(form: FreeForm, joints: readonly Joint[]) {
  const said = placesOf(form),
    world = new Map<string, Matrix4>(),
    out = new Map<string, { q: Quaternion; at: Vector3; when: number; via?: Vec3 }>();
  for (const j of joints) {
    const up = (j.parent && world.get(j.parent)) || new Matrix4(),
      p = said[j.name],
      M = p
        ? new Matrix4().compose(new Vector3(...p.at), quat(p.turn ?? [0, 0, 0]), new Vector3(1, 1, 1))
        : up.clone().multiply(new Matrix4().makeTranslation(...j.local)),
      [at, q] = [new Vector3(), new Quaternion()];
    up.clone().invert().multiply(M).decompose(at, q, new Vector3());
    world.set(j.name, M);
    out.set(j.name, { q, at, when: Math.min(1 - LONG, p?.when ?? (j.parent ? out.get(j.parent)!.when : 0)), via: p?.via });
  }
  return out;
}

/** The lowest armour in a pose, in u. */
const lowOf = (body: Map<string, Vector3[]>, m: Record<string, Matrix4>) => {
  let low = Infinity;
  for (const [bone, pts] of body) {
    const e = m[bone]!.elements;
    for (const p of pts) low = Math.min(low, e[1]! * p.x + e[5]! * p.y + e[9]! * p.z + e[13]!);
  }
  return low;
};
/**
 * How the creature is on its way: 0 it stands, 1 it is the thing. The joints go one after the other, so between the two the
 * legs would leave the floor. The whole creature is lifted or lowered so that its lowest point goes straight from start to end.
 */
export function foldOf(form: FreeForm, joints: readonly Joint[], solids: readonly Placed[], from: Turned) {
  const goals = goalsOf(form, joints),
    body = new Map<string, Vector3[]>();
  for (const s of solids) if (!s.frame) body.set(s.bone, [...(body.get(s.bone) ?? []), ...pointsOf(s).pts]);
  const pose = (f: number): Turned => {
      const q: Turned["q"] = {},
        at: Record<string, Vector3> = {};
      for (const j of joints) {
        const g = goals.get(j.name)!,
          e = smooth((f - g.when) / LONG);
        q[j.name] = from.q[j.name]!.clone().slerp(g.q, e);
        at[j.name] = (from.at[j.name] ?? new Vector3(...j.local)).clone().lerp(g.at, e);
        if (g.via) at[j.name]!.addScaledVector(new Vector3(...g.via), 4 * e * (1 - e));
      }
      return { q, at };
    },
    lowest = (t: Turned) => lowOf(body, worldMatrices(t as Turned & Sample, joints as never)),
    [start, end] = [lowest(pose(0)), lowest(pose(1))];
  const at = (f: number) => start + (end - start) * smooth(clamp(f)),
    /** Puts its lowest point at this height. */
    set = (t: Turned, y: number) => ((t.at[joints[0]!.name]!.y += y - lowest(t)), t);
  return {
    /** Not lifted: enough to see where the joints are to each other. */
    pose,
    fold: (f: number) => (f > 0 && f < 1 ? set(pose(f), at(f)) : pose(clamp(f))),
    /** The same, turned as one piece: it rocks on its edge, and no corner goes into the floor. */
    tipped(f: number, turn: Quaternion) {
      const t = pose(clamp(f)),
        root = joints[0]!.name;
      t.at[root]!.applyQuaternion(turn);
      t.q[root]!.premultiply(turn);
      return set(t, at(f));
    },
  };
}

/** Opens what peeks: 0 shut, 1 as far as the author says. */
export function open(form: FreeForm, t: Turned, much: number): Turned {
  const peek = (form.peek ?? {}) as Record<string, Vec3>;
  for (const [j, r] of Object.entries(peek))
    for (const [b, turned] of [[j, r], ...(j.endsWith(".L") && !peek[twin(j)] ? [[twin(j), mirrored(r)]] : [])] as [string, Vec3][])
      t.q[b]!.multiply(quat([turned[0] * much, turned[1] * much, turned[2] * much]));
  return t;
}

/** What a creature with a form can do more: it folds up, it waits, it hops, it unfolds. */
export const movesFor = (form: string) => [`to-${form}`, form, `${form}-hop`, `from-${form}`] as const;
export function formMoves(
  forms: FreeForms,
  joints: readonly Joint[],
  solids: () => readonly Placed[],
  mass: () => readonly Lump[],
  stands: () => Turned,
) {
  const out: Record<string, Clip> = {},
    root = joints[0]!.name,
    /** When its weight has come to rest. The last parts may still slide home after that. Measured when somebody asks. */
    landing = (c: Clip): Clip => {
      let land: number | undefined;
      const measure = () => {
        const [start, end] = c.fold!,
          y = (t: number) => middleOf(mass(), c.sample(t), joints as never).y, // how high its weight is
          last = y(end);
        for (let t = end; t > start; t -= 1 / 30) if (Math.abs(y(t) - last) > 1) return Math.round((t + 1 / 30) * 1000) / 1000;
        return end;
      };
      return Object.defineProperty(c, "land", { get: () => (land ??= measure()), enumerable: true, configurable: true });
    };
  for (const [name, form] of Object.entries(forms)) {
    let made: ReturnType<typeof foldOf> | undefined;
    const [folds, waits, hops, unfolds] = movesFor(name),
      whole = (f: number, { up = 0, tip = 0, roll = 0 }: { up?: number; tip?: number; roll?: number }, wide = 0) => {
        made ??= foldOf(form, joints, solids(), stands());
        const t = tip || roll ? made.tipped(f, quat([tip, 0, roll])) : made.fold(f);
        t.at[root]!.y += up;
        return wide ? open(form, t, wide) : t;
      },
      slow = Math.min(1.6, Math.max(0.8, Math.cbrt(massOf(mass()) / 110))), // a heavy one takes longer
      n = (s: number) => Math.round(s * slow * 30) / 30,
      [go, there, still] = [n(0.1), n(1.5), n(1.5) + 0.6],
      [burst, back] = [n(0.25), n(1.1)],
      clip = (c: Omit<Clip, "group" | "sample">, pose: (t: number) => Turned) => ({ ...c, group: name, sample: pose }) as unknown as Clip;
    out[folds] = landing(
      clip({ what: `It folds up. ${form.what}`, time: still, fold: [go, there] }, (t) =>
        whole((t - go) / (there - go), { tip: 2.4 * rock(t - there) }),
      ),
    );
    out[waits] = clip({ what: `${form.what} It waits. Did it move?`, time: 4, loop: true }, (t) =>
      whole(1, { roll: 0.9 * wave(t * 6) * bump(t, 1.7, 2, 2.2) }, bump(t, 2, PEEK, 2.9)),
    );
    out[hops] = clip({ what: "It hops ahead when nobody looks.", time: HOP, loop: true, speed: 24, leap: 0.2, land: 0.56 }, (t) => {
      const u = clamp((t - 0.2) / 0.36),
        pose = whole(1, { up: 4 * 9 * u * (1 - u), tip: -5 * bump(t, 0, 0.18, 0.4) + 5 * bump(t, 0.3, 0.52, 0.66) });
      // A game moves it at one speed. It goes ahead only in the air, so on the floor it stays behind by as much: it does not slide.
      pose.at[root]!.z += 24 * (HOP * u - t);
      return pose;
    });
    out[unfolds] = landing(
      clip({ what: "Surprise: it is itself again.", time: back + 0.25, fold: [burst, back], free: back }, (t) =>
        whole(1 - (t - burst) / (back - burst), { roll: 1.6 * wave(t * 9) * bump(t, 0, burst * 0.6, burst) }),
      ),
    );
  }
  return out;
}
