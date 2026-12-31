// Where one solid meets another: pulls a loose edge onto the body, and measures the air that is left.
import * as THREE from "three";

type V = THREE.Vector3;
/** Corners of triangles, nine numbers each, and their box. */
export interface Skin {
  tris: number[];
  box: THREE.Box3;
}
export const skinOf = (tris: number[]): Skin => ({ tris, box: new THREE.Box3().setFromArray(tris) });
const REACH = 5; // further off than this it is not meant to touch
const SINK = 0.7;
const way = new THREE.Vector3(0.31, 0.83, 0.46).normalize(); // any direction no face is likely to lie along

const corners = (t: number[], i: number, a: V, b: V, c: V) => {
  a.fromArray(t, i);
  b.fromArray(t, i + 3);
  c.fromArray(t, i + 6);
};
const [a, b, c, hit, e] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3()) as [V, V, V, V, V];
const tri = new THREE.Triangle();

// A test that can only say "this one cannot be hit" lets most triangles pass without the exact test. The exact test
// decides all the rest, so no answer changes. SLACK is far wider than any rounding of numbers of this size.
const SLACK = 1e-6;
const U = new THREE.Vector3(1, 0, 0).cross(way).normalize(),
  W = way.clone().cross(U);
const shadows = new WeakMap<Skin, Float64Array>(),
  rooms = new WeakMap<Skin, Float64Array>();
/** Each triangle seen along `way`: the box of its shadow. A ray along `way` that starts outside the shadow misses it. */
function shadowOf(s: Skin): Float64Array {
  let out = shadows.get(s);
  if (!out) {
    const t = s.tris;
    out = new Float64Array((t.length / 9) * 4);
    for (let i = 0, k = 0; i < t.length; i += 9, k += 4) {
      let u0 = Infinity,
        u1 = -Infinity,
        w0 = Infinity,
        w1 = -Infinity;
      for (let j = i; j < i + 9; j += 3) {
        const u = t[j]! * U.x + t[j + 1]! * U.y + t[j + 2]! * U.z,
          w = t[j]! * W.x + t[j + 1]! * W.y + t[j + 2]! * W.z;
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
        if (w < w0) w0 = w;
        if (w > w1) w1 = w;
      }
      out[k] = u0 - SLACK;
      out[k + 1] = u1 + SLACK;
      out[k + 2] = w0 - SLACK;
      out[k + 3] = w1 + SLACK;
    }
    shadows.set(s, out);
  }
  return out;
}
/** The box of each triangle: least x, y, z, then most. */
function roomOf(s: Skin): Float64Array {
  let out = rooms.get(s);
  if (!out) {
    const t = s.tris;
    out = new Float64Array((t.length / 9) * 6);
    for (let i = 0, k = 0; i < t.length; i += 9, k += 6)
      for (let x = 0; x < 3; x++) {
        out[k + x] = Math.min(t[i + x]!, t[i + 3 + x]!, t[i + 6 + x]!) - SLACK;
        out[k + 3 + x] = Math.max(t[i + x]!, t[i + 3 + x]!, t[i + 6 + x]!) + SLACK;
      }
    rooms.set(s, out);
  }
  return out;
}

