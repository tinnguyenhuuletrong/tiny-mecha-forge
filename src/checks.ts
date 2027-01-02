// The checks that are true of every body, a robot or a creature. Each one is small, looks at one thing, and says what to do.
// What only a robot has (slots, shields, a big head) is in validate.ts. What only a creature has (feet, balance) is in body.ts.
import * as THREE from "three";
import { ConvexHull } from "three/examples/jsm/math/ConvexHull.js";
import { type Assembly, type Placed, expand, solidGeometry } from "./build.ts";
import { BESIDE } from "../fx/fight.ts";
import { strikeOf } from "./facts.ts";
import { clipsOf } from "./moves.ts";
import { LIMITS } from "./limits.ts";
import {
  type Box,
  type Measured,
  type Posed,
  type Say,
  type Shaped,
  type V,
  apart,
  axesOf,
  boxOf,
  bvhOf,
  facets,
  gapOf,
  piecesOf,
  plainId,
  pointsOf,
  shown,
} from "./measure.ts";
import { posed, worldMatrices } from "./modes.ts";
import { READY } from "./pose.ts";
import { inside, seat, skinOf } from "./seam.ts";
import { floats } from "./shapes.ts";
import { isFormBone } from "./skeleton.ts";
import type { Bone, Vec3 } from "./types.ts";

export interface Result {
  errors: string[];
  warnings: string[];
  /** Not faults: things worth another look. */
  hints?: string[];
  report: Record<string, unknown> | null;
}
/** A design as it was built, and who listens to what the checks say. */
export interface Built {
  of: Assembly;
  /** With the frame and the gear, but without what only a form shows. */
  solids: Measured[];
  /** What shows only in a form, such as the wings of a ship. */
  extras: Measured[];
  triangles: number;
  /** How much of the armour each colour covers. */
  area: Record<string, number>;
  /** Where a bone begins, when it stands still. */
  joint: (bone: Bone) => V;
}
/** Measures every solid. `err` hears of each one that cannot be built. */
export function builtOf(a: Assembly, joint: Built["joint"], err: Say): Built {
  const b: Built = { of: a, solids: [], extras: [], triangles: 0, area: {}, joint };
  for (const s of expand(a))
    try {
      const r = pointsOf(s),
        hidden = isFormBone(s.bone); // it shows only when what he carries does not
      if (!hidden) b.triangles += r.triangles;
      if (!s.frame && !s.gear) for (const [k, v] of Object.entries(r.area)) b.area[k] = (b.area[k] ?? 0) + v;
      (hidden ? b.extras : b.solids).push({ ...s, pts: r.pts, rest: boxOf(r.pts).translate(joint(s.bone)) });
    } catch (e) {
      err(`"${s.id}": ${(e as Error).message}.`);
    }
  return b;
}
export interface Judge {
  warn: Say;
  /** Not a fault for sure: somebody has to look. */
  hint: Say;
  /** Can a person see this spot in any of its moves? */
  seen: Seen;
  feet: readonly string[];
  /** Look at its moves too. */
  motion: boolean;
  /** It wears finished parts of others, so nobody can mend a part here. */
  worn?: boolean;
}
type Check = (b: Built, j: Judge) => void;

