// Does the folded creature look like the thing it says it is? The author drew that thing as a mould, 1 to 5 plain blocks.
// Both are looked at from five sides. At each point of a side we ask how deep the eye goes before it meets something, and compare.
//
//   the mould   |‾‾‾‾‾‾‾‾|      the creature  |‾‾‾\_/‾‾|__       a pit where it is deeper, or where there is nothing
//                                                   pit    sticks out
import { Box3, Matrix4, Vector3 } from "three";
import type { Placed } from "./build.ts";
import { type Chunk, solidGeometry, solidsOf } from "./build.ts";
import { type FreeForm, type Place, foldOf, movesFor } from "./free-form.ts";
import { LIMITS } from "./limits.ts";
import type { Lump } from "./mass.ts";
import { massOf } from "./mass.ts";
import { type Measured, type Say, apart, axesOf, boxOf, gapOf, meet, overlap, plainId, pointsOf } from "./measure.ts";
import { type Sample, worldMatrices } from "./modes.ts";
import type { Joint, Turned } from "./rig.ts";
import { floats } from "./shapes.ts";

type K = "x" | "y" | "z";
/** right and up on the picture, and the axis the eye looks along. `from` 1: the eye is on its + side. */
const SIDES: Record<string, { u: K; v: K; w: K; from: 1 | -1 }> = {
  front: { u: "x", v: "y", w: "z", from: 1 },
  back: { u: "x", v: "y", w: "z", from: -1 },
  "left side": { u: "z", v: "y", w: "x", from: 1 },
  "right side": { u: "z", v: "y", w: "x", from: -1 },
  top: { u: "x", v: "z", w: "y", from: 1 },
};
const WAYS: Record<K, [string, string]> = { x: ["to its right", "to its left"], y: ["down", "up"], z: ["back", "ahead"] };
interface Skin {
  id: string;
  bone: string;
  /** Triangles in the world, nine numbers each. */
  xyz: number[];
}
/** What the eye meets at each point of one side: how far out it is, and which skin. One point is one u. With a bone: only its skins. */
function look(skins: readonly Skin[], room: Box3, { u, v, w, from }: (typeof SIDES)[string], bone?: string) {
  const I = { x: 0, y: 1, z: 2 },
    wide = Math.ceil(room.max[u] - room.min[u]),
    high = Math.ceil(room.max[v] - room.min[v]),
    out = new Float32Array(wide * high).fill(-Infinity),
    who = new Int32Array(wide * high).fill(-1);
  skins.forEach(({ xyz, bone: b }, n) => {
    if (bone !== undefined && b !== bone) return;
    const U = (k: number) => xyz[k + I[u]]! - room.min[u],
      V = (k: number) => xyz[k + I[v]]! - room.min[v],
      W = (k: number) => xyz[k + I[w]]! * from;
    for (let i = 0; i < xyz.length; i += 9) {
      const [au, av, aw] = [U(i), V(i), W(i)],
        [bu, bv, bw] = [U(i + 3), V(i + 3), W(i + 3)],
        [cu, cv, cw] = [U(i + 6), V(i + 6), W(i + 6)],
        area = (bu - au) * (cv - av) - (cu - au) * (bv - av);
      if (Math.abs(area) < 1e-6) continue;
      for (let y = Math.max(0, Math.ceil(Math.min(av, bv, cv) - 0.5)); y < high && y + 0.5 <= Math.max(av, bv, cv); y++)
        for (let x = Math.max(0, Math.ceil(Math.min(au, bu, cu) - 0.5)); x < wide && x + 0.5 <= Math.max(au, bu, cu); x++) {
          const b = ((x + 0.5 - au) * (cv - av) - (cu - au) * (y + 0.5 - av)) / area,
            c = ((bu - au) * (y + 0.5 - av) - (x + 0.5 - au) * (bv - av)) / area;
          if (b < -1e-6 || c < -1e-6 || b + c > 1 + 1e-6) continue;
          const d = aw + b * (bw - aw) + c * (cw - aw);
          if (d > out[y * wide + x]!) {
            out[y * wide + x] = d;
            who[y * wide + x] = n;
          }
        }
    }
  });
  return { wide, high, out, who };
}
/** Leaves out what is thinner than 4 u: a seam between two parts is no hole, and a rivet is no lump. */
function broad(bad: Uint8Array, wide: number, size = 4): Uint8Array {
  const out = new Uint8Array(bad.length),
    n = [...Array(size * size).keys()].map((k) => (k % size) + Math.floor(k / size) * wide),
    last = size - 1;
  for (let p = 0; p + last * wide + last < bad.length; p++)
    if (p % wide < wide - last && n.every((d) => bad[p + d])) for (const d of n) out[p + d] = 1;
  return out;
}
/** Points that lie side by side, the biggest group first. */
function groupsOf(bad: Uint8Array, wide: number): number[][] {
  const out: number[][] = [];
  for (let s = 0; s < bad.length; s++) {
    if (!bad[s]) continue;
    const group = [s];
    bad[s] = 0;
    for (const p of group)
      for (const q of [p % wide ? p - 1 : -1, (p + 1) % wide ? p + 1 : -1, p - wide, p + wide])
        if (bad[q]) {
          bad[q] = 0;
          group.push(q);
        }
    out.push(group);
  }
  return out.sort((a, b) => b.length - a.length);
}

