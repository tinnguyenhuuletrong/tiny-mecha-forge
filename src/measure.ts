// What the checks measure with: the points of a solid, where it is in a pose, and how deep two of them are in each other.
// No check lives here, and nothing here speaks. validate.ts and form-checks.ts both stand on it.
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { ConvexHull } from "three/examples/jsm/math/ConvexHull.js";
import { type Placed, solidGeometry } from "./build.ts";
import { type Skin, inside } from "./seam.ts";
import { floats, radiusAt } from "./shapes.ts";
import { BONE } from "./skeleton.ts";
import type { Solid, Vec3 } from "./types.ts";

export type Say = (text: string) => void;
export type Box = THREE.Box3;
export type V = THREE.Vector3;
export interface Measured extends Placed {
  pts: V[];
  rest: Box;
}
export interface Posed {
  pts: V[];
  box: Box;
  axes: V[];
}

export const boxOf = (pts: V[]) => new THREE.Box3().setFromPoints(pts);
export const measured = (s: Placed): Measured => {
  const { pts } = pointsOf(s);
  return { ...s, pts, rest: boxOf(pts).translate(new THREE.Vector3(...BONE[s.bone].world)) };
};
export function pointsOf(solid: Placed) {
  const pts: V[] = [],
    area: Record<string, number> = {};
  let triangles = 0;
  for (const { geometry, color } of solidGeometry(solid)) {
    const a = floats(geometry);
    if (!a.length || a.some((v) => !Number.isFinite(v))) throw new Error("it came out empty or broken; check for crossing outlines or zero sizes");
    triangles += a.length / 9;
    area[color] = (area[color] ?? 0) + areaOf(a);
    for (let i = 0; i < a.length; i += 3) pts.push(new THREE.Vector3(a[i], a[i + 1], a[i + 2]));
  }
  return { pts: solid.part.shape === "free" ? corners(pts) : dedupe(pts), area, triangles };
}
/** The points that stick out: all a hull test needs, and far fewer than a fine mesh has. */
function corners(pts: V[]): V[] {
  const few = dedupe(pts);
  if (few.length < 40) return few;
  const out = new Set<V>();
  for (const f of new ConvexHull().setFromPoints(few).faces) {
    let e = f.edge;
    do {
      out.add(e.head().point);
      e = e.next;
    } while (e !== f.edge);
  }
  return [...out];
}
export interface Shaped extends Placed {
  pts: V[];
}

/** Points spread over the faces of a solid, in its bone's space: which way the face looks there, and how much of it a point stands for. */
export function facets(s: Placed): { at: V; n: V; size: number }[] {
  const out: { at: V; n: V; size: number }[] = [];
  for (const { geometry } of solidGeometry(s)) {
    const t = floats(geometry);
    for (let i = 0; i < t.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3(t[i + k], t[i + k + 1], t[i + k + 2])) as [V, V, V],
        n = b.clone().sub(a).cross(c.clone().sub(a)),
        size = n.length() / 2,
        k = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(size) / 2)));
      n.normalize();
      for (let u = 0; u < k; u++)
        for (let v = 0; v < k - u; v++) {
          const x = (u + 1 / 3) / k,
            y = (v + 1 / 3) / k,
            at = a
              .clone()
              .multiplyScalar(1 - x - y)
              .addScaledVector(b, x)
              .addScaledVector(c, y);
          out.push({ at, n, size: size / ((k * (k + 1)) / 2) });
        }
    }
  }
  return out;
}
/**
 * How much of a solid can be seen, 0 to 1: points spread over its faces, minus those inside another solid.
 * A dark visor sunk a little too deep into a helmet passes every other test and shows nothing.
 */
export function shown(s: Placed, others: Skin[]): number {
  const pts = facets(s);
  while (pts.length > 700) for (let i = pts.length - 1; i >= 0; i -= 2) pts.splice(i, 1); // enough for a share
  let all = 0,
    open = 0;
  for (const { at: p, size } of pts) {
    all += size;
    if (!others.some((o) => inside(p, o))) open += size;
  }
  return all ? open / all : 1;
}

export const gapOf = (a: Box, b: Box) => Math.hypot(...(["x", "y", "z"] as const).map((k) => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])));
/** The gap between two solids along their own axes: tighter than boxes that stand upright in the world. */
export function apart(A: Posed, B: Posed): number {
  // The line between their closest corners is nearly always the one that tells.
  let most = 0,
    near = Infinity;
  const line = new THREE.Vector3(1, 0, 0);
  for (const p of A.pts)
    for (const q of B.pts) {
      const d = p.distanceToSquared(q);
      if (d < near) {
        near = d;
        if (d > 1e-6) line.subVectors(q, p).normalize();
      }
    }
  for (const x of [...A.axes, ...B.axes, line]) {
    let a0 = Infinity,
      a1 = -Infinity,
      b0 = Infinity,
      b1 = -Infinity;
    for (const p of A.pts) {
      const v = p.dot(x);
      a0 = Math.min(a0, v);
      a1 = Math.max(a1, v);
    }
    for (const p of B.pts) {
      const v = p.dot(x);
      b0 = Math.min(b0, v);
      b1 = Math.max(b1, v);
    }
    most = Math.max(most, a0 - b1, b0 - a1);
  }
  return most;
}
const areaOf = (s: number[]) => {
  let t = 0;
  for (let i = 0; i < s.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = s.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number];
    const u: Vec3 = [bx - ax, by - ay, bz - az],
      v: Vec3 = [cx - ax, cy - ay, cz - az];
    t += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
  }
  return t;
};
const dedupe = (pts: V[]) => [...new Map(pts.map((p): [string, V] => [`${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`, p])).values()];