/** Nothing hangs in the air, no part is a loose sticker, and no two colours lie in one plane. */
const joined: Check = ({ solids, joint }, { warn, seen, feet, worn }) => {
  const said = new Set<string>(),
    once: Say = (t) => void (said.has(t) || (said.add(t), warn(t))); // left and right are one fault
  for (const bone of new Set(solids.filter((s) => !s.frame).map((s) => s.bone))) {
    const here = solids.filter((s) => s.bone === bone && !s.gear),
      seeds = here.filter((s) => s.frame);
    if (!seeds.length) {
      // no frame piece here, so start from the solid nearest the joint
      const at = joint(bone),
        first = [...here].sort((a, b) => a.rest.distanceToPoint(at) - b.rest.distanceToPoint(at))[0];
      if (first) {
        seeds.push(first);
        const d = first.rest.distanceToPoint(at);
        const held = () => solids.some((o) => o.bone !== bone && !o.gear && gapOf(o.rest, first.rest) < 1.5 && airBetween(o, first) < 1.5);
        if (d > 7 && !held())
          warn(
            `"${first.id}" starts ${d.toFixed(1)}u from its joint (${bone}) and touches nothing else, so it will look detached. Reach for the joint.`,
          );
      }
    }
    if (worn) continue;
    const loose = floating(here, seeds, (s) => s.rest);
    seams(here, new Set(loose.flatMap((l) => l.all)), warn);
    flicker(here, seen, once, feet);
    for (const l of loose) if (!l.solid.mirrored) warn(`On ${bone}, ${hanging(l)}`);
  }
};
const buriedParts: Check = ({ solids }, { warn, worn }) => {
  if (worn) return;
  for (const here of Map.groupBy(
    solids.filter((s) => !s.gear),
    (s) => s.bone,
  ).values())
    for (const { s, open } of buried(here))
      warn(
        `"${s.id}" is ${Math.round((1 - open) * 100)}% inside other solids, so it hardly shows. Move it 1-3u out of them or delete it; if it is meant, say why in its "note".`,
      );
};
const wrongPoints: Check = ({ solids }, { hint, worn }) => {
  for (const s of worn ? [] : solids.filter((s) => !s.frame)) {
    const at = lopsided(s);
    if (at)
      hint(
        `"${s.id}" is the same left and right, but in one place: its mesh near ${at.join(" is not like ")}. If one of the two is a wrong point, mend it; if it is meant, say so in its "note".`,
      );
  }
};
const budget: Check = ({ solids, triangles }, { warn, worn }) => {
  const most = worn ? LIMITS.refit : LIMITS.triangles;
  if (triangles > most) {
    const sum = (key: (s: Measured) => string) => {
      const count: Record<string, number> = {};
      for (const s of solids) count[key(s)] = (count[key(s)] ?? 0) + solidGeometry(s).reduce((n, { geometry }) => n + floats(geometry).length / 9, 0);
      return Object.entries(count)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([id, n]) => `"${id}" ${n}`)
        .join(", ");
    };
    warn(
      `${triangles} triangles, with frame and gear; the budget is ${most}. Most are in ${sum((s) => (s.frame ? "frame" : (s.gear ?? s.slot.replace(/\.R$/, ".L"))))}. The heaviest parts: ${sum(plainId)}. Use fewer "sides" or segments, first where the part is small.`,
    );
  }
  if (solids.length > LIMITS.solids) warn(`${solids.length} solids; the budget is ${LIMITS.solids}.`);
};
const oneColour: Check = ({ area }, { warn }) => {
  const total = Object.values(area).reduce((a, b) => a + b, 0),
    [color, much] = Object.entries(area).sort((a, b) => b[1] - a[1])[0] ?? ["", 0],
    share = Math.round((much / total) * 100);
  if (share > 80) warn(`"${color}" covers ${share}% of the armour: it will read as one lump. Aim near 60 / 25 / 10 / 5.`);
};
/** A game asks the numbers of a blow whom it hits. They are measured, so a strange weapon or a new move can miss the one enemy there is. */
const aims: Check = ({ of }, { warn, motion }) => {
  for (const [name, clip] of motion ? Object.entries(clipsOf(of)) : []) {
    const arc = strikeOf(of, clip)?.arc;
    if (!arc || (arc[0] < BESIDE && arc[1] > -BESIDE)) continue;
    const side = arc[0] > 0 ? "left" : "right",
      [least, most] = arc.map(Math.abs).sort((a, b) => a - b);
    warn(
      `"${name}" misses an enemy right in front: while it hurts, what strikes passes only from ${least}° to ${most}° to the ${side}. Look at it with strip:${name}: at ${clip.hit} s what strikes must point ahead. Turn it there${of.mech ? ", or give him another weapon" : ""}.`,
    );
  }
};
/** A new check for every body is one function, and its name here. */
export const CHECKS: readonly Check[] = [joined, budget, oneColour, buriedParts, wrongPoints, aims];

