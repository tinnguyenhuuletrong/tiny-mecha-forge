// A body is data put together: its joints, how a pose becomes angles, its moves, which bones may rub, and how it stands.
// The biped is one body. A beast or a bird is another. A creature is one design on one body: a set, good as its author made it.
//
//   bodies/beast.ts   joints + frame + solve + moves + rub + feet      (written once for all beasts)
//   creatures/x.ts    body: BEAST, palette, parts                       (plain data, as a mech is)
//   this file         build, moves, checks: the same for every body
import { Box3, type Matrix4, Quaternion, Vector3 } from "three";
import { type Assembly, type Chunk, expand, paletteOf, placesOf } from "./build.ts";
import { cueFaults } from "./effects.ts";
import { LIMITS } from "./limits.ts";
import { type Hinge, swinging } from "./loose.ts";
import { type Lump, lumpsOf, massOf } from "./mass.ts";
import type { Measured } from "./measure.ts";
import { formOf } from "./clips.ts";
import { type FreeForms, formMoves } from "./free-form.ts";
import { checkForm, faultsOf } from "./mould.ts";
import type { Clip } from "./moves.ts";
import { EASE, type Ease, blend, change } from "./pose.ts";
import { type Sample, worldMatrices } from "./modes.ts";
import type { Joint, Rig, Turned } from "./rig.ts";
import { U } from "./skeleton.ts";
import type { Bone, Cue, Library, Paint, Solid } from "./types.ts";
import { CHECKS, type Result, builtOf, eyesOn } from "./checks.ts";
import { type Stage, momentsOf, pairsOf, place, tell } from "./clash.ts";
import { BODY, clashesOf } from "./clash-ways.ts";

/** One move of a body, drawn in the body's own pose language. */
export interface BodyMove<P> extends Pick<Clip, "group" | "what" | "time" | "loop" | "speed" | "hit" | "danger" | "free"> {
  pose: (t: number) => P;
  /** The regions that do the hurting: the head of a ram. */
  strikes?: readonly string[];
}
/** A piece of armour that breaks off by itself. */
export interface Region<B extends string> {
  bones: readonly B[];
  hp: number;
  /** What falls off with it. */
  carries?: readonly string[];
}
export interface Body<P = never, B extends string = string> {
  name: string;
  /** Parents first. Every bone rests with no rotation. */
  joints: readonly Joint<B>[];
  /** What shows where there is no armour. */
  frame: readonly (Solid<"frame" | "spark"> & { bone: B })[];
  /** How a pose becomes angles of bones. */
  solve: (pose: P) => Turned<B>;
  moves: Readonly<Record<string, BodyMove<P>>>;
  /** Which bones must stay out of each other. Bones without a group are neighbours of everything. */
  rub: { group: (bone: B) => string | null; pairs: readonly (readonly [string, string])[] };
  /** The bones it stands on, and how far under such a joint the floor is. No feet: it flies, and nothing of it may touch the floor. */
  feet: readonly B[];
  sole?: number;
  /** What breaks off, by name. A ".L" region gets its ".R" twin by itself. Every bone that takes armour is in one of them. */
  regions: Readonly<Record<string, Region<B>>>;
  /** A plain block on every bone, that checks clean: what `bun run new creature` writes. */
  start: readonly (Solid<"main" | "second" | "accent" | "eye"> & { bone: B })[];
  /** What swings by itself, by the name of its bone without the side. */
  hangs?: Readonly<Record<string, Hinge>>;
}
/** One design on one body. */
export interface Creature<C extends string = string, B extends string = string> {
  name: string;
  title: string;
  concept: string;
  /** The name of its body: plain data, as all of a design is. */
  body: string;
  /** 1 if left out. 2 is twice as tall: a giant of the same shape. */
  size?: number;
  palette: Readonly<Record<C, Paint>>;
  parts: readonly (Solid<NoInfer<C> | "frame"> & { bone: NoInfer<B> })[];
  /** Fire, smoke and dust, and when: docs/guides/make-an-effect.md. `at` is in the space of `bone`. Without a bone: on the ground under it. */
  effects?: readonly (Omit<Cue, "color"> & { bone?: NoInfer<B> })[];
  /** What else it can be, by name: free-form.ts. */
  forms?: FreeForms<NoInfer<B>>;
}
// biome-ignore-start lint: the pose language is the body's own business
export type AnyBody = Body<any, any>;
/** The body comes first, so that tsc knows its bones. */
export const defineCreature = <const C extends string, B extends string>(body: Body<any, B>, c: Omit<Creature<C, B>, "body">): Creature<C, B> => ({
  ...c,
  body: body.name,
});
// biome-ignore-end lint: the pose language is the body's own business

