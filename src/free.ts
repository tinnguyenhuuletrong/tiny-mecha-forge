// Free shapes: any mesh an author can make, in code or in a modelling program, baked into plain numbers.
// The baking repairs what has only one right answer (faces the wrong way round, a sheet with no thickness).
// What is left to judge - too big, still open, clashing - is the job of checks.ts and clash.ts, the same as for every other part.
import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { ADDITION, Brush, Evaluator, INTERSECTION, SUBTRACTION } from "three-bvh-csg";
import { LEAK, leaks } from "./leaks.ts";
import type { FreeColor, MeshPiece, Vec3 } from "./types.ts";

await MeshoptSimplifier.ready;
type Geo = THREE.BufferGeometry;
type V = THREE.Vector3;
const v3 = (p: Vec3) => new THREE.Vector3(...p);

export type Colored<C extends string> = { geometry: Geo; color?: C | FreeColor };
export type Source<C extends string> = Geo | THREE.Object3D | readonly (Geo | Colored<C>)[];

/**
 * Bakes a mesh for a part of shape "free". Takes a three.js geometry, a Mesh or Group with materials, or a list of
 * { geometry, color }. `thick`: how thick an open sheet becomes (1.2u if left out); closed meshes are left alone.
 */
export function free<const C extends string = never>(source: Source<C>, { thick = 1.2 }: { thick?: number } = {}): MeshPiece<C>[] {
  const list: Colored<C>[] =
    source instanceof THREE.BufferGeometry
      ? [{ geometry: source }]
      : source instanceof THREE.Object3D
        ? fromObject(source)
        : (source as readonly (Geo | Colored<C>)[]).map((s) => (s instanceof THREE.BufferGeometry ? { geometry: s } : s));
  const by = new Map<string, { color?: C | FreeColor; at: number[]; tri: number[] }>();
  for (const { geometry, color } of list) {
    if (!(geometry instanceof THREE.BufferGeometry))
      throw new Error("free() wants a three.js geometry, a Mesh or Group, or a list of { geometry, color }.");
    const m = solidify(lidded(weld(geometry)), thick),
      out = by.get(color ?? "") ?? { ...(color && { color }), at: [], tri: [] },
      base = out.at.length / 3;
    out.at.push(...m.at.flatMap((p) => p.map((n) => Math.round(n * 1000) / 1000)));
    out.tri.push(...m.tri.flat().map((i) => i + base));
    by.set(color ?? "", out);
  }
  return [...by.values()];
}

function fromObject(o: THREE.Object3D): { geometry: Geo; color?: FreeColor }[] {
  const out: { geometry: Geo; color?: FreeColor }[] = [];
  o.updateMatrixWorld(true);
  o.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return;
    const g = (m.geometry as Geo).clone().applyMatrix4(m.matrixWorld),
      mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[],
      groups = mats.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: Infinity, materialIndex: 0 }],
      flat = g.index ? g.toNonIndexed() : g,
      at = flat.getAttribute("position");
    for (const { start, count, materialIndex = 0 } of groups) {
      const part = new THREE.BufferGeometry(),
        end = Math.min(at.count, start + count);
      part.setAttribute("position", new THREE.Float32BufferAttribute(Array.from(at.array).slice(start * 3, end * 3), 3));
      out.push({ geometry: part, color: paintOf(mats[materialIndex]) });
    }
  });
  if (!out.length) throw new Error("There is no mesh in it.");
  return out;
}
/** The nearest of our finishes to a three.js material. */
function paintOf(m?: THREE.MeshStandardMaterial): FreeColor | undefined {
  if (!m?.color) return undefined;
  const glows = m.emissive && m.emissive.getHex() !== 0 && (m.emissiveIntensity ?? 1) > 0,
    hex = `#${(glows ? m.emissive : m.color).getHexString()}` as const;
  if (glows) return `${hex}/glow`;
  if ((m.metalness ?? 0) > 0.5) return `${hex}/metal`;
  if ((m.roughness ?? 0.5) < 0.25) return `${hex}/gloss`;
  return (m.roughness ?? 0.5) > 0.7 ? `${hex}/matte` : hex;
}

