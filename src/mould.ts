// Does the folded creature look like the thing it says it is? The author drew that thing as a mould, 1 to 5 plain blocks.
// Both are looked at from five sides. At each point of a side we ask how deep the eye goes before it meets something, and compare.
//
//   the mould   |‾‾‾‾‾‾‾‾|      the creature  |‾‾‾\_/‾‾|__       a pit where it is deeper, or where there is nothing
//                                                   pit    sticks out
import { Box3, Matrix4, Vector3 } from "three";
import type { Placed } from "./build.ts";
import { type Chunk, solidGeometry, solidsOf } from "./build.ts";
import { type FreeForm, LONG, type Place, foldOf, movesFor, open } from "./free-form.ts";
import { LIMITS } from "./limits.ts";
import type { Lump } from "./mass.ts";
import { massOf } from "./mass.ts";
import { type Measured, type Say, apart, axesOf, boxOf, gapOf, meet, overlap, plainId, pointsOf } from "./measure.ts";
import { type Sample, worldMatrices } from "./modes.ts";
import type { Joint, Turned } from "./rig.ts";
import { floats } from "./shapes.ts";
import type { Vec3 } from "./types.ts";

type K = "x" | "y" | "z";
/** right and up on the picture, and the axis the eye looks along. `from` 1: the eye is on its + side. */
const SIDES: Record<string, { u: K; v: K; w: K; from: 1 | -1 }> = {
  front: { u: "x", v: "y", w: "z", from: 1 },
  back: { u: "x", v: "y", w: "z", from: -1 },
  "left side": { u: "z", v: "y", w: "x", from: 1 },
  "right side": { u: "z", v: "y", w: "x", from: -1 },
  top: { u: "x", v: "z", w: "y", from: 1 },
};
/** Farther out than this is only "or more". */
const FAR = 20;
const WAYS: Record<K, [string, string]> = { x: ["to its right", "to its left"], y: ["down", "up"], z: ["back", "ahead"] };
interface Skin {
  id: string;
  bone: string;
  /** A rod of the bare frame: thin, and still ugly. Armour may have the same name. */
  frame?: boolean;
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
  if (form.mould?.length > LIMITS.mould)
    say(`its mould has ${form.mould.length} solids. Draw it with ${LIMITS.mould} or fewer: the plain thing, as a stranger knows it.`);
  const all = new Box3();
  let triangles = 0;
  for (const [i, m] of (form.mould ?? []).entries())
    try {
      if (Object.entries(m).some(([k, v]) => ["size", "r", "h", "depth"].includes(k) && [v].flat().some((n) => !((n as number) > 0)))) throw 0;
      for (const s of mouldOf({ ...form, mould: [m] })) {
        const { pts, triangles: more } = pointsOf(s);
        triangles += more;
        all.union(new Box3().setFromPoints(pts));
      }
    } catch {
      say(`solid ${i + 1} of the mould (${m.shape}) is empty or broken. Look for a size that is not more than 0, or an outline that crosses itself.`);
    }
  const big = all.getSize(new Vector3());
  if (triangles > LIMITS.mouldMesh)
    say(`its mould has ${triangles} triangles. ${LIMITS.mouldMesh} are enough for a plain thing. A mould drawn round the creature proves nothing.`);
  if (Math.max(big.x, big.y, big.z) > 4 * LIMITS.reach)
    say(`its mould is ${big.toArray().map(Math.round).join(" x ")}u. A creature is about 100u high.`);
  if (all.min.y < -0.5 && !all.isEmpty())
    say(`its mould begins ${(-all.min.y).toFixed(1)}u under the floor. Lift it by that much: "pos" is the middle of a solid.`);
  if (!form.joints) say("it has no joints. Say where each one goes: joints: { hips: { at: [0, 10, 0] } }.");
  const places = Object.entries(form.joints ?? {}) as [string, Place][];
  for (const j of new Set([...places.map(([j]) => j), ...Object.keys(form.peek ?? {})]))
    if (!names.includes(j)) say(`this body has no joint "${j}". It has: ${names.filter((n) => !n.endsWith(".R")).join(", ")}.`);
  const three = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  for (const [j, { at, turn, via, when }] of places) {
    if (!three(at)) say(`${j} needs "at": three numbers [x, y, z], from the floor.`);
    if (turn && !three(turn)) say(`"turn" of ${j} needs three numbers, in degrees.`);
    if (via && !three(via)) say(`"via" of ${j} needs three numbers [x, y, z].`);
    if (when !== undefined && !(Number.isFinite(when) && when >= 0 && when <= 1 - LONG))
      say(`${j} starts at ${when}. "when" goes from 0 to ${1 - LONG}: each joint needs ${LONG} of the fold.`);
  }
  for (const [j, r] of Object.entries(form.peek ?? {})) if (!three(r)) say(`"peek" of ${j} needs three numbers, in degrees.`);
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
    armour = solids.filter((s) => !s.frame),
    skins: Skin[] = solids.map((s) => ({ id: plainId(s), bone: s.bone, frame: s.frame, xyz: placed(s, M[s.bone]) })),
    mould: Skin[] = [{ id: "mould", bone: "", xyz: mouldOf(form).flatMap((s) => placed(s)) }],
    boxed = (list: readonly Skin[]) => list.reduce((b, s) => b.union(new Box3().setFromArray(s.xyz)), new Box3()),
    [thing, want] = [boxed(skins), boxed(mould)],
    room = thing.clone().union(want);
  room.min.floor();
  room.max.ceil();

