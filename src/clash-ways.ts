// The ways out of a clash, each one tried before it is told.
// An agent does what a message says, so only what worked is told.
//
//   found --> secondFist --> shorterBack --> moduleAway --> armourAway --> oneAway --> swingLess --> where they meet
//             each way writes `fix` into the clashes that it ends, and leaves the others to the next one
//
// A new way is one function, and its name in the list of who can use it: ROBOT or BODY.
import * as THREE from "three";
import { type Assembly, seat as seatOf, solidGeometry } from "./build.ts";
import { buried, floating, strapped } from "./checks.ts";
import { type Clash, type Move, type Pair, type Search, type Stage, TOLD, place, search } from "./clash.ts";
import { LOOSE, plateOf } from "./loose.ts";
import { GROUP, type Measured, boxOf, measured, overlap, plainId, pointsOf } from "./measure.ts";
import { floats } from "./shapes.ts";
import { BONES } from "./skeleton.ts";
import { SLOTS } from "./slots.ts";
import type { Bone, SlotName, Solid, Vec3 } from "./types.ts";

/** What the ways work on together. */
interface Case {
  a: Assembly;
  /** Its armour belongs to another file, so only its modules can move. */
  refit: boolean;
  look: Search;
  found: Clash[];
  /** These have their answer. */
  settled: Set<Clash>;
  /** What moves already. A second move of it would be added to the first, and the two were tried apart. */
  moved: Set<string>;
  /** What would clash if this was another robot. */
  asIf: (change: Partial<Assembly>) => Clash[];
}
/** It may give the whole answer: then no other way is tried. */
type Way = (c: Case) => Clash[] | undefined | void;

/** All clashes, and for the first of them what to do. */
export function clashesOf(
  solids: Measured[],
  a: Assembly,
  refit: boolean,
  stageOf: (solids: Measured[], a: Assembly) => Stage,
  ways: readonly Way[],
): Clash[] {
  const look = search(solids, stageOf(solids, a)),
    c: Case = {
      a,
      refit,
      look,
      found: look.found(),
      settled: new Set(),
      moved: new Set(),
      asIf: (change) => {
        const other = { ...a, ...change };
        return search(solids, stageOf(solids, other)).found();
      },
    };
  for (const way of ways) {
    const all = way(c);
    if (all) return all;
  }
  const told = toldOf(c);
  for (const t of told.slice(0, TOLD)) if (t.b && !t.fix && !t.calm) t.spots = look.meeting(t, t.b, a.chunks);
  return told;
}
const toldOf = ({ found, settled }: Case) => found.filter((c) => c.fix || !settled.has(c));
const same = (p: readonly [Measured, Measured | null], c: Clash) =>
  plainId(p[0]) === plainId(c.a) && (p[1] && plainId(p[1])) === (c.b && plainId(c.b));
const strap = ({ a }: Case, slot: string) => a.chunks.find((c) => c.slot === slot);
const typeOf = (s: Measured) => SLOTS[s.slot as SlotName]?.type;

// ---- what can be moved, and how to say it
/** Something that a person can move by one number in one file. */
interface Lever {
  what: string;
  moves: (o: Measured) => boolean;
  by: (v: Vec3) => Move;
  /** Does it still hang on something, when it moves so far? */
  holds: (v: Vec3) => boolean;
  say: (v: Vec3) => string;
}
const moveOf = (o: Measured, d: THREE.Vector3): Measured => ({
  ...o,
  matrix: new THREE.Matrix4().makeTranslation(d).multiply(o.matrix),
  pts: o.pts.map((p) => p.clone().add(d)),
});
/** Do the solids on the bone of `s` still hang on something when some have moved? What floated before is told elsewhere. */
function stillHeld({ look: { solids } }: Case, s: Measured, by: Move) {
  const frame = solids.filter((o) => o.bone === s.bone && o.frame),
    here = solids.filter((o) => o.bone === s.bone && o.slot === s.slot && !o.frame),
    loose = (list: Measured[]) =>
      floating([...frame, ...list], frame.length ? frame : list.slice(0, 1), (o) => boxOf(o.pts)).flatMap((f) => f.all.map((o) => o.id)),
    before = loose(here),
    moved = here.map((o) => {
      const d = by(o);
      return d ? moveOf(o, d) : o;
    });
  return loose(moved).every((id) => before.includes(id) && !here.some((o) => o.id === id && by(o)));
}
const mountSaid = (slot: string, pos: number[], rot?: readonly number[]) =>
  `Set mounts: { ${slot}: { pos: [${pos.join(", ")}]${rot ? `, rot: [${rot.join(", ")}]` : ""} } }`;