// Which groups of bones should stay out of each other. Neighbours share a joint and may overlap.
export const GROUP = (b: string): string | null =>
  b.startsWith("shield") || /^(hand|grip|tip|foreArm)/.test(b)
    ? "arm" + b.slice(-1)
    : b.startsWith("shoulder")
      ? "shoulder" + b.slice(-1)
      : /^(lowerLeg|foot)/.test(b)
        ? "leg" + b.slice(-1)
        : b === "head"
          ? "head"
          : b.startsWith("wing") || b === "back"
            ? "back"
            : b === "chest"
              ? "chest"
              : /^(hips|skirt)/.test(b)
                ? "waist"
                : b.startsWith("upperLeg")
                  ? "leg" + b.slice(-1)
                  : null;
export const PAIRS: [string, string][] = [
  ["head", "shoulderL"],
  ["head", "shoulderR"],
  ["head", "armL"],
  ["head", "armR"],
  ["head", "back"],
  ["legL", "legR"],
  ["armL", "legL"],
  ["armR", "legR"],
  ["armL", "legR"],
  ["armR", "legL"],
  ["armL", "chest"],
  ["armR", "chest"],
  ["armL", "armR"],
  ["armL", "back"],
  ["armR", "back"],
  ["legL", "back"],
  ["legR", "back"],
  ["armL", "waist"],
  ["armR", "waist"],
  ["shoulderL", "back"],
  ["shoulderR", "back"],
  ["head", "chest"],
];