const placed = (s: Pick<Placed, "part" | "matrix">, M = new Matrix4()) =>
  solidGeometry(s).flatMap(({ geometry }) => floats(geometry.applyMatrix4(M)));
/** Its name without the marks of the mirrored ones. */
const plain = (id: string) => id.replace(/'+$/, "");
/** What is wrong on the left and as much on the right is said once. The key ends with the bone. */
const oneSide = <T>(found: Map<string, T>, much: (t: T) => number) =>
  [...found].filter(([k, t]) => {
    const left = found.get(k.replace(/\.R$/, ".L"));
    return !k.endsWith(".R") || !left || Math.abs(much(left) - much(t)) > 1.5;
  });
const range = (b: Box3, k: K) => `${k} ${b.min[k].toFixed(0)}..${b.max[k].toFixed(0)}`;

/** The mould as solids, for the checks and for the picture that shows it over the creature. */
export const mouldOf = (form: FreeForm): Placed[] =>
  solidsOf({ kind: "region", parts: form.mould.map((m) => ({ ...m, name: "mould", color: "mould", bone: "root" })) } as unknown as Chunk);

/** What is wrong with the way it is written. The other checks need these to be right. */
export function faultsOf(name: string, form: FreeForm, joints: readonly Joint[], moves: readonly string[], others: readonly string[]): string[] {
  const out: string[] = [],
    names = joints.map((j) => j.name),
    say = (t: string) => out.push(`Form "${name}": ${t}`);
  if (!/^[a-z]+(-[a-z]+)*$/.test(name)) say("write its name in small letters, such as hat-box.");
  const own = movesFor(name);
  if (/^(ship|tank)\b/.test(name) || own.some((m) => moves.includes(m) || others.some((o) => movesFor(o).includes(m))))
    say("this name is taken by something else. Choose another.");
  if (!form.mould?.length)
    say('it has no mould. Draw the finished thing in 1 to 5 plain blocks: mould: [{ shape: "box", size: [w, h, d], pos: [0, h / 2, 0] }].');
  for (const [i, m] of (form.mould ?? []).entries())
    try {
      for (const s of mouldOf({ ...form, mould: [m] })) pointsOf(s);
    } catch {
      say(`solid ${i + 1} of the mould (${m.shape}) is empty or broken. Look for a size of 0, or an outline that crosses itself.`);
    }
  if (!form.joints) say("it has no joints. Say where each one goes: joints: { hips: { at: [0, 10, 0] } }.");
  const places = Object.entries(form.joints ?? {}) as [string, Place][];
  for (const j of new Set([...places.map(([j]) => j), ...Object.keys(form.peek ?? {})]))
    if (!names.includes(j)) say(`this body has no joint "${j}". It has: ${names.filter((n) => !n.endsWith(".R")).join(", ")}.`);
  for (const [j, { at, when }] of places) {
    if (at?.length !== 3) say(`${j} needs "at": [x, y, z], from the floor.`);
    if (when !== undefined && !(when >= 0 && when <= 0.6))
      say(`${j} starts at ${when}. "when" goes from 0 to 0.6: each joint needs 0.4 of the fold.`);
  }
  return out;
}

export function checkForm(
  name: string,
  form: FreeForm,
  joints: readonly Joint[],
  solids: readonly Measured[],
  mass: readonly Lump[],
  stands: Turned,
  warn: Say,
  hint: Say,
) {
  const say: Say = (t) => warn(`Form "${name}": ${t}`),
    { fold } = foldOf(form, joints, solids, stands),
    at = (f: number) => worldMatrices(fold(f) as Turned & Sample, joints as never) as Record<string, Matrix4>,
    M = at(1),
    own = solids.filter((s) => !s.frame),
    skins: Skin[] = solids.map((s) => ({ id: plainId(s), bone: s.bone, xyz: placed(s, M[s.bone]) })),
    mould: Skin[] = [{ id: "mould", bone: "", xyz: mouldOf(form).flatMap((s) => placed(s)) }],
    boxed = (list: readonly Skin[]) => list.reduce((b, s) => b.union(new Box3().setFromArray(s.xyz)), new Box3()),
    [thing, want] = [boxed(skins), boxed(mould)],
    room = thing.clone().union(want);
  room.min.floor();
  room.max.ceil();

  const bare = new Set(solids.keys().filter((n) => solids[n]!.frame)); // a rod of the frame is thin, and still ugly

  // 1. From every side: is it as far out as the mould is?
  const peeks = new Map<string, { side: string; id: string; spot: Box3; seen: number; out: number }>(),
    could = new Map<string, number>(), // how much of each bone would show if nothing were in front of it, and how much does
    does = new Map<string, number>(),
    fit: Record<string, number> = {},
    faults: { size: number; text: string }[] = [],
    tips = new Map<string, { side: string; far: number; spot: Box3 }>(); // ears, spikes, corners: small, but a person sees them first
  for (const [side, way] of Object.entries(SIDES)) {
    const alone = new Map([...new Set(skins.map((s) => s.bone))].map((bone) => [bone, look(skins, room, way, bone)])),
      b = look(mould, room, way),
      a = { wide: b.wide, out: b.out.slice().fill(-Infinity), who: b.who.slice().fill(-1) }; // all bones together
    for (const { out, who } of alone.values())
      for (let p = 0; p < out.length; p++) if (out[p]! > a.out[p]!) [a.out[p], a.who[p]] = [out[p]!, who[p]!];
    const spotOf = (group: number[]) => {
        const spot = new Box3();
        for (const p of group) {
          const point = new Vector3();
          point[way.u] = room.min[way.u] + (p % a.wide) + 0.5;
          point[way.v] = room.min[way.v] + Math.floor(p / a.wide) + 0.5;
          point[way.w] = a.out[p]! * way.from;
          spot.expandByPoint(point);
        }
        return spot;
      },
      points = [...a.out.keys()].filter((i) => a.out[i]! > -Infinity || b.out[i]! > -Infinity),
      where = (test: (far: number) => boolean) => {
        const bad = new Uint8Array(a.out.length);
        for (const i of points) if (test(a.out[i]! - b.out[i]!)) bad[i] = 1;
        return broad(bad, a.wide);
      },
      [pit, over] = [where((far) => far < -LIMITS.flat), where((far) => far > LIMITS.flat)],
      all = points.length,
      good = points.filter((i) => !pit[i] && !over[i]).length;
    for (const [bone, { who }] of alone) {
      could.set(bone, (could.get(bone) ?? 0) + who.filter((n) => n >= 0).length);
      does.set(bone, (does.get(bone) ?? 0) + a.who.filter((n) => skins[n]?.bone === bone).length);
    }
    // Of each solid: the biggest place where it shows. A bone that is nearly all inside, or the bare frame, should not show at all.
    for (const [n, skin] of skins.entries()) {
      const group = groupsOf(broad(new Uint8Array(a.who.map((w) => (w === n ? 1 : 0))), a.wide, bare.has(n) ? 3 : 4), a.wide)[0];
      if (!group || group.length <= (peeks.get(`${skin.bone} ${skin.id}`)?.seen ?? 0)) continue;
      const behind = (p: number) => Math.max(...[...alone].map(([bone, { out }]) => (bone === skin.bone ? -Infinity : out[p]!)));
      peeks.set(`${skin.bone} ${skin.id}`, {
        side,
        id: skin.id,
        spot: spotOf(group),
        seen: group.length,
        out: Math.max(...group.map((p) => a.out[p]! - behind(p)).filter(Number.isFinite), 0),
      });
    }
    // How far a point is from the outline of the mould.
    const beyond = (p: number) => {
        for (let r = 0; r < 20; r++)
          for (let k = -r; k <= r; k++)
            for (const [i, j] of [
              [k, -r],
              [k, r],
              [-r, k],
              [r, k],
            ] as const)
              // prettier-ignore
              if ((p % a.wide) + i >= 0 && (p % a.wide) + i < a.wide && b.out[p + i + j * a.wide]! > -Infinity) return r;
        return 20;
      },
      tip = new Uint8Array(a.out.map((d, p) => (d > -Infinity && beyond(p) > LIMITS.flat ? 1 : 0)));
    for (const group of groupsOf(tip, a.wide)) {
      const p = group.reduce((q, r) => (beyond(r) > beyond(q) ? r : q)),
        { id, bone } = skins[a.who[p]!]!,
        key = `"${plain(id)}" on ${bone}`;
      if (group.length > 5 && beyond(p) > (tips.get(key)?.far ?? 0)) tips.set(key, { side, far: beyond(p), spot: spotOf(group) });
    }
    fit[side] = Math.round((good / all) * 100);
    if (side === "right side" && fit[side] === fit["left side"]) continue; // it is the same on both sides, so say it once
    for (const [bad, out] of [
      [pit, false],
      [over, true],
    ] as const)
      // prettier-ignore
      for (const group of groupsOf(bad, a.wide).slice(0, 3)) {
        if (group.length < all * 0.02) break;
        const spot = spotOf(group),
          seen = new Map<string, number>();
        let [sum, open] = [0, 0];
        for (const p of group) {
          const skin = skins[a.who[p]!],
            d = Math.abs(a.out[p]! - b.out[p]!);
          if (skin) seen.set(`"${skin.id}" on ${skin.bone}`, (seen.get(`"${skin.id}" on ${skin.bone}`) ?? 0) + 1);
          if (Number.isFinite(d)) sum += d;
          else open++;
        }
        const most = [...seen].sort((p, q) => q[1] - p[1])[0]?.[0],
          place = `${range(spot, way.u)}, ${range(spot, way.v)}`,
          deep = (sum / Math.max(1, group.length - open)).toFixed(0),
          line = WAYS[way.w][way.from > 0 ? 1 : 0];
        faults.push({
          size: group.length / all,
          text: !out
            ? open > group.length / 2
              ? `seen from the ${side} there is a hole at ${place}. Move something there, or make a part beside it bigger.`
              : `seen from the ${side} there is a pit ${deep}u deep at ${place}, down to ${most}. Bring it ${deep}u ${line}, or cover it.`
            : open > group.length / 2
              ? `seen from the ${side}, ${most} sticks out of the mould at ${place}. Move it in, make it smaller, or draw it into the mould if it belongs to the thing.`
              : `seen from the ${side}, ${most} stands ${deep}u out of the mould at ${place}. Bring it ${deep}u ${WAYS[way.w][way.from > 0 ? 0 : 1]}, or make it thinner.`,
        });
      }
  }
  const worst = Object.entries(fit).filter(([, n]) => n < LIMITS.fit);
  faults.sort((p, q) => q.size - p.size);
  if (worst.length) {
    say(
      `it does not look like its mould yet: ${worst.map(([s, n]) => `${s} ${n}%`).join(", ")}. Each side needs ${LIMITS.fit}%. The biggest faults first:`,
    );
    for (const f of faults.slice(0, 6)) say(f.text);
  } else for (const f of faults.filter((f) => f.size > 0.05).slice(0, 2)) hint(`Form "${name}": ${f.text} That may be right: look at the picture.`);

  for (const [what, { side, far, spot }] of worst.length
    ? []
    : oneSide(tips, (t) => t.far)
        .sort((p, q) => q[1].far - p[1].far)
        .slice(0, 4))
    hint(
      `Form "${name}": ${what} stands ${far.toFixed(0)}u out of the mould, seen from the ${side} at ${range(spot, SIDES[side]!.u)}, ${range(spot, SIDES[side]!.v)}. It is small, but the eye goes there first. Does it belong to the thing? If not, move or turn it.`,
    );

  // 2. What is packed inside stays inside.
  const frame = new Set(solids.filter((s) => s.frame).map((s) => `${s.bone} ${plainId(s)}`)),
    out = [...peeks].filter(([key]) => {
      const bone = key.split(" ")[0]!;
      return frame.has(key) || does.get(bone)! < could.get(bone)! * LIMITS.packed;
    });
  for (const [bone] of oneSide(new Map(out.map(([key, p]) => [key.split(" ")[0]!, p])), () => 0)) {
    const mine = out
        .filter(([key]) => key.startsWith(`${bone} `))
        .map(([, p]) => p)
        .sort((p, q) => q.seen - p.seen),
      { side, spot, id, out: by } = mine[0]!,
      { u, v, w, from } = SIDES[side]!,
      what = `"${id}" at the ${side}, ${range(spot, u)}, ${range(spot, v)}`,
      deeper = by && by <= 10 ? `Move ${bone} ${Math.ceil(by)}u ${WAYS[w][from > 0 ? 0 : 1]}` : `Move ${bone} deeper`,
      share = Math.round((does.get(bone)! / could.get(bone)!) * 100);
    say(
      mine.every((p) => frame.has(`${bone} ${p.id}`))
        ? `the bare frame of ${bone} shows: ${what}. Nobody dressed it. ${deeper}, turn it so that its long side has room, or cover the place.`
        : `only ${share}% of ${bone} shows, so it looks like a mistake: ${what}. ${deeper}, or cover the place. Or give it a job in the thing: ${LIMITS.packed * 100}% or more must show.`,
    );
  }

  // 3. It stands, where the mould stands.
  const low = Math.min(...own.map((s) => Math.min(...s.pts.map((p) => p.clone().applyMatrix4(M[s.bone]!).y)))),
    lowest = own.find((s) => s.pts.some((p) => p.clone().applyMatrix4(M[s.bone]!).y < low + 0.01))!;
  if (Math.abs(low - want.min.y) > 1)
    say(
      `its lowest part, "${plainId(lowest)}" on ${lowest.bone}, is at y = ${low.toFixed(1)}, and the mould begins at ${want.min.y.toFixed(1)}. Move it ${Math.abs(low - want.min.y).toFixed(1)}u ${low < want.min.y ? "up" : "down"}.`,
    );
  const ground = new Box3(),
    middle = mass.reduce((v, l) => v.addScaledVector(l.middle.clone().applyMatrix4(M[l.bone]!), l.mass), new Vector3()).divideScalar(massOf(mass));
  for (const s of own)
    for (const p of s.pts) if (p.clone().applyMatrix4(M[s.bone]!).y < low + 1.5) ground.expandByPoint(p.clone().applyMatrix4(M[s.bone]!));
  if (want.min.y < 2)
    for (const k of ["x", "z"] as const)
      if (middle[k] < ground.min[k] || middle[k] > ground.max[k])
        say(`it would fall over: the middle of its mass is at ${k} = ${middle[k].toFixed(0)}, and it stands on ${range(ground, k)}.`);

  // 4. On the way: nothing goes far through another part, and nothing leaves the creature.
  const N = 14,
    film = Array.from({ length: N + 1 }, (_, i) => {
      const m = at(i / N),
        live = new Map<Measured, { pts: Vector3[]; box: Box3; axes: Vector3[] }>();
      return {
        m,
        get: (s: Measured) => {
          if (!live.has(s)) {
            const pts = s.pts.map((p) => p.clone().applyMatrix4(m[s.bone]!));
            live.set(s, { pts, box: boxOf(pts), axes: axesOf(m[s.bone]!) });
          }
          return live.get(s)!;
        },
      };
    }),
    through = new Map<string, { a: Measured; b: Measured; depth: number; at: number }>();
  // What ends inside has to go in somewhere.
  const packed = (s: Measured) => does.get(s.bone)! < could.get(s.bone)! * LIMITS.packed;
  const up = new Map(joints.map((j) => [j.name, j.parent])),
    pairs = own.flatMap((a, i) =>
      own.slice(i + 1).flatMap((b) => (a.bone === b.bone || up.get(a.bone) === b.bone || up.get(b.bone) === a.bone ? [] : [[a, b] as const])),
    );
  for (const [a, b] of pairs) {
    if (packed(a) || packed(b)) continue;
    const deep = film.map(({ m, get }) => {
        const [A, B] = [get(a), get(b)];
        if (!A.box.intersectsBox(B.box)) return 0;
        const { depth } = overlap(A, B);
        return depth > LIMITS.pass && meet(a, A, m[a.bone]!, b, B, m[b.bone]!) ? depth : 0;
      }),
      top = Math.max(...deep);
    if (top - Math.max(deep[0]!, deep[N]!) < 2.5) continue;
    const key = [a.bone, b.bone].map((n) => n.replace(/\.[LR]$/, "")).join("|");
    if (top > (through.get(key)?.depth ?? 0)) through.set(key, { a, b, depth: top, at: deep.indexOf(top) / N });
  }
  for (const t of [...through.values()].sort((p, q) => q.depth - p.depth).slice(0, 4))
    say(
      `on the way (${t.at.toFixed(2)} of the fold) "${plainId(t.a)}" on ${t.a.bone} goes ${t.depth.toFixed(0)}u through "${plainId(t.b)}" on ${t.b.bone}. Start one of them earlier or later (when), or send it round (via).`,
    );
  const thrown = new Map<string, { gap: number; at: number }>(),
    bones = [...new Set(own.map((s) => s.bone as string))];
  for (const bone of bones) {
    const [mine, rest] = [own.filter((s) => s.bone === bone), solids.filter((s) => s.bone !== bone)],
      gapAt = ({ get }: (typeof film)[number]) => {
        let gap = Infinity;
        for (const s of mine)
          for (const o of rest) {
            if (gapOf(get(s).box, get(o).box) >= gap) continue;
            gap = Math.min(gap, apart(get(s), get(o)));
            if (gap <= LIMITS.thrown) return 0;
          }
        return gap;
      };
    film.forEach((view, i) => {
      const gap = gapAt(view);
      if (gap > (thrown.get(bone)?.gap ?? 0)) thrown.set(bone, { gap, at: i / N });
    });
  }
  for (const [bone, { gap, at }] of oneSide(thrown, (t) => t.gap)
    .sort((p, q) => q[1].gap - p[1].gap)
    .slice(0, 4))
    say(
      at === 1
        ? `${bone} ends ${gap.toFixed(0)}u from everything else. Bring it nearer.`
        : `on the way (${at.toFixed(2)} of the fold) ${bone} flies ${gap.toFixed(0)}u from everything else, so it looks thrown. Move it at the same time as its neighbour (when), or bring the end nearer.`,
    );
  return { size: thing.getSize(new Vector3()).toArray().map(Math.round), mould: want.getSize(new Vector3()).toArray().map(Math.round), fit };
}