/** A shield, by its mount. */
function shieldLever(c: Case, s: Measured): Lever {
  const { solids } = c.look,
    held = new THREE.Matrix4().extractRotation(seatOf({ slot: s.slot as SlotName })),
    moves = (o: Measured) => o.slot === s.slot,
    by = (v: Vec3) => (o: Measured) => (moves(o) ? new THREE.Vector3(...v).applyMatrix4(held) : null);
  return {
    what: `the mount of "${s.slot}"`,
    moves,
    by,
    holds: (v) =>
      strapped(
        solids.map((o) => ({ s: o, pts: o.pts, by: by(v)(o) })),
        s.slot,
      ),
    say: (v) => {
      const mount = strap(c, s.slot)?.mount || undefined;
      return mountSaid(`"${s.slot}"`, (mount?.pos ?? [0, 0, 0]).map((n, i) => +(n + v[i]!).toFixed(1)), mount?.rot); // prettier-ignore
    },
  };
}
/** What a person can move: a part by its "pos" (copies and the mirrored one follow), a shield by its mount. Never a thing in a hand. */
function lever(c: Case, s: Measured): Lever | null {
  const { solids } = c.look,
    shield = s.gear && typeOf(s) === "arm";
  if (s.hold || (c.refit && !s.gear) || (s.part.copies?.orbit && !shield)) return null;
  if (shield) return shieldLever(c, s);
  // Free parts put in the same place, such as a cloth and its inlay, are one thing: they go together.
  const kin = (o: Measured) =>
      o.part === s.part ||
      (!!s.part.pos &&
        o.bone === s.bone &&
        [o, s].every((x) => x.part.shape === "free" && !x.part.weld) &&
        [o, s].map((x) => JSON.stringify([x.part.pos, x.part.rot])).every((x, _, all) => x === all[0])),
    names = [...new Set(solids.filter((o) => o.gear === s.gear && !o.frame && kin(o)).map((o) => o.part.name))],
    moves = (o: Measured) => o.gear === s.gear && names.includes(o.part.name),
    // A module's parts are written in the module's own directions, and a pair sits mirrored on the two sides.
    turned = (o: Measured, v: THREE.Vector3) => (o.gear ? v.applyMatrix4(new THREE.Matrix4().extractRotation(strap(c, o.slot)!.at!)) : v),
    by = (v: Vec3) => (o: Measured) => (moves(o) ? turned(o, new THREE.Vector3(o.mirrored ? -v[0] : v[0], v[1], v[2])) : null),
    all = names.map((n) => `"${n}"`).join(" and ");
  return {
    what: `${all}${s.gear ? ` of ${s.gear}` : ""}`,
    moves,
    by,
    holds: (v) => (!v[1] || !c.look.feet.includes(s.bone)) && stillHeld(c, s, by(v)), // the sole stays on the ground
    say: (v) => `Add [${v.join(", ")}] to the "pos" of ${all}${s.gear ? ` in modules/${s.gear}.ts` : ""}`,
  };
}
/** Or the whole module, by its hardpoint, both sides at once. It must keep hold of the armour under it. */
function rail(c: Case, s: Measured): Lever | null {
  const { solids, still } = c.look,
    type = typeOf(s),
    at = strap(c, s.slot)?.at,
    mount = strap(c, s.slot)?.mount || undefined;
  if (!s.gear || s.hold || !type || type === "arm" || type === "drone" || !at) return null;
  const moves = (o: Measured) => o.gear === s.gear && typeOf(o) === type,
    by = (v: Vec3) => (o: Measured) => (moves(o) ? new THREE.Vector3(o.slot.endsWith(".R") ? -v[0] : v[0], v[1], v[2]) : null),
    mine = solids.filter((o) => o.slot === s.slot),
    home = solids.filter((o) => !o.gear && o.bone === s.bone),
    p = new THREE.Vector3().setFromMatrixPosition(at);
  if (s.slot.endsWith(".R")) p.x *= -1;
  const held = (v: Vec3) =>
      mine.some((o) => {
        const d = by(v)(o)!,
          { box, axes, pts } = place(o, still[o.bone]!),
          moved = { pts: pts.map((q) => q.clone().add(d)), box: box.clone().translate(d), axes };
        return home.some((h) => overlap(moved, place(h, still[h.bone]!)).depth > 0.3);
      }),
    adrift = !held([0, 0, 0]);
  return {
    what: `the mount of "${s.gear}"`,
    moves,
    by,
    holds: (v) => (adrift || held(v)) && (!v[0] || !!SLOTS[s.slot as SlotName].side), // a pack stays in the middle
    say: (v) => `${mountSaid(type, p.toArray().map((n, i) => +(n + v[i]!).toFixed(1)), mount?.rot)}, which moves the whole "${s.gear}"`, // prettier-ignore
  };
}
/** Does a move of armour push a part into the others, so that it hardly shows? What was hidden before is told elsewhere. */
const hiddenBefore = new WeakMap<Search, Map<Bone, Set<string>>>();
function hides({ look }: Case, by: Move) {
  const was = hiddenBefore.get(look) ?? new Map<Bone, Set<string>>();
  hiddenBefore.set(look, was);
  return [...new Set(look.solids.filter((o) => !o.gear && !o.frame && by(o)).map((o) => o.bone))].some((bone) => {
    const here = look.solids.filter((o) => o.bone === bone && !o.gear);
    if (!was.has(bone)) was.set(bone, new Set(buried(here).map(({ s }) => s.id)));
    const now = here.map((o) => {
      const d = by(o);
      return d ? moveOf(o, d) : o;
    });
    return buried(now).some(({ s }) => !was.get(bone)!.has(s.id));
  });
}
const along = (sizes: number[]) =>
    sizes.flatMap((n) => [0, 1, 2].flatMap((k) => [n, -n].map((d) => [0, 1, 2].map((i) => (i === k ? d : 0)) as unknown as Vec3))),
  /** How far a part is moved, and how far a whole module. The smallest first. */
  STEPS = along([1, 1.5, 2, 3, 4]),
  SLIDES = [
    ...along([1, 2, 3, 4, 6, 8]),
    ...[-4, 4].flatMap((a) =>
      [-4, 4].flatMap((b): Vec3[] => [
        [a, b, 0],
        [a, 0, b],
        [0, a, b],
      ]),
    ),
  ];