/** Keys of a move in any pose language: [time, changes from `ready`, ease into this key]. */
export const keysOf =
  <P>(ready: P) =>
  (keys: readonly (readonly [number, DeepPartial<P>, Ease?])[]) =>
  (t: number): P => {
    type Any = Parameters<typeof change>[0];
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1]![0]) i++;
    const [t0, a] = keys[i]!,
      [t1, b, ease = "smooth"] = keys[i + 1]!,
      at = (d: DeepPartial<P>) => change(ready as Any, d as Parameters<typeof change>[1]);
    return blend(at(a), at(b), EASE[ease](Math.min(1, Math.max(0, (t - t0) / (t1 - t0))))) as P;
  };
export type DeepPartial<P> = { [K in keyof P]?: P[K] extends number ? number : Partial<P[K]> };

/** The regions of a body with both sides written out. */
export const regionsOf = (body: AnyBody): [string, Region<string>][] => {
  const twin = (n: string) => n.replace(/\.L$/, ".R");
  return Object.entries(body.regions).flatMap(([name, r]: [string, Region<string>]) =>
    name.endsWith(".L") ? [[name, r], [twin(name), { ...r, bones: r.bones.map(twin), carries: r.carries?.map(twin) }]] : [[name, r]],
  ); // prettier-ignore
};
/** A creature as the shared build wants it. It brings its joints and its moves, so all that works for a robot works for it. */
export function assembleCreature(c: Creature, body: AnyBody, effects: Library["effects"] = {}): Assembly {
  const base = { from: c.name, palette: paletteOf(c) },
    rig: Rig = { joints: body.joints, u: U * (c.size ?? 1) };
  // A slot is a name that a robot has. A creature has its own names there, and nothing of it can be swapped.
  const chunks = [
    { ...base, slot: "frame", kind: "frame", parts: body.frame },
    ...regionsOf(body).map(([slot, { bones, hp, carries }]) => ({
      ...base,
      slot,
      kind: "region",
      parts: c.parts,
      bones,
      carries,
      hp: Math.round(hp * (c.size ?? 1)),
    })),
  ] as unknown as Chunk[];
  let mass: Lump[] | undefined, moves: Record<string, Clip> | undefined;
  const a: Assembly = {
    name: c.name,
    title: c.title,
    concept: c.concept,
    chunks,
    creature: c,
    effects,
    holds: {},
    guns: {},
    body: () => (mass ??= lumpsOf(expand(a))),
    loose: {},
    rig,
    moves: () => {
      if (moves) return moves;
      const own = movesOf(body, a);
      return (moves = {
        ...own,
        ...formMoves(
          c.forms ?? {},
          body.joints,
          () => expand(a),
          a.body,
          () => standsIn(own),
        ),
      });
    },
  };
  return a;
}
/** How it stands when nothing happens: the start of its first move. */
const standsIn = (moves: Record<string, Clip>) => Object.values(moves)[0]!.sample(0) as unknown as Turned;
/** Every move, drawn by the body, and what hangs loose swings by the same physics as a robot's. */
function movesOf(body: AnyBody, a: Assembly): Record<string, Clip> {
  const hung = body.hangs && { hinges: body.hangs, joints: body.joints as never };
  return Object.fromEntries(
    Object.entries(body.moves as Record<string, BodyMove<unknown>>).map(([name, { pose, ...move }]) => {
      const drawn = { ...move, sample: (t: number) => body.solve(pose(t)) } as unknown as Clip;
      return [name, hung ? swinging(drawn, a.body, {}, hung) : drawn];
    }),
  );
}