  // 0. Does it fold at all? A mould drawn round the creature as it is would fit from every side.
  const shape = (at: (j: Joint) => Vector3) => {
      const all = joints.map(at),
        middle = all.reduce((v, p) => v.add(p), new Vector3()).divideScalar(all.length);
      return all.map((p) => p.clone().sub(middle));
    },
    [stand, end] = [at(0), M].map((m) => shape((j) => new Vector3().setFromMatrixPosition(m[j.name]!))) as [Vector3[], Vector3[]],
    far = Math.min(
      ...[stand, shape((j) => new Vector3(...j.world))].map((from) => from.reduce((sum, p, i) => sum + p.distanceTo(end[i]!), 0) / joints.length),
    );
  if (far < LIMITS.fold)
    say(`its joints move only ${far.toFixed(1)}u, so it is still the creature as it was. Fold it: they move ${LIMITS.fold}u or more.`);

  const own = (bone: string) => skins.filter((s) => s.bone === bone && !s.frame);

  // 1. From every side: is it as far out as the mould is?
  const peeks = new Map<string, { side: string; id: string; frame?: boolean; spot: Box3; seen: number; out: number; short: number }>(),
    could = new Map<string, number>(), // how much of each bone would show if nothing were in front of it, and how much does
    does = new Map<string, number>(),
    hides = new Map<string, Map<string, number>>(), // and what is in front of it
    fit: Record<string, number> = {},
    faults: { side: string; size: number; outline: boolean; text: string }[] = [],
    tips = new Map<string, { side: string; far: number; spot: Box3 }>(); // ears, spikes, corners: small, but a person sees them first
  let left = "";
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
      const mine = hides.get(bone) ?? new Map<string, number>();
      hides.set(bone, mine);
      who.forEach((n, p) => {
        const s = n >= 0 && skins[a.who[p]!];
        if (s && s.bone !== bone) mine.set(`"${s.id}" on ${s.bone}`, (mine.get(`"${s.id}" on ${s.bone}`) ?? 0) + 1);
      });
    }
    // Of each solid: the biggest place where it shows. A bone that is nearly all inside, or the bare frame, should not show at all.
    for (const [n, skin] of skins.entries()) {
      const key = `${skin.bone} ${skin.frame ? "bare " : ""}${skin.id}`;
      const group = groupsOf(broad(new Uint8Array(a.who.map((w) => (w === n ? 1 : 0))), a.wide, skin.frame ? 3 : 4), a.wide)[0];
      if (!group || group.length <= (peeks.get(key)?.seen ?? 0)) continue;
      const behind = (p: number) => Math.max(...[...alone].map(([bone, { out }]) => (bone === skin.bone ? -Infinity : out[p]!)));
      const armour = skin.frame && look(own(skin.bone), room, way).out,
        dressed = armour ? group.filter((p) => armour[p]! > behind(p)) : []; // its own armour is there, and too small
      peeks.set(key, {
        side,
        frame: skin.frame,
        short: armour && dressed.length > group.length / 2 ? Math.max(...dressed.map((p) => a.out[p]! - armour[p]!)) : 0,
        id: skin.id,
        spot: spotOf(group),
        seen: group.length,
        out: Math.max(...group.map((p) => a.out[p]! - behind(p)).filter(Number.isFinite), 0),
      });
    }
    // How far a point is from the outline of the mould.
    const beyond = (p: number) => {
        for (let r = 0; r < FAR; r++)
          for (let k = -r; k <= r; k++)
            for (const [i, j] of [
              [k, -r],
              [k, r],
              [-r, k],
              [r, k],
            ] as const)
              // prettier-ignore
              if ((p % a.wide) + i >= 0 && (p % a.wide) + i < a.wide && b.out[p + i + j * a.wide]! > -Infinity) return r;
        return FAR;
      },
      // The mould may have an edge near by, and a part goes past it. Then the way home is short, and it is not the way of the eye.
      beside = (group: number[]) => {
        const go = [1, -1, a.wide, -a.wide].map((step) =>
            Math.max(
              ...group.map((p) => {
                for (let r = 1; r < FAR; r++) {
                  const q = p + r * step;
                  if (Math.abs(step) === 1 && Math.floor(q / a.wide) !== Math.floor(p / a.wide)) break; // past the end of the row
                  if (b.out[q]! > a.out[p]! - LIMITS.flat) return r;
                }
                return FAR;
              }),
            ),
          ),
          far = Math.min(...go),
          k = go.indexOf(far);
        return { far, to: WAYS[k < 2 ? way.u : way.v][k % 2 ? 0 : 1] };
      },
      tip = new Uint8Array(a.out.map((d, p) => (d > -Infinity && beyond(p) > LIMITS.flat ? 1 : 0)));
    for (const group of groupsOf(tip, a.wide)) {
      const p = group.reduce((q, r) => (beyond(r) > beyond(q) ? r : q)),
        { id, bone } = skins[a.who[p]!]!,
        key = `"${plain(id)}" on ${bone}`;
      if (group.length > 5 && beyond(p) > (tips.get(key)?.far ?? 0)) tips.set(key, { side, far: beyond(p), spot: spotOf(group) });
    }
    fit[side] = Math.round((good / all) * 100);
    const same = `${fit[side]} ${pit.filter(Boolean).length} ${over.filter(Boolean).length}`;
    if (side === "left side") left = same;
    if (side === "right side" && same === left) continue; // it is the same on both sides, so say it once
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
        const off = out ? beside(group) : undefined;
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
          side,
          size: group.length / all,
          outline: open > group.length / 2 && group.length > 100, // a flat thing has few points from the side: there a little is no fault
          text: !out
            ? open > group.length / 2
              ? `seen from the ${side} there is a hole at ${place}. Move something there, or make a part beside it bigger.`
              : `seen from the ${side} there is a pit ${deep}u deep at ${place}, down to ${most}. ${+deep > 10 ? "What covered it is gone: move a part there" : `Bring it ${deep}u ${line}, or cover it`}.`
            : open > group.length / 2
              ? `seen from the ${side}, ${most} sticks out of the mould at ${place}. Move it in, or make it smaller. Only if a stranger would draw it too, draw it into the mould.`
              : off && off.far < +deep / 2
                ? `seen from the ${side}, ${most} stands ${off.far}u past the edge of the mould at ${place}. Bring it ${off.far}u ${off.to}, or make it smaller.`
                : `seen from the ${side}, ${most} stands ${deep}u out of the mould at ${place}. Bring it ${deep}u ${WAYS[way.w][way.from > 0 ? 0 : 1]}, or make it thinner.`,
        });
      }
  }
  const worst = Object.entries(fit).filter(([, n]) => !(n >= LIMITS.fit)),
    failing = new Set(worst.map(([s]) => s));
  faults.sort((p, q) => +failing.has(q.side) - +failing.has(p.side) || q.size - p.size);
  if (worst.length) {
    say(
      `it does not look like its mould yet: ${worst.map(([s, n]) => `${s} ${n}%`).join(", ")}. Each side needs ${LIMITS.fit}%. The biggest faults first:`,
    );
    for (const f of faults.slice(0, 6)) say(f.text);
  } else {
    const plainly = faults.filter((f) => f.outline && f.size > LIMITS.outline);
    for (const f of plainly.slice(0, 4)) say(f.text);
    for (const f of faults.filter((f) => !plainly.includes(f) && f.size > 0.05).slice(0, 2))
      hint(`Form "${name}": ${f.text} That may be right: look at the picture.`);
    for (const [what, { side, far, spot }] of oneSide(tips, (t) => t.far)
      .sort((p, q) => q[1].far - p[1].far)
      .slice(0, 4)) {
      const text = `${what} stands ${far.toFixed(0)}u${far >= FAR ? " or more" : ""} out of the outline, seen from the ${side} at ${range(spot, SIDES[side]!.u)}, ${range(spot, SIDES[side]!.v)}.`;
      if (far > LIMITS.tip) say(`${text} Turn it in, or make it shorter.`);
      else hint(`Form "${name}": ${text} It is small, but the eye goes there first. Does it belong to the thing? If not, move or turn it.`);
    }
  }

  // 2. What is packed inside stays inside.
  const out = [...peeks].filter(([key, { frame }]) => {
    const bone = key.split(" ")[0]!;
    return frame || does.get(bone)! < could.get(bone)! * LIMITS.packed;
  });
  for (const [bone] of oneSide(new Map(out.map(([key, p]) => [key.split(" ")[0]!, p])), () => 0)) {
    const mine = out
        .filter(([key]) => key.startsWith(`${bone} `))
        .map(([, p]) => p)
        .sort((p, q) => q.seen - p.seen),
      { side, spot, id, out: by, short } = mine[0]!,
      cover = [...hides.get(bone)!].sort((p, q) => q[1] - p[1])[0]?.[0],
      { u, v, w, from } = SIDES[side]!,
      what = `"${id}" at the ${side}, ${range(spot, u)}, ${range(spot, v)}`,
      deeper = by && by <= 10 ? `Move ${bone} ${Math.ceil(by)}u ${WAYS[w][from > 0 ? 0 : 1]}` : `Move ${bone} deeper`,
      share = Math.round((does.get(bone)! / could.get(bone)!) * 100);
    say(
      mine.every((p) => p.frame)
        ? `the bare frame of ${bone} shows: ${what}. ${
            short
              ? `Its own armour is ${short.toFixed(1)}u too small there: make that part bigger.`
              : `Nobody dressed it. Cover the place with a part on ${bone}, or ${deeper.replace("Move", "move")}, or turn it so that its long side has room.`
          }`
        : `only ${share}% of ${bone} shows, so it looks like a mistake: ${what}. To hide it: ${deeper.replace("Move", "move")}, or cover the place. If it belongs to the thing, show ${LIMITS.packed * 100}% or more of it: ${cover} hides the most of it.`,
    );
  }

  // 3. It stands, where the mould stands.
  standing(armour, mass, M, want, say);
  const wide = worldMatrices(open(form, fold(1), 1) as Turned & Sample, joints as never) as Record<string, Matrix4>,
    deep = armour.map((s) => ({ s, y: Math.min(...s.pts.map((p) => p.clone().applyMatrix4(wide[s.bone]!).y)) })).sort((p, q) => p.y - q.y)[0]!;
  if (form.peek && deep.y < want.min.y - 1 && deep.y < lowest(armour, M).y - 0.5)
    say(
      `it opens (peek), and "${plainId(deep.s)}" on ${deep.s.bone} goes ${(want.min.y - deep.y).toFixed(1)}u into the floor. Turn it less, or the other way.`,
    );
  // 4. On the way: nothing goes far through another part, and nothing leaves the creature.
  onTheWay(form, joints, solids, stands, at, (s) => does.get(s.bone)! < could.get(s.bone)! * LIMITS.packed, say);
  return { size: thing.getSize(new Vector3()).toArray().map(Math.round), mould: want.getSize(new Vector3()).toArray().map(Math.round), fit };
}

