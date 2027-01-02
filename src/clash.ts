// Which parts cut into each other, and in which move. The same search for a robot and for a creature:
//
//   stage      what moves, who must stay out of whom, where the floor is    robotStage() here, bodyStage() in body.ts
//   search()   looks at every move LOOKS times a second   -->  the clashes, the deepest first
//   ways       one small function for each way out        -->  clash-ways.ts tries them in turn, and the first true one is told
//   tell()     a line that says what to do
import * as THREE from "three";
import { bothOf, type Sample, worldMatrices } from "./modes.ts";
import type { Assembly } from "./build.ts";
import { LIMITS } from "./limits.ts";
import { type Box, GROUP, type Measured, PAIRS, type Posed, type Say, type V, axesOf, boxOf, meet, overlap, piecesOf, plainId } from "./measure.ts";
import { clipsOf, sample } from "./moves.ts";
import { BONES } from "./skeleton.ts";
import type { Bone, Vec3 } from "./types.ts";

/** How often in a second a move is looked at. A heavy blade falls in a tenth of a second: 8 looks at a whole move missed clashes of 8u. */
export const LOOKS = 20;
/** So many are told, each with a way out. The rest are only counted. */
export const TOLD = 8;

/** Two solids that meet in some move, and the smallest move that really ends it. */
export interface Clash {
  clip: string;
  time: number;
  a: Measured;
  b: Measured | null; // null is the floor
  depth: number;
  fix?: string;
  /** Or let the plate swing less. */
  calm?: string;
  /** How many other clashes of that module the same change ends, and how many it leaves. */
  more?: number;
  left?: number;
  /** How far under the floor it may go. */
  free?: number;
  /** Where they meet, in the numbers the two parts are written in. */
  spots?: [Vec3, Vec3];
  /** No move was found, and one of the two moves already for a line above. */
  after?: string;
}
export type Pair = readonly [Measured, Measured];
type Matrices = Record<string, THREE.Matrix4>;
/** What moves, and who must stay out of whom. */
export interface Stage {
  frames: { clip: string; time: number; m: Matrices; hovers?: boolean }[];
  /** Where the bones are when nothing is turned. */
  still: Matrices;
  pairs: Pair[];
  /** How far under the floor a solid may go. Null: it stands on it, and another check looks there. */
  under: (s: Measured) => number | null;
  /** It stands on these, so their armour goes neither up nor down. */
  feet: readonly string[];
}
/** The moments of each move, its end too. */
export const momentsOf = <C extends { time: number }, M>(clips: Record<string, C>, at: (c: C, time: number, clip: string) => M) =>
  Object.entries(clips).flatMap(([clip, c]) => {
    const steps = Math.round(c.time * LOOKS);
    return Array.from({ length: steps + 1 }, (_, i) => ({ clip, time: (c.time * i) / steps, ...at(c, (c.time * i) / steps, clip) }));
  });
/** Every solid of a group beside every solid of another one. */
export const pairsOf = (solids: Measured[], group: (bone: Bone) => string | null, rub: readonly (readonly [string, string])[]): Pair[] => {
  const groups = Map.groupBy(
    solids.filter((s) => !s.frame),
    (s) => group(s.bone),
  );
  return rub.flatMap(([p, q]) => (groups.get(p) ?? []).flatMap((a) => (groups.get(q) ?? []).map((b): Pair => [a, b])));
};
const HOVER = new Set(["jump", "dodge-left", "dodge-right"]); // the shared clips that leave the floor on purpose, apart from modes
/** A robot, in every shared clip he has. Modes are judged by checkMode. */
export function robotStage(solids: Measured[], robot: Assembly): Stage {
  const pairs = pairsOf(solids, GROUP, PAIRS);
  // An arm may go into its own shoulder: they share a joint. What the hand holds may not. A shield may: it covers the shoulder, so nobody sees them meet.
  for (const side of ["L", "R"]) {
    const held = solids.filter((s) => s.hold && !s.frame && GROUP(s.bone) === "arm" + side);
    pairs.push(...held.flatMap((a) => solids.filter((b) => !b.frame && GROUP(b.bone) === "shoulder" + side).map((b): Pair => [a, b])));
  }
  return {
    frames: momentsOf(clipsOf({ ...robot, modes: undefined }), (c, time, clip) => ({
      hovers: HOVER.has(clip) && time >= c.time * 0.25 && time <= c.time * 0.75,
      m: worldMatrices(sample(c, time)),
    })),
    still: worldMatrices({ q: Object.fromEntries(BONES.map((b) => [b.name, new THREE.Quaternion()])) as Sample["q"], at: {} }),
    pairs,
    under: (s) => (/Leg|foot|skirt|hips/.test(s.bone) ? null : 4),
    feet: ["foot.L", "foot.R"],
  };
}