/** The pieces of a solid with the ways its faces look: all that is needed to find a gap between two of them. */
const faced = new WeakMap<Placed, { pts: V[]; ways: V[]; tops: number[]; box: Box }[]>();
function facesOf(s: Shaped) {
  let out = faced.get(s);
  if (!out) {
    out = piecesOf(s).map((pts) => {
      const ways = new Map<string, V>();
      if (pts.length > 3)
        for (const { normal: n } of new ConvexHull().setFromPoints(pts).faces) ways.set(`${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)}`, n);
      const list = [...ways.values()];
      // How far it reaches along each of its own faces: asked for every neighbour, so found once.
      return { pts, ways: list, tops: list.map((n) => Math.max(...pts.map((v) => v.dot(n)))), box: boxOf(pts) };
    });
    faced.set(s, out);
  }
  return out;
}
/** The air between two solids on one bone, by their real shapes. Never more than there is. */
function airBetween(a: Shaped, b: Shaped): number {
  let least = Infinity;
  for (const p of facesOf(a))
    for (const q of facesOf(b)) {
      let gap = gapOf(p.box, q.box);
      for (const [one, two] of [
        [p, q],
        [q, p],
      ] as const)
        for (const [i, n] of one.ways.entries()) {
          if (gap >= least) break;
          gap = Math.max(gap, Math.min(...two.pts.map((v) => v.dot(n))) - one.tops[i]!);
        }
      least = Math.min(least, gap);
      if (least < 0.5) return least;
    }
  return least;
}
const touch = (a: Shaped, b: Shaped, box: Box, other: Box) => box.clone().expandByScalar(0.3).intersectsBox(other) && airBetween(a, b) < 0.6;
/** Groups of solids that no chain of touching solids ties to `seeds`. One line per group: its nearest solid, and what hangs on it. */
export function floating<T extends Shaped>(solids: T[], seeds: T[], box: (s: T) => Box): { solid: T; gap: number; from: T; all: T[] }[] {
  const grow = (from: T[]) => {
    const seen = new Set(from);
    for (const o of seen) for (const s of solids) if (!seen.has(s) && touch(o, s, box(o), box(s))) seen.add(s); // a Set also walks what is added on the way
    return seen;
  };
  const held = grow(seeds),
    left = new Set(solids.filter((s) => !held.has(s))),
    out: { solid: T; gap: number; from: T; all: T[] }[] = [];
  for (const first of left) {
    const all = [...grow([first])];
    for (const s of all) left.delete(s);
    const best = all
      .flatMap((s) =>
        [...held]
          .sort((p, q) => gapOf(box(p), box(s)) - gapOf(box(q), box(s)))
          .slice(0, 8)
          .map((o) => ({ solid: s, gap: airBetween(o, s), from: o, all })),
      )
      .sort((p, q) => p.gap - q.gap)[0]!;
    out.push(best);
  }
  return out;
}
/** The shortest straight way that makes `solid` touch `from`. Tried, so it is true. */
function wayTo(solid: Shaped, gap: number, from: Shaped): Vec3 | null {
  for (let far = Math.ceil(gap); far <= gap + 6; far++)
    for (const axis of [1, 2, 0])
      for (const sign of [-1, 1]) {
        const way: Vec3 = [0, 1, 2].map((i) => (i === axis ? sign * far : 0)) as unknown as Vec3,
          by = new THREE.Vector3(...way),
          moved = { ...solid, matrix: new THREE.Matrix4().makeTranslation(by).multiply(solid.matrix), pts: solid.pts.map((p) => p.clone().add(by)) };
        if (touch(from, moved, boxOf(from.pts), boxOf(moved.pts))) return way;
      }
  return null;
}
/** "x floats 3.0u from y": what to do about it. */
export const hanging = ({ solid, gap, from, all }: { solid: Shaped; gap: number; from: Shaped; all: Shaped[] }) => {
  const way = wayTo(solid, gap, from),
    own = plainId(solid),
    names = [...new Set(all.map(plainId))],
    rest = names.filter((n) => n !== own),
    // What it carries comes with it, or that would float next.
    moves = names.length > 3 ? `"${own}" and of all that it carries` : `"${names.join('" and "')}"`;
  return `"${solid.id}" floats ${gap.toFixed(1)}u from "${from.id}", the nearest solid that is held${rest.length ? `, and carries "${rest.join('", "')}"` : ""}. ${way ? `Add [${way.join(", ")}] to the "pos" of ${moves}: tried, and it touches` : `Move it ${(gap + 1).toFixed(0)}u closer`}. Or make ${from.frame ? `it deep enough to reach "${from.id}", which is the inner frame` : `"${from.id}" long enough to reach it`}.`;
};
/** Does the shield still touch the arm that carries it? `by` moves a solid, in its bone's space, on the way. */
export function strapped(solids: { s: Placed; pts: V[]; by?: V | null }[], slot: string): boolean {
  const m = worldMatrices(posed(READY)),
    side = slot.slice(-1),
    put = ({ s, pts, by }: (typeof solids)[number]): Posed => {
      const at = pts.map((p) => (by ? p.clone().add(by) : p.clone()).applyMatrix4(m[s.bone]));
      return { pts: at, box: boxOf(at), axes: axesOf(m[s.bone]) };
    },
    own = solids.filter(({ s }) => s.slot === slot).map(put),
    limb = solids.filter(({ s }) => s.slot === `sleeve.${side}` || (s.frame && (s.bone === `foreArm.${side}` || s.bone === `hand.${side}`))).map(put);
  return own.some((a) => limb.some((b) => gapOf(a.box, b.box) < 1.5 && apart(a, b) < 1.5));
}
/** Where people look from: all round, level and from above. */
const EYES = [0, 45, 90, 135, 180, 225, 270, 315].flatMap((yaw) =>
  [3, 35].map((up) => new THREE.Vector3().setFromSphericalCoords(1, ((90 - up) * Math.PI) / 180, (yaw * Math.PI) / 180)),
);
/** Can a person see this spot, on a face that looks along `n`, in any of these poses? Both in the space of the bone. */
export type Seen = (bone: Bone, at: V, n: V) => boolean;
export function eyesOn(solids: Shaped[], poses: Partial<Record<Bone, THREE.Matrix4>>[]): Seen {
  const on = Map.groupBy(solids, (s) => s.bone),
    back = poses.map((m) => new Map([...on.keys()].map((b) => [b, m[b]!.clone().invert()]))),
    // A ray that misses the box of a solid misses the solid: most do, and need no look at its triangles.
    room = new Map(solids.map((s) => [s, boxOf(s.pts).expandByScalar(1e-3)]));
  return (bone, at, n) =>
    poses.some((m, i) => {
      const from = at.clone().addScaledVector(n, 0.1).applyMatrix4(m[bone]!),
        way = n.clone().transformDirection(m[bone]!);
      return EYES.some(
        (eye) =>
          way.dot(eye) > 0.15 &&
          ![...on].some(([b, list]) => {
            const ray = new THREE.Ray(from.clone(), eye.clone()).applyMatrix4(back[i]!.get(b)!);
            return list.some((s) => ray.intersectsBox(room.get(s)!) && bvhOf(s).raycastFirst(ray, THREE.DoubleSide));
          }),
      );
    });
}
const SAME = 0.03; // u between two faces that the hangar's camera cannot tell apart from its furthest place
/**
 * Two colours in one plane: the screen shows a bit of each and it flickers. Told only where it can be seen,
 * in any move: a sleeve ends in front of the camera when the arm bends, and a sole shows when the robot kneels or flies.
 */