/** The part that is the lowest, and how low. */
function lowest(own: readonly Measured[], M: Record<string, Matrix4>) {
  let [y, part] = [Infinity, own[0]!];
  for (const s of own)
    for (const p of s.pts) {
      const h = p.clone().applyMatrix4(M[s.bone]!).y;
      if (h < y) [y, part] = [h, s];
    }
  return { y, part };
}
function standing(own: readonly Measured[], mass: readonly Lump[], M: Record<string, Matrix4>, want: Box3, say: Say) {
  const { y: low, part } = lowest(own, M);
  if (Math.abs(low - want.min.y) > 1)
    say(
      `its lowest part, "${plainId(part)}" on ${part.bone}, is at y = ${low.toFixed(1)}, and the mould begins at ${want.min.y.toFixed(1)}. Move it ${Math.abs(low - want.min.y).toFixed(1)}u ${low < want.min.y ? "up" : "down"}.`,
    );
  const ground = new Box3(),
    middle = mass.reduce((v, l) => v.addScaledVector(l.middle.clone().applyMatrix4(M[l.bone]!), l.mass), new Vector3()).divideScalar(massOf(mass));
  for (const s of own)
    for (const p of s.pts) if (p.clone().applyMatrix4(M[s.bone]!).y < low + 1.5) ground.expandByPoint(p.clone().applyMatrix4(M[s.bone]!));
  if (want.min.y < 2)
    for (const k of ["x", "z"] as const)
      if (middle[k] < ground.min[k] || middle[k] > ground.max[k])
        say(`it would fall over: the middle of its mass is at ${k} = ${middle[k].toFixed(0)}, and it stands on ${range(ground, k)}.`);
}