export const plainId = (s: Placed) => s.id.replace(/[#'].*/, "");

export const axesOf = (M: THREE.Matrix4): V[] => {
  const e: [V, V, V] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  M.extractBasis(...e);
  for (const v of e) v.normalize();
  return e;
};
export const wayOf = (v: V, M: THREE.Matrix4) => {
  const l = v.transformDirection(M.clone().invert()),
    k = (["x", "y", "z"] as const).reduce((a, b) => (Math.abs(l[b]) > Math.abs(l[a]) ? b : a));
  return `toward ${l[k] > 0 ? "+" : "-"}${k}`;
};
/**
 * The hull of a curved cowl also fills the hollow it curves round. So before a clash is reported, the solids are cut into
 * pieces with no hollows (a loft at its rings, a tube at its bends, a dented plate into triangles) and two pieces must meet.
 */
const cut = new WeakMap<Placed, V[][]>();
export function piecesOf(s: Shaped): V[][] {
  let out = cut.get(s);
  if (out) return out;
  const p = s.part,
    pairs = <T>(list: readonly T[]): [T, T][] => list.slice(1).map((v, i) => [list[i]!, v]);
  let bits: Solid[] = [];
  if (p.shape === "loft" && p.rings.length > 2) bits = pairs(p.rings.toSorted((a, b) => a.y - b.y)).map((rings) => ({ ...p, rings }));
  else if (p.shape === "tube" && p.path.length > 2)
    bits = pairs(p.path).map((path, i, all) => ({ ...p, path, r: [i, i + 1].map((k) => radiusAt(p.r, k / all.length)) }));
  else if (p.shape === "plate" && dented(p.outline))
    bits = THREE.ShapeUtils.triangulateShape(
      p.outline.map(([x, y]) => new THREE.Vector2(x, y)),
      [],
    ).map((t) => ({ ...p, bevel: 0, inset: undefined, outline: t.map((i) => p.outline[i]!) }));
  if (p.shape === "free") {
    out = lumps(s);
    cut.set(s, out);
    return out;
  }
  out = bits.map((part) => pointsOf({ ...s, part }).pts);
  if (!out.length) out = [s.pts];
  cut.set(s, out);
  return out;
}
/** A free mesh as small lumps: its skin cut by a grid, so a hollow stays a hollow. */
function lumps(s: Shaped, cell = 7): V[][] {
  const by = new Map<string, V[]>();
  for (const { geometry } of solidGeometry(s)) {
    let stack: V[][] = [];
    const t = floats(geometry);
    for (let i = 0; i < t.length; i += 9) stack.push([0, 3, 6].map((k) => new THREE.Vector3(t[i + k], t[i + k + 1], t[i + k + 2])));
    for (const k of ["x", "y", "z"] as const)
      stack = stack.flatMap((poly) => {
        const out: V[][] = [];
        let rest = poly;
        const hi = Math.max(...poly.map((p) => p[k]));
        for (let at = (Math.floor(Math.min(...poly.map((p) => p[k])) / cell + 1e-6) + 1) * cell; at < hi - 1e-6; at += cell) {
          const low: V[] = [],
            high: V[] = [];
          rest.forEach((p, i) => {
            const q = rest[(i + 1) % rest.length]!;
            (p[k] <= at ? low : high).push(p);
            if (p[k] <= at !== q[k] <= at) {
              const m = p.clone().lerp(q, (at - p[k]) / (q[k] - p[k]));
              low.push(m);
              high.push(m);
            }
          });
          if (low.length > 2) out.push(low);
          rest = high;
        }
        return rest.length > 2 ? [...out, rest] : out;
      });
    for (const poly of stack) {
      const c = poly.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(poly.length),
        key = `${Math.floor(c.x / cell)},${Math.floor(c.y / cell)},${Math.floor(c.z / cell)}`;
      by.set(key, [...(by.get(key) ?? []), ...poly]);
    }
  }
  return [...by.values()].map(corners);
}
const dented = (o: readonly (readonly [number, number])[]) => {
  const turns = o.map(([x, y], i) => {
    const [a, b] = o[(i + 1) % o.length]!,
      [c, d] = o[(i + 2) % o.length]!;
    return (a - x) * (d - b) - (b - y) * (c - a);
  });
  return turns.some((t) => t > 0.01) && turns.some((t) => t < -0.01);
};
export function meet(a: Measured, A: Posed, Ma: THREE.Matrix4, b: Measured, B: Posed, Mb: THREE.Matrix4): boolean {
  const pose = (s: Measured, M: THREE.Matrix4, axes: V[]): Posed[] =>
    piecesOf(s).map((q) => {
      const pts = q.map((v) => v.clone().applyMatrix4(M));
      return { pts, box: boxOf(pts), axes };
    });
  const other = pose(b, Mb, B.axes);
  if (!pose(a, Ma, A.axes).some((x) => other.some((y) => x.box.intersectsBox(y.box) && overlap(x, y).depth > 1))) return false;
  // A lump of a thin shell is thicker than the shell, so with a free shape the two real bvhs must cross.
  return (a.part.shape !== "free" && b.part.shape !== "free") || bvhOf(a).intersectsGeometry(bvhOf(b).geometry, Ma.clone().invert().multiply(Mb));
}
const bvhs = new WeakMap<Placed, MeshBVH>();
/** All triangles of a solid, in its bone's space, ready for an exact test. */
export function bvhOf(s: Placed): MeshBVH {
  let out = bvhs.get(s);
  if (!out) {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        solidGeometry(s).flatMap(({ geometry }) => [...floats(geometry)]),
        3,
      ),
    );
    bvhs.set(s, (out = new MeshBVH(g)));
    Object.assign(g, { boundsTree: out }); // tree against tree, or every test walks all triangles
  }
  return out;
}
/** How deep the real skins go into each other: the point of one that is furthest inside the other. */
export function sunk(a: Measured, Ma: THREE.Matrix4, b: Measured, Mb: THREE.Matrix4): number {
  const way = new THREE.Vector3(0.31, 0.83, 0.46).normalize(), // any direction no face is likely to lie along
    into = (p: Measured, Mp: THREE.Matrix4, q: Measured, Mq: THREE.Matrix4) => {
      const M = Mq.clone().invert().multiply(Mp),
        skin = bvhOf(q),
        room = boxOf(q.pts);
      let deep = 0;
      for (const v of piecesOf(p).flat()) {
        const at = v.clone().applyMatrix4(M);
        if (!room.containsPoint(at) || skin.raycast(new THREE.Ray(at, way), THREE.DoubleSide).length % 2 === 0) continue;
        deep = Math.max(deep, skin.closestPointToPoint(at)!.distance);
      }
      return deep;
    };
  return Math.max(into(a, Ma, b, Mb), into(b, Mb, a, Ma));
}
// Least overlap along the 15 box axes, measured on the real corner points: how far, and which way, A must move to be clear.
export function overlap(A: Posed, B: Posed): { depth: number; axis: V | null } {
  let depth = Infinity,
    axis: V | null = null;
  const axes = [...A.axes, ...B.axes];
  for (const a of A.axes)
    for (const b of B.axes) {
      const x = new THREE.Vector3().crossVectors(a, b);
      if (x.lengthSq() > 0.02) axes.push(x.normalize());
    }
  for (const x of axes) {
    let a0 = Infinity,
      a1 = -Infinity,
      b0 = Infinity,
      b1 = -Infinity;
    for (const p of A.pts) {
      const v = p.dot(x);
      if (v < a0) a0 = v;
      if (v > a1) a1 = v;
    }
    for (const p of B.pts) {
      const v = p.dot(x);
      if (v < b0) b0 = v;
      if (v > b1) b1 = v;
    }
    const back = a1 - b0,
      on = b1 - a0,
      d = Math.min(back, on);
    if (d <= 0) return { depth: 0, axis: null };
    if (d < depth) {
      depth = d;
      axis = x.clone().multiplyScalar(on < back ? 1 : -1);
    }
  }
  return { depth, axis };
}
// --- transforming ---------------------------------------------------------------------------------
/** What he carries goes away in a fold. */
export const hides = (s: Placed) => /^(grip|shield)/.test(s.bone) && !!s.gear;