/** The smallest of these moves that ends the most of `its`, at least `least` of them, and starts nothing new. */
function bestOf(
  { look: { pairs, clear }, found }: Case,
  l: Lever,
  its: Clash[],
  tries: Vec3[],
  least: number,
  bad: (by: Move) => boolean = () => false,
) {
  const mine = pairs.filter((p) => l.moves(p[0]) || l.moves(p[1])),
    known = mine.filter((p) => found.some((o) => o.b && same(p, o))),
    rest = mine.filter((p) => !known.includes(p));
  let best = { v: null as Vec3 | null, ends: [] as Clash[] };
  for (const v of tries) {
    if (best.ends.length === its.length) break;
    if (!l.holds(v)) continue;
    const by = l.by(v),
      ends = its.filter((c) =>
        clear(
          known.filter((p) => same(p, c)),
          by,
        ),
      );
    if (ends.length > best.ends.length && ends.length >= least && clear(rest, by) && !bad(by)) best = { v, ends };
  }
  return best;
}
/** One move ends many: the first line says it, and the others need none. */
function settle({ settled, moved }: Case, l: Lever, its: Clash[], { v, ends }: { v: Vec3; ends: Clash[] }) {
  Object.assign(ends[0]!, { fix: l.say(v), more: ends.length - 1, left: its.length - ends.length });
  for (const c of its) settled.add(c);
  moved.add(l.what);
}