// --- repair ---------------------------------------------------------------------------------------
interface Welded {
  at: number[][];
  tri: [number, number, number][];
}
/** 0.05u, or less on a small thing. */
function seamOf(p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): number {
  const box = new THREE.Box3();
  for (let i = 0; i < p.count; i++) box.expandByPoint(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
  return Math.min(0.05, box.getSize(new THREE.Vector3()).length() / 400);
}
function weld(g: Geo): Welded {
  const p = g.getAttribute("position");
  if (!p?.count) throw new Error("free(): the geometry is empty.");
  const ids = new Map<string, number[]>(),
    at: number[][] = [],
    tri: Welded["tri"] = [],
    // Points closer than this are one point: the last ring of a tube seldom lands exactly on the first.
    near = seamOf(p),
    cell = near * 2,
    id = (i: number) => {
      const q = [p.getX(i), p.getY(i), p.getZ(i)];
      if (!q.every(Number.isFinite))
        throw new Error(`free(): point ${i} is not a number (${q.join(", ")}). Look for a division by 0 or a missing value.`);
      const [x, y, z] = q.map((n) => Math.floor(n / cell)) as [number, number, number];
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++)
          for (let c = -1; c < 2; c++)
            for (const k of ids.get(`${x + a},${y + b},${z + c}`) ?? [])
              if (Math.hypot(at[k]![0]! - q[0]!, at[k]![1]! - q[1]!, at[k]![2]! - q[2]!) <= near) return k;
      const key = `${x},${y},${z}`;
      ids.set(key, [...(ids.get(key) ?? []), at.length]);
      return at.push(q) - 1;
    },
    n = g.index?.count ?? p.count;
  for (let i = 0; i + 2 < n; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => id(g.index ? g.index.getX(i + k) : i + k)) as [number, number, number];
    if (a !== b && b !== c && a !== c) tri.push([a, b, c]);
  }
  return turnOut({ at, tri });
}
const edgesOf = (tri: Welded["tri"]) => {
  const e = new Map<string, number[]>();
  tri.forEach((t, f) => {
    for (let k = 0; k < 3; k++) {
      const a = t[k]!,
        b = t[(k + 1) % 3]!,
        key = a < b ? `${a},${b}` : `${b},${a}`;
      if (!e.has(key)) e.set(key, []);
      e.get(key)!.push(a < b ? f + 1 : -f - 1); // the sign is the way round
    }
  });
  return e;
};
/** Turns the faces of every closed lump outward, and makes neighbours agree. */
function turnOut(m: Welded): Welded {
  const edges = edgesOf(m.tri),
    next = m.tri.map((): [number, boolean][] => []);
  const single = new Set<number>();
  for (const fs of edges.values())
    if (fs.length === 2) {
      const [p, q] = fs as [number, number],
        a = Math.abs(p) - 1,
        b = Math.abs(q) - 1,
        fight = p > 0 === q > 0;
      next[a]!.push([b, fight]);
      next[b]!.push([a, fight]);
    } else if (fs.length % 2) for (const f of fs) single.add(Math.abs(f) - 1); // four faces on one edge are two bodies that touch, not a hole
  const flip = new Array<boolean | undefined>(m.tri.length);
  for (let s = 0; s < m.tri.length; s++) {
    if (flip[s] !== undefined) continue;
    const lump = [s];
    flip[s] = false;
    let fought = false;
    for (let i = 0; i < lump.length; i++)
      for (const [o, fight] of next[lump[i]!]!)
        if (flip[o] === undefined) {
          flip[o] = flip[lump[i]!]! !== fight;
          fought ||= fight;
          lump.push(o);
        }
    const closed = !lump.some((f) => single.has(f));
    if (!closed && !fought) continue; // an open sheet that agrees with itself: the author chose its front
    let volume = 0;
    for (const f of lump) {
      const [a, b, c] = m.tri[f]!.map((i) => v3(m.at[i] as unknown as Vec3)) as [V, V, V];
      volume += (flip[f] ? -1 : 1) * a.dot(b.cross(c));
    }
    if (volume < 0) for (const f of lump) flip[f] = !flip[f];
  }
  return { at: m.at, tri: m.tri.map((t, i) => (flip[i] ? [t[0], t[2], t[1]] : t)) };
}
/** Puts a lid on small flat openings: the ends of a pipe that a program left open. A bowl or a cape has a big rim and stays as it is. */
function lidded(m: Welded): Welded {
  const next = new Map<number, number>(),
    walked = new Set(m.tri.flatMap(([a, b, c]) => [`${a},${b}`, `${b},${c}`, `${c},${a}`]));
  for (const e of walked) {
    const [a, b] = e.split(",").map(Number) as [number, number];
    if (!walked.has(`${b},${a}`)) {
      if (next.has(b)) return m; // rims that touch: not a plain opening
      next.set(b, a);
    }
  }
  const lids: Welded["tri"] = [];
  while (next.size) {
    const rim: number[] = [];
    for (let v: number | undefined = next.keys().next().value; v !== undefined && next.has(v);) {
      rim.push(v);
      const to: number = next.get(v)!;
      next.delete(v);
      v = to;
    }
    const p = rim.map((i) => v3(m.at[i] as unknown as Vec3)),
      middle = p.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(p.length),
      n = p
        .reduce(
          (s, q, i) =>
            s.add(
              q
                .clone()
                .sub(middle)
                .cross(p[(i + 1) % p.length]!.clone().sub(middle)),
            ),
          new THREE.Vector3(),
        )
        .normalize(),
      wide = Math.max(...p.map((q) => q.distanceTo(middle)));
    if (rim.length < 3 || wide > 6 || p.some((q) => Math.abs(q.clone().sub(middle).dot(n)) > wide * 0.05)) return m;
    for (let i = 1; i < rim.length - 1; i++) lids.push([rim[0]!, rim[i]!, rim[i + 1]!]);
  }
  return { at: m.at, tri: [...m.tri, ...lids] };
}
/** Gives an open sheet a back and a rim, so that it is a real plate from every side. */
function solidify(m: Welded, thick: number): Welded {
  if (leaks(m.at.flat(), m.tri.flat()).share <= LEAK) return m;
  const normal = m.at.map(() => new THREE.Vector3());
  for (const t of m.tri) {
    const [a, b, c] = t.map((i) => v3(m.at[i] as unknown as Vec3)) as [V, V, V],
      n = b.sub(a).cross(c.sub(a));
    for (const i of t) normal[i]!.add(n);
  }
  const N = m.at.length,
    at = [
      ...m.at,
      ...m.at.map((p, i) =>
        v3(p as unknown as Vec3)
          .addScaledVector(normal[i]!.normalize(), -thick)
          .toArray(),
      ),
    ],
    tri: Welded["tri"] = [...m.tri, ...m.tri.map(([a, b, c]): [number, number, number] => [a + N, c + N, b + N])];
  for (const [key, fs] of edgesOf(m.tri))
    if (fs.length === 1) {
      const [lo, hi] = key.split(",").map(Number) as [number, number],
        [a, b] = fs[0]! > 0 ? [lo, hi] : [hi, lo];
      tri.push([b, a, a + N], [b, a + N, b + N]);
    }
  return { at, tri };
}