export function flicker(solids: Shaped[], seen: Seen, warn: Say, feet: readonly string[] = ["foot.L", "foot.R"]) {
  type Face = { s: Shaped; color: string; tri: [V, V, V]; n: V; at: number };
  const faces: Face[] = [],
    skins = new Map<Shaped, ReturnType<typeof skinOf>>();
  for (const s of solids) {
    const pieces = solidGeometry(s).map(({ geometry, color }) => ({ color: `${s.gear ?? s.chunk.from}/${color}`, at: floats(geometry) }));
    skins.set(s, skinOf(pieces.flatMap((p) => p.at)));
    for (const { color, at } of pieces)
      for (let i = 0; i < at.length; i += 9) {
        const tri = [0, 3, 6].map((k) => new THREE.Vector3(at[i + k], at[i + k + 1], at[i + k + 2])) as [V, V, V],
          n = tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0]));
        if (n.length() < 0.4) continue;
        n.normalize();
        faces.push({ s, color, tri, n, at: n.dot(tri[0]) });
      }
  }
  faces.sort((a, b) => a.at - b.at);
  const found = new Map<string, { a: Shaped; b: Shaped; n: V; area: number }>();
  for (const [i, a] of faces.entries())
    for (let j = i + 1; j < faces.length && faces[j]!.at - a.at < SAME; j++) {
      const b = faces[j]!;
      if (a.s === b.s || a.color === b.color || (a.s.frame && b.s.frame) || a.n.dot(b.n) < 0.9998) continue;
      const both = shared(a.tri, b.tri, a.n);
      if (both.length < 3) continue;
      const middle = both.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(both.length),
        area = both.slice(2).reduce((sum, p, k) => sum + both[k + 1]!.clone().sub(both[0]!).cross(p.clone().sub(both[0]!)).length() / 2, 0);
      if (area < 0.02) continue;
      const spots = [middle, ...both.map((p) => p.clone().lerp(middle, 0.3))],
        open = spots.filter((p) => !solids.some((o) => inside(p.clone().addScaledVector(a.n, 0.1), skins.get(o)!)) && seen(a.s.bone, p, a.n));
      const [one, two] = a.s.frame || (!b.s.frame && solids.indexOf(a.s) > solids.indexOf(b.s)) ? [b.s, a.s] : [a.s, b.s],
        key = `${plainId(one)}|${plainId(two)}|${a.n.toArray().map(Math.round)}`,
        sum = found.get(key) ?? { a: one, b: two, n: a.n.clone(), area: 0 };
      sum.area += (area * open.length) / spots.length;
      found.set(key, sum);
    }
  for (const { a, b, n, area } of found.values()) {
    if (area < 4) continue; // smaller is a few dots
    if (a.mirrored) n.x *= -1; // said for the side that is written down
    const k = [n.x, n.y, n.z].reduce((best, v, i, all) => (Math.abs(v) > Math.abs(all[best]!) ? i : best), 0),
      [one, two] = [`"${plainId(a)}"`, b.frame ? `the frame's "${plainId(b)}"` : `"${plainId(b)}"`];
    warn(
      `${one} and ${two} have a face in the same plane, so it will flicker. ${
        feet.includes(a.bone) && n.y < -0.9
          ? `It is the sole, which shows when the foot is lifted: raise the bottom of the one that must not show 0.3u, and leave the other on the floor.`
          : `Move or grow ${one} 0.3u toward ${n.getComponent(k) > 0 ? "+" : "-"}${"xyz"[k]}.`
      }`,
    );
  }
}
/** What two triangles in one plane share. */
function shared(a: V[], b: [V, V, V], n: V): V[] {
  let poly = a;
  for (let i = 0; i < 3 && poly.length > 2; i++) {
    const p = b[i]!,
      in_ = n.clone().cross(b[(i + 1) % 3]!.clone().sub(p)),
      side = poly.map((q) => q.clone().sub(p).dot(in_));
    poly = poly.flatMap((q, j) => {
      const k = (j + 1) % poly.length,
        [s, t] = [side[j]!, side[k]!];
      return [...(s >= 0 ? [q] : []), ...(s >= 0 !== t >= 0 ? [q.clone().lerp(poly[k]!, s / (s - t))] : [])];
    });
  }
  return poly;
}
/**
 * Seams between solids of one bone. A part can touch in one point and still stand off its body like a loose sticker:
 * it passes the floating test, and from the side a person sees through behind it.
 */