/** World matrix of each joint of a body, in u. */
export const worldOf = (body: AnyBody, t: Turned) =>
  worldMatrices(t as Turned & Sample, body.joints as unknown as Parameters<typeof worldMatrices>[1]) as Record<string, Matrix4>;
/** Its moves, the pairs its body names, and the floor. */
const bodyStage = (body: AnyBody, moves: Record<string, Clip>, solids: Measured[]): Stage => ({
  frames: momentsOf(moves, (m, time) => ({ m: worldOf(body, m.sample(time) as unknown as Turned) })),
  still: worldOf(body, { q: Object.fromEntries(body.joints.map((j) => [j.name, new Quaternion()])), at: {} }),
  pairs: pairsOf(solids, body.rub.group, body.rub.pairs),
  under: (s) => (body.feet.includes(s.bone) ? null : body.feet.length ? LIMITS.clip : 0),
  feet: body.feet,
});
/** What is true of every body is in checks.ts. Here is what only a creature has: how it stands, and that it does not fall over. */
export function inspectCreature(
  c: Creature,
  body: AnyBody,
  { motion = true, effects }: { motion?: boolean; effects?: Library["effects"] } = {},
): Result {
  const errors: string[] = [],
    warnings: string[] = [],
    hints: string[] = [],
    warn = (m: string) => void warnings.push(m),
    rest = Object.fromEntries(body.joints.map((j) => [j.name, new Vector3(...j.world)])),
    a = assembleCreature(c, body);
  // A part on a bone that no region has is not in the build at all, so ask the design itself.
  const dressed = regionsOf(body).flatMap(([, { bones }]) => bones);
  for (const p of c.parts)
    if (!dressed.includes(p.bone))
      errors.push(
        `"${p.name}": the body "${body.name}" ${rest[p.bone] ? `takes no armour on the bone "${p.bone}"` : `has no bone "${p.bone}"`}. Put it on one of: ${dressed.join(", ")}.`,
      );
  if (!((c.size ?? 1) > 0)) errors.push(`size is ${c.size}. It must be more than 0: 1 is as big as a mech, 2 is twice as tall.`);
  for (const [name, form] of Object.entries(c.forms ?? {}))
    errors.push(
      ...faultsOf(
        name,
        form,
        body.joints,
        Object.keys(body.moves),
        Object.keys(c.forms ?? {}).filter((n) => n !== name),
      ),
    );
  if (errors.length) return { errors, warnings, report: null };
  const built = builtOf(
      a,
      (bone) => rest[bone]!,
      (t) => void errors.push(t),
    ),
    { solids, triangles } = built;
  if (!errors.length) errors.push(...cueFaults(c.effects, null, effects, { moves: a.moves!(), bones: Object.keys(rest) }));
  if (errors.length) return { errors, warnings, report: null };
  for (const { play, bone, at } of placesOf<Omit<Cue, "color"> & { bone?: string }>(c.effects)) {
    const there = solids.filter((s) => s.bone === bone),
      away = Math.min(...there.map((s) => s.rest.distanceToPoint(new Vector3(...at).add(rest[bone!]!))));
    if (there.length && away > 6)
      warn(`The effect "${play}" starts at [${at}] on ${bone}, ${away.toFixed(1)}u away from it. Bring "at" to where it comes out.`);
  }
  const own = solids.filter((s) => !s.frame),
    all = own.reduce((b, s) => b.union(s.rest), new Box3());

  // It stands on its feet. A body with no feet must be clear of the floor.
  for (const foot of body.feet.filter((f) => !f.endsWith(".R"))) {
    const low = Math.min(...own.filter((s) => s.bone === foot).map((s) => s.rest.min.y), Infinity);
    if (low === Infinity) warn(`No armour on ${foot}: it has nothing to stand on.`);
    else if (Math.abs(low) > 0.5)
      warn(
        `The foot on ${foot} ${low < 0 ? "goes" : "hovers"} ${Math.abs(low).toFixed(1)}u ${low < 0 ? "below" : "above"} the floor. Its sole must be at y = ${-body.sole!} from the joint.`,
      );
  }
  if (!body.feet.length && all.min.y < 2) warn(`It flies, and its lowest part is ${all.min.y.toFixed(1)}u from the floor at rest. Keep it 2u clear.`);

  // Where it is in its moves.
  // A form has checks of its own: there the parts are meant to go into each other.
  const moves = Object.fromEntries(Object.entries(a.moves!()).filter(([, m]) => !formOf(m))),
    turned = (m: Clip, t: number) => worldOf(body, m.sample(t) as unknown as Turned),
    seenIn = Object.values(moves).flatMap((m) => Array.from({ length: 5 }, (_, i) => turned(m, (m.time * i) / (m.loop ? 5 : 4)))),
    visible = eyesOn(solids, seenIn as Partial<Record<Bone, Matrix4>>[]);

  for (const check of CHECKS) check(built, { warn, hint: (t) => void hints.push(t), seen: visible, feet: body.feet, motion });

  if (motion) {
    const stage = (list: Measured[]) => bodyStage(body, moves, list);
    tell(clashesOf(solids, a, false, stage, BODY), a, false, warn);
    // What it stands on may touch the floor, and not go through it.
    const low = momentsOf(moves, (m, time, clip) => ({ M: turned(m, time), time, clip }))
      .flatMap(({ clip, time, M }) =>
        own.filter((s) => body.feet.includes(s.bone)).map((s) => ({ clip, time, s, y: place(s, M[s.bone]!).box.min.y })),
      )
      .reduce((p, q) => (q.y < p.y ? q : p), { y: 0 } as { y: number; clip?: string; time?: number; s?: Measured });
    if (low.y < -1)
      warn(
        `In "${low.clip}" at ${low.time!.toFixed(2)}s, "${low.s!.id}" on ${low.s!.bone} goes ${(-low.y).toFixed(1)}u under the floor. Make the foot shorter at the toe or the heel, ahead of its joint or behind it.`,
      );
  }

  // It does not fall over: the middle of its mass, seen from above, is between its feet.
  const lumps = a.body(),
    mass = massOf(lumps),
    middle = lumps.reduce((v, l) => v.addScaledVector(l.middle.clone().add(rest[l.bone]!), l.mass), new Vector3()).divideScalar(mass);
  if (body.feet.length) {
    const ground = own.filter((s) => body.feet.includes(s.bone)).reduce((b, s) => b.union(s.rest), new Box3());
    for (const k of ["x", "z"] as const)
      if (middle[k] < ground.min[k] || middle[k] > ground.max[k])
        warn(
          `It would fall over: the middle of its mass is at ${k} = ${middle[k].toFixed(1)}, and its feet reach from ${ground.min[k].toFixed(1)} to ${ground.max[k].toFixed(1)}. Make what lies past ${(middle[k] > ground.max[k] ? ground.max : ground.min)[k].toFixed(1)} smaller, or the other side heavier.`,
        );
  }

  const forms = Object.fromEntries(
    Object.entries(c.forms ?? {}).map(([name, form]) => [
      name,
      checkForm(name, form, body.joints, solids, lumps, standsIn(moves), warn, (t) => hints.push(t)),
    ]),
  );

  const bare = [...new Set(body.frame.map((p) => p.bone as string))].filter((b) => !b.endsWith(".R") && !own.some((s) => s.bone === b));
  if (bare.length) hints.push(`Bare frame shows at: ${bare.join(", ")}. If that is meant, fine.`);

  return {
    errors,
    warnings,
    hints,
    report: {
      body: body.name,
      solids: own.length,
      triangles,
      size: all.getSize(new Vector3()).toArray().map(Math.round), // in its own u, as every number here: a giant is drawn at size 1
      mass: +mass.toFixed(1),
      middle: middle.toArray().map(Math.round),
      moves: Object.keys(a.moves!()), // with those of its forms
      ...(c.forms && { forms }),
    },
  };
}