// --- makers three.js does not have ------------------------------------------------------------------
/** A solid from points and faces: the plain way. A face lists 3 or more points by number, either way round. */
export function faces(points: readonly Vec3[], list: readonly (readonly number[])[]): Geo {
  const tri = list.flatMap((f) => f.slice(2).flatMap((c, i) => [f[0]!, f[i + 1]!, c]));
  for (const i of tri) if (!points[i]) throw new Error(`faces(): there is no point ${i}; there are ${points.length}, counted from 0.`);
  return make(points, tri);
}
/** The tightest solid with no hollows round a cloud of points: gems, helmets, rocks. */
export const hull = (points: readonly Vec3[]): Geo => new ConvexGeometry(points.map(v3));
/** Pulls a skin over sections of your own drawing, first to last, and closes both ends. Every section needs the same number of points. */
export function skin(sections: readonly (readonly Vec3[])[]): Geo {
  const n = sections[0]?.length ?? 0;
  if (sections.length < 2 || n < 3) throw new Error("skin() needs 2 or more sections of 3 or more points.");
  const odd = sections.findIndex((s) => s.length !== n);
  if (odd > 0) throw new Error(`skin(): section 0 has ${n} points but section ${odd} has ${sections[odd]!.length}. Give all the same number.`);
  const tri: number[] = [];
  for (let s = 0; s + 1 < sections.length; s++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [s * n + i, s * n + ((i + 1) % n)];
      tri.push(a, b, b + n, a, b + n, a + n);
    }
  const points = sections.flat();
  for (const s of [0, sections.length - 1]) {
    // The lid follows the outline, seen square on: a fan from the middle would stick out of a bent plate.
    const rim = sections[s]!.map(v3),
      n = new THREE.Vector3(),
      cross = new THREE.Vector3();
    rim.forEach((p, i) => n.add(cross.crossVectors(p, rim[(i + 1) % rim.length]!)));
    if (n.lengthSq() < 1e-9) continue; // drawn to a point or a line: nothing to close
    const flat = new THREE.Quaternion().setFromUnitVectors(n.normalize(), new THREE.Vector3(0, 0, 1)),
      seen = rim.map((p) => new THREE.Vector2(...(p.applyQuaternion(flat).toArray() as unknown as [number, number])));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(seen, []) as [number, number, number][])
      tri.push(s * rim.length + a, s * rim.length + c, s * rim.length + b);
  }
  return make(points, tri);
}
/** A curved sheet from a formula: fn(u, v) gives [x, y, z], u and v run 0 to 1. free() gives it its thickness. */
export function sheet(fn: (u: number, v: number) => Vec3, nu = 12, nv = 8): Geo {
  const points: Vec3[] = [],
    tri: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) points.push(fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      tri.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1);
    }
  return make(points, tri);
}
/** Moves every point of a geometry: bend, twist, swell, dent. Give the geometry enough segments to bend. */
export function warp(g: Geo, fn: (p: [number, number, number]) => Vec3): Geo {
  const out = g.clone(),
    p = out.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn([p.getX(i), p.getY(i), p.getZ(i)]));
  return out;
}
/** A geometry moved, turned (degrees) and scaled, as a copy. */
export const put = (g: Geo, pos: Vec3 = [0, 0, 0], rot: Vec3 = [0, 0, 0], scale: number | Vec3 = 1): Geo =>
  g
    .clone()
    .applyMatrix4(
      new THREE.Matrix4().compose(
        v3(pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot.map((d) => (d * Math.PI) / 180) as [number, number, number]))),
        typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : v3(scale),
      ),
    );