export function seams(solids: Shaped[], known: Set<Placed>, warn: Say) {
  const skins = new Map(solids.map((s) => [s, skinOf(solidGeometry(s).flatMap(({ geometry }) => floats(geometry)))]));
  for (const s of solids) {
    if (s.frame || s.gear || s.mirrored || s.part.note || known.has(s)) continue; // a note says it is meant
    const others = solids.filter((o) => o !== s && o.bone === s.bone),
      { held, air, gap, on } = seat(
        skins.get(s)!.tris,
        others.map((o) => skins.get(o)!),
      ),
      [least, most] = s.part.shape === "free" ? [0.12, 0.15] : [0.12, 0.3];
    if (held > least! || air < most!) continue;
    const body = others.find((o) => skins.get(o) === on);
    warn(
      `"${s.id}" hardly touches "${body?.id}": there is up to ${gap.toFixed(1)}u of air behind it. ${
        s.part.weld || !body || body.frame || body.part === s.part
          ? "Sink it 1-3u in until its whole back is inside."
          : `Add weld: "${body.part.name}" to pull its back onto it, or sink it in.`
      }`,
    );
  }
}

/** A strap round a case: thin, and its rim shows all round. Most of it is inside, and it is plain to see. */
function strapLike(s: Measured, open: number) {
  const [thick, wide] = s.rest.getSize(new THREE.Vector3()).toArray().sort((a, b) => a - b); // prettier-ignore
  return s.part.shape !== "free" && thick! * 3 < wide! && open > 0.07 && open * facets(s).reduce((sum, f) => sum + f.size, 0) > 30;
}
/** The solids on one bone that hardly show, and how much of each does. A note says it is meant, and an inlay is sunk on purpose. */
export function buried(here: Measured[]): { s: Measured; open: number }[] {
  const skins = here.map((s) => ({ tris: solidGeometry(s).flatMap(({ geometry }) => [...floats(geometry)]), box: boxOf(s.pts) }));
  return here.flatMap((s, i) => {
    if (s.frame || s.mirrored || s.part.note) return [];
    const open = shown(
      s,
      skins.filter((_, k) => k !== i),
    );
    if (open >= (s.part.shape === "free" ? 0.04 : 0.12)) return [];
    return strapLike(s, open) ? [] : [{ s, open }];
  });
}
/** A free shape in the middle of the body that is the same on both sides but for one place: that place and its mirror image, as its mesh has them. */
function lopsided(s: Measured): [string, string] | null {
  if (s.part.shape !== "free" || s.part.weld || s.gear || s.part.note || /\.[LR]$/.test(s.bone)) return null;
  const skin = bvhOf(s),
    flip = (p: V) => p.clone().multiply(new THREE.Vector3(-1, 1, 1)),
    off = s.pts.map((p) => ({ p, d: skin.closestPointToPoint(flip(p))!.distance })),
    worst = off.reduce((a, b) => (b.d > a.d ? b : a)),
    drawn = s.matrix.clone().invert(),
    say = (p: V) => `[${p.clone().applyMatrix4(drawn).toArray().map(Math.round).join(", ")}]`;
  return worst.d > 1.5 && off.filter((o) => o.d < 0.3).length > off.length * 0.8 ? [say(worst.p), say(flip(worst.p))] : null;
}