/** By how much something is moved, in the space of its bone. Nothing: it stays. */
export type Move = (s: Measured) => V | null;
export const place = (s: Measured, M: THREE.Matrix4): Posed => {
  const pts = s.pts.map((p) => p.clone().applyMatrix4(M));
  return { pts, box: boxOf(pts), axes: axesOf(M) };
};
/** The same solid, moved by `d` in the space of its bone. */
const shifted = (P: Posed, M: THREE.Matrix4, d?: V | null): Posed => {
  if (!d) return P;
  const w = d.clone().transformDirection(M).multiplyScalar(d.length());
  return { pts: P.pts.map((p) => p.clone().add(w)), box: P.box.clone().translate(w), axes: P.axes };
};
export type Search = ReturnType<typeof search>;
/** Looks at every pair in every moment, and can ask the same again for solids that were moved. */
export function search(solids: Measured[], { frames: moments, still, pairs, under, feet }: Stage) {
  const frames = moments.map((f) => ({ ...f, live: new Map<Measured, Posed>() }));
  type Frame = (typeof frames)[number];
  const get = (f: Frame, s: Measured): Posed => {
    let w = f.live.get(s);
    if (!w) f.live.set(s, (w = place(s, f.m[s.bone]!)));
    return w;
  };
  // What already overlaps at rest is built that way (a strap in a gauntlet, a collar under a chin).
  const atRest = new Map<string, number>(),
    restDepth = (a: Measured, b: Measured): number => {
      const k = a.id + "|" + b.id;
      if (!atRest.has(k)) atRest.set(k, overlap(place(a, still[a.bone]!), place(b, still[b.bone]!)).depth);
      return atRest.get(k)!;
    };
  /** How deep a pair meets in a frame when `by` moves some of the solids; 0 if it is let pass. */
  const depthAt = (f: Frame, a: Measured, b: Measured, pass: number, by?: Move): number => {
    const [A, B] = [a, b].map((s) => {
      const d = by?.(s),
        M = f.m[s.bone]!,
        P = get(f, s);
      return d ? { P: shifted(P, M, d), M: M.clone().multiply(new THREE.Matrix4().makeTranslation(d)) } : { P, M };
    }) as [{ P: Posed; M: THREE.Matrix4 }, { P: Posed; M: THREE.Matrix4 }];
    if (!A.P.box.intersectsBox(B.P.box)) return 0;
    const { depth } = overlap(A.P, B.P);
    if (depth <= pass) return 0;
    // What moves has moved at rest too. What a hand holds is never built into the armour: when he stands with his arms straight down, nobody sees him.
    const [ma, mb] = [a, b].map((s) => by?.(s)),
      [Ma, Mb] = [still[a.bone]!, still[b.bone]!],
      rest = a.hold || b.hold ? 0 : ma || mb ? overlap(shifted(place(a, Ma), Ma, ma), shifted(place(b, Mb), Mb, mb)).depth : restDepth(a, b);
    return depth - rest <= pass * 0.7 || !meet(a, A.P, A.M, b, B.P, B.M) ? 0 : depth;
  };
  return {
    solids,
    pairs,
    still,
    feet,
    /** Does each of these pairs stay apart in every moment? */
    clear: (list: readonly Pair[], by?: Move) => frames.every((f) => list.every(([a, b]) => !depthAt(f, a, b, LIMITS.clip - 0.3, by))),
    /** The worst moment of each two things that meet, the deepest first. Left and right are one thing, so ask for `only` one side to hear of that one. */
    found(only: (s: Measured) => boolean = () => true): Clash[] {
      const mine = pairs.filter(([a, b]) => only(a) || only(b)),
        alone = solids.filter((s) => !s.frame && only(s));
      const worst = new Map<string, Clash>(),
        note = (c: Clash) => {
          const k = [c.a, c.b].map((s) => s && plainId(s)).join("|"); // one line per thing in the way, not one per copy
          if (c.depth > (worst.get(k)?.depth ?? 0)) worst.set(k, c);
        };
      for (const f of frames) {
        const { clip, time } = f;
        for (const [a, b] of mine) {
          const depth = depthAt(f, a, b, LIMITS.clip);
          if (depth) note({ clip, time, a, b, depth });
        }
        for (const s of f.hovers ? [] : alone) {
          const free = under(s),
            y = free === null ? 0 : get(f, s).box.min.y;
          if (free !== null && y < -free) note({ clip, time, a: s, b: null, depth: -y, free });
        }
      }
      return [...worst.values()].sort((a, b) => b.depth - a.depth);
    },
    /** Where the two meet, in the numbers that each is written in. */
    meeting({ clip, time, a }: Clash, b: Measured, chunks: Assembly["chunks"]): [Vec3, Vec3] {
      const { m } = frames.find((f) => f.clip === clip && f.time === time)!,
        bits = (s: Measured): Box[] => piecesOf(s).map((q) => boxOf(q.map((v) => v.clone().applyMatrix4(m[s.bone]!)))),
        other = bits(b),
        room = new THREE.Box3();
      for (const x of bits(a)) for (const y of other) if (x.intersectsBox(y)) room.union(x.clone().intersect(y));
      return [a, b].map((s) => {
        const at = room.getCenter(new THREE.Vector3()).applyMatrix4(m[s.bone]!.clone().invert());
        if (s.gear)
          at.applyMatrix4(
            chunks
              .find((c) => c.slot === s.slot)!
              .at!.clone()
              .invert(),
          );
        return [s.mirrored ? -at.x : at.x, at.y, at.z].map(Math.round);
      }) as unknown as [Vec3, Vec3];
    },
  };
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** One line for each clash: what meets, when, and what to do about it. */
export function tell(clashes: readonly Clash[], { chunks, holds, creature }: Assembly, refit: boolean, warn: Say) {
  const owner = (s: Measured) => chunks.find((k) => k.slot === s.slot)!.from;
  /** What to do when nothing that was tried helps. */
  const byHand = (c: Clash, a: Measured, b: Measured) => {
    const yours = [a, b].flatMap((s, i) => (s.gear || !refit ? [{ s, at: c.spots![i]! }] : []));
    if (yours.length)
      return `No small move helps: make ${yours.map(({ s, at }) => `"${plainId(s)}" near [${at.join(", ")}]`).join(" or ")} about ${Math.ceil(c.depth - LIMITS.clip + 0.5)}u smaller.`;
    if (bothOf(holds)) return `Neither is part of a module. The weapon leads both arms, so move its "second" a little along the bar.`;
    return owner(a) === owner(b)
      ? `Both are armour of ${owner(a)}, and a refit cannot move it: mend it in mechs/${owner(a)}.ts, or take the armour of another mech for one of them.`
      : `Neither is part of a module. Take the armour of another mech for one of them.`;
  };
  const wayOut = (c: Clash, a: Measured, b: Measured) => {
    if (c.fix)
      return [
        `${c.fix}: tried, and it clears ${c.more ? `this and ${c.more} more clashes of it` : "this pair"} in every clip.`,
        ...(c.left ? [`Do it first: ${c.left} more may need another change after it.`] : []),
        ...(c.calm ? [`Or ${c.calm}: tried too.`] : []),
      ].join(" ");
    if (c.calm) return `${capital(c.calm)}: tried, and it clears this pair in every clip.`;
    if (c.after)
      return `${capital(c.after)} ${c.after.includes(" and ") ? "move" : "moves"} already, for a line above. Do that first, then look again.`;
    return byHand(c, a, b);
  };
  for (const c of clashes.slice(0, TOLD)) {
    const at = `In "${c.clip}" at ${c.time.toFixed(2)}s, "${c.a.id}" cuts ${c.depth.toFixed(1)}u into`;
    if (c.b) warn(`${at} "${c.b.id}". ${wayOut(c, c.a, c.b)}`);
    else
      warn(
        `${at} the floor. ${c.calm ? `${capital(c.calm)}, or make` : "Make"} it ${Math.ceil(c.depth - c.free!)}u shorter${creature ? ", or lift it" : ""}.`,
      );
  }
  if (clashes.length > TOLD) warn(`...and ${clashes.length - TOLD} more pairs clash in motion.`);
}