const make = (points: readonly Vec3[], tri: number[]): Geo => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex(tri);
  return g;
};

const evaluator = new Evaluator();
evaluator.attributes = ["position", "normal"];
evaluator.useGroups = false;
// `useCDTClipping` gives fewer slivers but left a hole in 9 of 100 cuts of random hulls; tidy() takes the slivers out.
const brush = (g: Geo) => {
  const m = weld(g),
    q = make(m.at as unknown as Vec3[], m.tri.flat());
  if (leaks(m.at.flat(), m.tri.flat()).share > LEAK)
    throw new Error("cut(), join() and overlap() need closed solids. A sheet has no inside; use skin() or hull(), or close its ends.");
  const flat = q.toNonIndexed();
  flat.computeVertexNormals();
  const b = new Brush(flat);
  b.updateMatrixWorld(true);
  return b;
};
const csg =
  (kind: typeof ADDITION) =>
  (...list: Geo[]) =>
    list.reduce((a, b) => {
      const g = evaluator.evaluate(brush(a), brush(b), kind).geometry,
        n = Math.min(g.drawRange.count, g.index!.count),
        out = new THREE.BufferGeometry();
      if (!n) throw new Error("Nothing is left after cut() or overlap(): do the solids meet as you expect?");
      out.setAttribute("position", new THREE.Float32BufferAttribute(Array.from(g.getAttribute("position").array), 3));
      out.setIndex(Array.from(g.index!.array).slice(0, n));
      return tidy(out);
    });
/** Cutting shreds flat faces into slivers. This joins them again where nothing can be seen to change. */
function tidy(g: Geo): Geo {
  const m = weld(g),
    [index] = MeshoptSimplifier.simplify(new Uint32Array(m.tri.flat()), new Float32Array(m.at.flat()), 3, 0, 0.01, ["ErrorAbsolute"]);
  return leaks(m.at.flat(), [...index]).share > LEAK ? g : make(m.at as unknown as Vec3[], [...index]);
}
/** The first solid with the others taken out of it: eye slits, vents, hollow hoods. */
export const cut = csg(SUBTRACTION);
/** Solids as one, with nothing left inside. Only needed before a cut(): parts may simply overlap. */
export const join = csg(ADDITION);
/** Only what two solids share. */
export const overlap = csg(INTERSECTION);
/**
 * A panel, stripe or rim that follows `body` exactly: the skin of `body` lifted by `lift`, kept only inside `stamp`.
 * It cannot dip under the surface or leave air behind it. Give both parts the same `pos` and `rot`.
 */
export function inlay(body: Geo, stamp: Geo, lift = 0.6): Geo {
  const m = turnOut(weld(body)),
    looks = m.at.map((): V[] => []);
  for (const t of m.tri) {
    const [a, b, c] = t.map((i) => v3(m.at[i] as unknown as Vec3)) as [V, V, V],
      n = b.sub(a).cross(c.sub(a)).normalize();
    for (const i of t) if (!looks[i]!.some((o) => o.dot(n) > 0.999)) looks[i]!.push(n);
  }
  const at = m.at.map((p, i): Vec3 => {
    const move = new THREE.Vector3();
    // Go plane by plane until every face at this corner has gone up by `lift`: a sharp corner moves further than a flat one.
    // Where many faces meet that cannot be exact, so the last rounds only push out.
    for (let k = 0; k < 200; k++)
      for (const o of looks[i]!) {
        const short = lift - o.dot(move);
        if (k < 150 || short > 0) move.addScaledVector(o, short);
      }
    return v3(p as unknown as Vec3)
      .add(move.clampLength(0, lift * 4))
      .toArray();
  });
  return overlap(make(at, m.tri.flat()), stamp);
}
/** Several geometries in one colour, side by side, without joining them. */
export const group = (...list: Geo[]): Geo =>
  mergeGeometries(
    list.map((g) => {
      const q = g.index ? g.toNonIndexed() : g.clone();
      for (const k of Object.keys(q.attributes)) if (k !== "position") q.deleteAttribute(k);
      return q;
    }),
  );