// ---- the ways
/** A weapon in both hands leads the arms. If it cuts an arm, the other fist may sit in the wrong place on the bar. */
const secondFist: Way = (c) => {
  const { a, found, asIf } = c,
    led = Object.entries(a.holds).find(([, h]) => h.second),
    cutsArm = (x: Clash) => !!x.b && [x.a, x.b].some((s) => s.hold) && [x.a, x.b].some((s) => /^(foreArm|hand|upperArm)/.test(s.bone));
  if (!led || !found.some(cutsArm)) return;
  const [slot, h] = led,
    [x, y, z] = h.second!.at;
  for (const d of [-1.5, 1.5, -3, 3]) {
    const at: Vec3 = [x, y, +(z + d).toFixed(1)];
    if (Math.abs(at[2]) < 7 || Math.abs(at[2]) > 20) continue;
    const left = asIf({ holds: { ...a.holds, [slot]: { ...h, second: { ...h.second!, at } } } });
    if (left.some(cutsArm) || left.length >= found.length) continue;
    const mine = found.filter(cutsArm);
    Object.assign(mine[0]!, { fix: `Set second: { at: [${at.join(", ")}] } in modules/${strap(c, slot)!.from}.ts`, more: mine.length - 1 });
    // The arms move, so the other lines wait for the next look.
    return [mine[0]!, ...found.filter((o) => !cutsArm(o)).map((o) => (o.b ? { ...o, after: "the second fist" } : o))];
  }
  return;
};
/** The handle needs this much behind the fist. */
const SHORTEST = -6;
/** The same solid with nothing behind `z` of its module: what was there is pushed flat against that plane. */
function cutBack(s: Measured, at: THREE.Matrix4, z: number): Measured {
  const back = at.clone().invert(),
    mesh = solidGeometry(s).map(({ geometry, color }) => {
      const flat = floats(geometry.applyMatrix4(back)).map((v, i) => (i % 3 === 2 ? Math.max(z, v) : v));
      return { color, at: flat, tri: flat.slice(0, flat.length / 3).map((_, i) => i) };
    });
  return measured({ ...s, part: { name: s.part.name, color: s.part.color, shape: "free", mesh } as Solid, matrix: at });
}
/** The barrel of a gun runs along the forearm, so a long stock goes up past the elbow and into the shoulder. No armour can
 * move out of that way: try how short the back of the weapon must be. */
const shorterBack: Way = (c) => {
  const { look, found, settled } = c;
  for (const gear of new Set(found.flatMap(({ a }) => (a.hold && a.gear ? [a.gear] : [])))) {
    const its = found.filter((o) => o.a.hold && o.a.gear === gear && o.b && GROUP(o.b.bone) === `shoulder${GROUP(o.a.bone)!.slice(-1)}`);
    if (!its.length) continue;
    const held = look.solids.filter((s) => s.hold && s.gear === gear), // in both hands, if he has two: it is one file
      at = (s: Measured) => strap(c, s.slot)!.at!,
      own = look.pairs.filter((p) => held.includes(p[0]) && its.some((o) => same(p, o))),
      back = Math.min(...held.map((s) => boxOf(s.pts.map((p) => p.clone().applyMatrix4(at(s).clone().invert()))).min.z));
    for (let z = Math.ceil(back); z <= SHORTEST; z++) {
      const short = new Map(held.map((s) => [s, cutBack(s, at(s), z)]));
      if (!look.clear(own.map(([a, b]): Pair => [short.get(a)!, b]))) continue;
      its[0]!.fix = `Let nothing of it reach further back than z = ${z} in modules/${gear}.ts (now ${Math.round(back)}), because there it goes up along the arm`;
      its[0]!.more = its.length - 1;
      for (const o of its) settled.add(o);
      break;
    }
  }
};
/** A module that meets things is in the wrong place, so first try to move all of it: the smallest move that ends most. */
const moduleAway: Way = (c) => {
  for (const gear of new Set(c.found.flatMap((o) => [o.a.gear, o.b?.gear]).filter((g) => g))) {
    const its = c.found.filter((o) => o.b && !c.settled.has(o) && (o.a.gear === gear || o.b.gear === gear)),
      first = its.flatMap((o) => [o.a, o.b!]).find((s) => s.gear === gear),
      l = first && (rail(c, first) ?? (typeOf(first) === "arm" ? lever(c, first) : null));
    if (!l) continue;
    const { v, ends } = bestOf(c, l, its, SLIDES, its.length / 2);
    if (v) settle(c, l, its, { v, ends });
  }
};
/** The same for a part of the armour that meets two things or more. A move for each pair is true for that pair alone:
 * a person who makes them all adds them up, and the sum was never tried. Of two parts that can end as much, the one
 * that moves less is told. */