type Film = readonly Record<string, Matrix4>[];
interface Through {
  a: Measured;
  b: Measured;
  depth: number;
  at: number;
}
// 14 were too few: an author with a script moved a clash of 15u to between two of them.
const STEPS = 28,
  film = (at: (f: number) => Record<string, Matrix4>): Film => Array.from({ length: STEPS + 1 }, (_, i) => at(i / STEPS));
/** Each part in each picture of the film, worked out once. */
const placing = (shots: Film) => {
  const live = shots.map(() => new Map<Measured, { pts: Vector3[]; box: Box3; axes: Vector3[] }>());
  return (i: number, s: Measured) => {
    if (!live[i]!.has(s)) {
      const m = shots[i]![s.bone]!,
        pts = s.pts.map((p) => p.clone().applyMatrix4(m));
      live[i]!.set(s, { pts, box: boxOf(pts), axes: axesOf(m) });
    }
    return live[i]!.get(s)!;
  };
};
const plainBone = (n: string) => n.replace(/\.[LR]$/, ""),
  bonesOf = (a: Measured, b: Measured) => `${plainBone(a.bone)}|${plainBone(b.bone)}`;
/** How far one goes through the other. What is in there at the start or at the end is no news. */
function through([a, b]: readonly [Measured, Measured], shots: Film, get: ReturnType<typeof placing>): Through | undefined {
  const deep = shots.map((m, i) => {
      const [A, B] = [get(i, a), get(i, b)];
      if (!A.box.intersectsBox(B.box)) return 0;
      const { depth } = overlap(A, B);
      return depth > LIMITS.pass && meet(a, A, m[a.bone]!, b, B, m[b.bone]!) ? depth : 0;
    }),
    depth = Math.max(...deep);
  return depth - Math.max(deep[0]!, deep[STEPS]!) < 2.5 ? undefined : { a, b, depth, at: deep.indexOf(depth) / STEPS };
}
/** Small changes of `when` and `via` for the two bones of a clash, the smallest first. */
function changes(form: FreeForm, { a, b }: Through): Record<string, Place>[] {
  const said = form.joints as Record<string, Place>,
    named = [...new Set([a.bone, b.bone].map((n) => (said[n] ? n : n.replace(/\.R$/, ".L"))))].filter((n) => said[n]),
    ways = [7, 14, 21].flatMap((far) => [0, 1, 2].flatMap((k) => [far, -far].map((d) => [0, 1, 2].map((i) => (i === k ? d : 0)) as unknown as Vec3))),
    whens = Array.from({ length: Math.round((1 - LONG) / 0.1) + 1 }, (_, i) => i / 10);
  return [
    ...named.flatMap((n) => whens.filter((w) => w !== said[n]!.when).map((when) => ({ [n]: { ...said[n]!, when } }))),
    ...ways.flatMap((via) => named.map((n) => ({ [n]: { ...said[n]!, via } }))),
    ...(named.length === 2
      ? ways.map((via) => ({
          [named[0]!]: { ...said[named[0]!]!, via },
          [named[1]!]: { ...said[named[1]!]!, via: via.map((n) => -n || 0) as unknown as Vec3 },
        }))
      : []),
  ];
}