/** Going out means as many faces from behind as from the front. One solid may be made of several that overlap, so counting faces is not enough. */
export function inside(p: V, s: Skin): boolean {
  if (!s.box.containsPoint(p)) return false;
  const ray = new THREE.Ray(p, way),
    shadow = shadowOf(s),
    u = p.x * U.x + p.y * U.y + p.z * U.z,
    w = p.x * W.x + p.y * W.y + p.z * W.z;
  let n = 0;
  for (let i = 0, k = 0; i < s.tris.length; i += 9, k += 4) {
    if (u < shadow[k]! || u > shadow[k + 1]! || w < shadow[k + 2]! || w > shadow[k + 3]!) continue;
    corners(s.tris, i, a, b, c);
    if (ray.intersectTriangle(a, b, c, true, hit)) n++;
    else if (ray.intersectTriangle(c, b, a, true, hit)) n--;
  }
  return n !== 0;
}
function nearest(p: V, s: Skin): { at: V; out: V; d: number } | null {
  let best: { at: V; out: V; d: number } | null = null,
    least = REACH;
  for (let i = 0; i < s.tris.length; i += 9) {
    corners(s.tris, i, tri.a, tri.b, tri.c);
    tri.closestPointToPoint(p, e);
    const d = e.distanceTo(p);
    if (d < least) {
      least = d;
      best = { at: e.clone(), out: tri.getNormal(new THREE.Vector3()), d };
    }
  }
  return best;
}
/** Moves the corners that look at `body` across the gap and a little into it. The far side stays as drawn. */
export function pullOnto(tris: number[], body: Skin): number[] {
  const key = (i: number) => `${tris[i]!.toFixed(2)},${tris[i + 1]!.toFixed(2)},${tris[i + 2]!.toFixed(2)}`,
    looks = new Map<string, V>(),
    moved = new Map<string, V>();
  for (let i = 0; i < tris.length; i += 9) {
    corners(tris, i, tri.a, tri.b, tri.c);
    const n = tri.getNormal(new THREE.Vector3());
    for (const k of [0, 3, 6]) {
      const have = looks.get(key(i + k));
      if (have) have.add(n);
      else looks.set(key(i + k), n.clone());
    }
  }
  return tris.flatMap((_, i) => {
    if (i % 3) return [];
    const k = key(i);
    let to = moved.get(k);
    if (!to) {
      to = new THREE.Vector3().fromArray(tris, i);
      if (!inside(to, body)) {
        const n = nearest(to, body);
        if (n && (n.d < 0.05 || n.at.clone().sub(to).normalize().dot(looks.get(k)!.normalize()) > 0.25)) to.copy(n.at).addScaledVector(n.out, -SINK);
      }
      moved.set(k, to);
    }
    return to.toArray();
  });
}

/**
 * How a solid sits on the others, as shares of its surface. `held` is in them or on them; `air` hangs over them with a
 * gap a person can look into. `gap` is the widest such gap, `on` the solid behind most of it.
 */
export function seat(tris: number[], others: Skin[]): { held: number; air: number; gap: number; on: Skin | null } {
  const all = skinOf(tris),
    close = others.filter((o) => o.box.clone().expandByScalar(REACH).intersectsBox(all.box));
  let whole = 0,
    held = 0,
    air = 0,
    gap = 0;
  const behind = new Map<Skin, number>(),
    step = Math.max(1, Math.floor(tris.length / 9 / 300));
  for (let i = 0; i < tris.length; i += 9 * step) {
    corners(tris, i, tri.a, tri.b, tri.c);
    const size = tri.getArea() * step,
      out = tri.getNormal(new THREE.Vector3()),
      [A, B, C] = [tri.a.clone(), tri.b.clone(), tri.c.clone()],
      n = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(size / step) / 2)));
    for (let u = 0; u < n; u++)
      for (let v = 0; v < n - u; v++) {
        const x = (u + 1 / 3) / n,
          y = (v + 1 / 3) / n,
          p = A.clone()
            .multiplyScalar(1 - x - y)
            .addScaledVector(B, x)
            .addScaledVector(C, y),
          w = size / ((n * (n + 1)) / 2);
        whole += w;
        if (close.some((o) => inside(p, o))) {
          held += w;
          continue;
        }
        const ray = new THREE.Ray(p, out);
        let d = REACH,
          on: Skin | null = null;
        // A hit that counts is nearer than d, so it lies between p and the point d further out.
        const lo = [0, 0, 0],
          hi = [0, 0, 0],
          reach = () => {
            for (const [k, x] of [p.x, p.y, p.z].entries()) {
              const far = x + out.getComponent(k) * d;
              lo[k] = Math.min(x, far);
              hi[k] = Math.max(x, far);
            }
          };
        reach();
        for (const o of close) {
          const room = roomOf(o);
          for (let j = 0, k = 0; j < o.tris.length; j += 9, k += 6) {
            if (
              hi[0]! < room[k]! ||
              lo[0]! > room[k + 3]! ||
              hi[1]! < room[k + 1]! ||
              lo[1]! > room[k + 4]! ||
              hi[2]! < room[k + 2]! ||
              lo[2]! > room[k + 5]!
            )
              continue;
            corners(o.tris, j, a, b, c);
            if (ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(p) < d) {
              d = hit.distanceTo(p);
              on = o;
              reach();
            }
          }
        }
        if (d < 0.4) held += w;
        else if (on) {
          behind.set(on, (behind.get(on) ?? 0) + w);
          air += w;
          gap = Math.max(gap, d);
        }
      }
  }
  return { held: held / whole, air: air / whole, gap, on: [...behind].sort((p, q) => q[1] - p[1])[0]?.[0] ?? null };
}