const armourAway: Way = (c) => {
  for (;;) {
    const levers = new Map<string, Lever>();
    for (const o of c.found.slice(0, TOLD))
      for (const s of o.b && !c.settled.has(o) ? [o.a, o.b] : []) {
        const l = s.gear || s.frame ? null : lever(c, s);
        if (l && !c.moved.has(l.what)) levers.set(l.what, l);
      }
    const [best] = [...levers.values()]
      .flatMap((l) => {
        const its = c.found.filter((o) => o.b && !c.settled.has(o) && (l.moves(o.a) || l.moves(o.b))),
          { v, ends } = bestOf(c, l, its, its.length > 1 ? STEPS : [], 2, (by) => hides(c, by));
        return v ? [{ l, its, v, ends }] : [];
      })
      .sort((p, q) => q.ends.length - p.ends.length || Math.hypot(...p.v) - Math.hypot(...q.v));
    if (!best) return;
    settle(c, best.l, best.its, best);
  }
};
/** One of the two that meet moves. One move for one thing in one answer. */
const oneAway: Way = (c) => {
  const { look, found, moved } = c;
  for (const o of toldOf(c).slice(0, TOLD)) {
    if (!o.b || o.fix) continue;
    const both = [o.a, o.b] as const,
      mine = look.pairs.filter((p) => same(p, o)),
      withAll = (steps: Vec3[], find: typeof lever) => steps.flatMap((v) => both.map((s) => find(c, s)).flatMap((l) => (l ? [{ v, l }] : [])));
    o.after = both.flatMap((s) => [lever(c, s), rail(c, s)]).find((l) => l && moved.has(l.what))?.what;
    if (o.after) continue; // a move of the other one would be tried against a place that is given up
    for (const { v, l } of [...withAll(STEPS, lever), ...withAll(SLIDES, rail)]) {
      const by = l.by(v);
      if (!look.clear(mine, by) || !l.holds(v)) continue;
      // A welded part does not only move: its back stays on the body, so it gets longer or shorter. Look at the real one.
      const real = new Map<Measured, Measured>(),
        alone = (s: Measured) => !look.solids.some((q) => q.part.name === s.part.weld && q.gear === s.gear && by(q));
      for (const s of mine.flat())
        if (s.remade && by(s) && alone(s) && !real.has(s)) {
          const made = s.remade(by(s)!);
          real.set(s, { ...made, pts: pointsOf(made).pts, rest: s.rest });
        }
      const made = new Set(real.values()),
        now = (list: readonly Pair[]) => list.map(([a, b]): Pair => [real.get(a) ?? a, real.get(b) ?? b]),
        move = (s: Measured) => (made.has(s) ? new THREE.Vector3() : by(s));
      if (real.size && !look.clear(now(mine), move)) continue;
      const others = look.pairs.filter((p) => !same(p, o) && (l.moves(p[0]) || l.moves(p[1])) && !found.some((q) => q.b && same(p, q)));
      if (!look.clear(now(others), move) || hides(c, by)) continue;
      o.fix = l.say(v);
      moved.add(l.what);
      break;
    }
  }
};
/** A plate that swings less may end it too. Often one plate meets many things, so each try is kept. */
const swingLess: Way = (c) => {
  const { a, found, asIf } = c,
    calmed = new Map<string, Clash[]>();
  for (const o of toldOf(c).slice(0, TOLD)) {
    const plate = [o.a, o.b].find((s) => s && !s.gear && plateOf(s.bone) in LOOSE),
      now = plate ? (a.loose[plate.bone] ?? 1) : 0;
    if (!plate || !now) continue;
    const name = plateOf(plate.bone);
    for (const share of [0.6, 0.3, 0].map((x) => +(x * now).toFixed(2))) {
      const key = `${name} ${share}`,
        sides = Object.fromEntries(BONES.filter((b) => plateOf(b.name) === name && a.loose[b.name] !== 0).map((b) => [b.name, share])),
        left = calmed.get(key) ?? asIf({ loose: { ...a.loose, ...sides } });
      calmed.set(key, left);
      if (left.length >= found.length || left.some((q) => same([q.a, q.b], o))) continue;
      o.calm = `set loose: { ${name}: ${share} } in mechs/${strap(c, plate.slot)!.from}.ts, so that it swings less`;
      break;
    }
  }
};
/** For a robot, and for a creature: it has no gear, and its plates swing as its body says. */
export const ROBOT: readonly Way[] = [secondFist, shorterBack, moduleAway, armourAway, oneAway, swingLess],
  BODY: readonly Way[] = [armourAway, oneAway];