function onTheWay(
  form: FreeForm,
  joints: readonly Joint[],
  solids: readonly Measured[],
  stands: Turned,
  at: (f: number) => Record<string, Matrix4>,
  /** Hidden in the finished thing. */
  packed: (s: Measured) => boolean,
  say: Say,
) {
  const own = solids.filter((s) => !s.frame),
    shots = film(at),
    get = placing(shots),
    up = new Map(joints.map((j) => [j.name, j.parent])),
    // What ends inside has to go in somewhere.
    pairs = own.flatMap((a, i) =>
      own
        .slice(i + 1)
        .flatMap((b) =>
          a.bone === b.bone || up.get(a.bone) === b.bone || up.get(b.bone) === a.bone || packed(a) || packed(b) ? [] : [[a, b] as const],
        ),
    ),
    clashes = new Map<string, Through>(), // the worst one of each two bones
    /** Tries the small changes. One counts if this clash is gone, and no other one is new or deeper. */
    cure = (key: string, t: Through) => {
      const rides = (bone: string): boolean =>
          [t.a.bone, t.b.bone].some((n) => plainBone(n) === plainBone(bone)) || (!!up.get(bone) && rides(up.get(bone)!)),
        // The worst first: most changes fail there, and then the rest need no look.
        rank = ([a, b]: readonly [Measured, Measured]) => (a === t.a && b === t.b ? 2 : bonesOf(a, b) === key ? 1 : 0),
        moved = pairs.filter(([a, b]) => rides(a.bone) || rides(b.bone)).sort((p, q) => rank(q) - rank(p));
      for (const edit of changes(form, t)) {
        const { pose } = foldOf({ ...form, joints: { ...form.joints, ...edit } }, joints, [], stands),
          tried = film((f) => worldMatrices(pose(f) as Turned & Sample, joints as never) as Record<string, Matrix4>);
        const near = placing(tried),
          bad = moved.some((pair) => {
            const [n, k] = [through(pair, tried, near), bonesOf(...pair)];
            return n && (k === key || n.depth > (clashes.get(k)?.depth ?? 0) + 0.5);
          });
        if (bad) continue;
        return Object.entries(edit)
          .map(([n, p]) => {
            const old = (form.joints as Record<string, Place>)[n]!;
            return p.when === old.when ? `${n} via: [${p.via!.join(", ")}]` : `${n} when: ${p.when}`;
          })
          .join(" and ");
      }
      return undefined;
    };
  for (const pair of pairs) {
    const [t, key] = [through(pair, shots, get), bonesOf(...pair)];
    if (t && t.depth > (clashes.get(key)?.depth ?? 0)) clashes.set(key, t);
  }
  for (const [key, t] of [...clashes].sort(([, p], [, q]) => q.depth - p.depth).slice(0, 4)) {
    const does = cure(key, t);
    say(
      `on the way (${t.at.toFixed(2)} of the fold) "${plainId(t.a)}" on ${t.a.bone} goes ${t.depth.toFixed(0)}u through "${plainId(t.b)}" on ${t.b.bone}. ${does ? `Give ${does}: tried, and it clears this.` : "No small change of when or via clears it: tried. Change where one of them ends, or make it smaller."}`,
    );
  }
  const thrown = new Map<string, { gap: number; at: number }>(),
    bones = [...new Set(own.map((s) => s.bone as string))];
  for (const bone of bones) {
    const [mine, rest] = [own.filter((s) => s.bone === bone), solids.filter((s) => s.bone !== bone)],
      gapAt = (i: number) => {
        let gap = Infinity;
        for (const s of mine)
          for (const o of rest) {
            if (gapOf(get(i, s).box, get(i, o).box) >= gap) continue;
            gap = Math.min(gap, apart(get(i, s), get(i, o)));
            if (gap <= LIMITS.thrown) return 0;
          }
        return gap;
      };
    shots.forEach((_, i) => {
      const gap = gapAt(i);
      if (gap > (thrown.get(bone)?.gap ?? 0)) thrown.set(bone, { gap, at: i / STEPS });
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
}
