// The shape vocabulary. Each function turns a plain JSON part into a BufferGeometry in u,
// centred where the docs say. Small set on purpose: an LLM can hold all of it in its head.
import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const V2 = THREE.Vector2, V3 = THREE.Vector3;
const DEG = Math.PI / 180;

// key -> [kind, required?]. Kinds are checked by validate.js.
export const SHAPES = {
  box: { size: ["vec3", 1], chamfer: ["num"], taper: ["vec2"], shear: ["vec2"], inset: ["inset"] },
  plate: { outline: ["outline", 1], depth: ["num", 1], bevel: ["num"], bend: ["num"], inset: ["inset"] },
  loft: { rings: ["rings", 1], corner: ["num"] },
  cyl: { r: ["num", 1], r2: ["num"], h: ["num", 1], sides: ["num"], axis: ["axis"], bevel: ["num"] },
  lathe: { profile: ["outline", 1], sides: ["num"], axis: ["axis"] },
  ball: { size: ["vec3", 1], cut: ["num"] },
  ring: { r: ["num", 1], thick: ["num", 1], axis: ["axis"], arc: ["num"] },
  tube: { path: ["path", 1], r: ["num", 1], ribs: ["num"] },
};

/** Returns [{geometry, color}] because an inset adds a second colour. */
export function buildShape(p) {
  const main = MAKERS[p.shape](p);
  const out = [{ geometry: finish(main), color: p.color }];
  if (p.inset) out.push({ geometry: finish(insetOf(p)), color: p.inset.color });
  return out;
}

const MAKERS = {
  // size [w,h,d]. taper [x,z] scales the TOP face. shear [x,z] slides the top face.
  box({ size: [w, h, d], chamfer = Math.min(w, h, d) * 0.12, taper = [1, 1], shear = [0, 0] }) {
    const c = Math.min(chamfer, w / 2.01, h / 2.01, d / 2.01);
    const pts = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const x = (sx * w) / 2, y = (sy * h) / 2, z = (sz * d) / 2;
      pts.push([x - sx * c, y, z - sz * c], [x, y - sy * c, z - sz * c], [x - sx * c, y - sy * c, z]);
    }
    return new ConvexGeometry(pts.map((q) => boxWarp(q, h, taper, shear)));
  },

  // outline [[x,y]...] seen from the front (+Z), extruded to `depth`, centred on z.
  // bend: degrees the plate wraps round a vertical axis; + curves the sides back.
  plate({ outline, depth, bevel = Math.min(0.6, depth * 0.3), bend = 0 }) {
    const b = Math.min(bevel, depth / 2.01);
    let pts = ccw(outline);
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(insetPolygon(pts, b)), {
      depth: depth - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1, curveSegments: 1,
    });
    g.translate(0, 0, -(depth - 2 * b) / 2);
    return bend ? bendY(g, outline, bend) : g;
  },

  // rings [{y,w,d,x?,z?}...] from bottom to top: an armour volume through cross-sections.
  // corner 0..1 is how much of each ring's corner is cut away.
  loft({ rings, corner = 0.3 }) {
    const pos = [], n = 8;
    const ringPts = rings.map((r) => {
      const a = r.w / 2, b = r.d / 2, k = (r.corner ?? corner), ca = a * k, cb = b * k, x = r.x ?? 0, z = r.z ?? 0;
      return [[a, b - cb], [a - ca, b], [-a + ca, b], [-a, b - cb], [-a, -b + cb], [-a + ca, -b], [a - ca, -b], [a, -b + cb]]
        .map(([px, pz]) => new V3(px + x, r.y, pz + z));
    });
    const tri = (a, b, c) => pos.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i + 1 < ringPts.length; i++) for (let j = 0; j < n; j++) {
      const a = ringPts[i][j], b = ringPts[i][(j + 1) % n], c = ringPts[i + 1][(j + 1) % n], d = ringPts[i + 1][j];
      tri(a, d, b); tri(b, d, c);
    }
    const lo = ringPts[0], hi = ringPts.at(-1);
    for (let j = 1; j < n - 1; j++) { tri(lo[0], lo[j], lo[j + 1]); tri(hi[0], hi[j + 1], hi[j]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    return g;
  },

  // r at the bottom, r2 at the top (default r). axis "y" (default), "x" or "z".
  cyl({ r, r2 = r, h, sides = 20, axis = "y", bevel = Math.min(0.5, h * 0.15, r * 0.3) }) {
    const b = Math.min(bevel, h / 2.01, r * 0.9, (r2 || r) * 0.9);
    const prof = [[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r2, h / 2 - b], [Math.max(0, r2 - b), h / 2], [0, h / 2]];
    return turn(lathe(prof, sides), axis);
  },

  // profile [[radius, along]...] spun round the axis. End at radius 0 to close it.
  lathe: ({ profile, sides = 24, axis = "y" }) => turn(lathe(profile, sides), axis),

  // size [w,h,d] of an ellipsoid. cut 0..1 removes that much from the bottom (0.5 = dome).
  // The flat face of a cut ball stays where the cut is; the centre is still the full ball's centre.
  ball({ size: [w, h, d], cut = 0 }) {
    const prof = [], n = 10, from = Math.acos(1 - 2 * cut);
    if (cut > 0) prof.push([0, -Math.cos(from) / 2]);
    for (let i = 0; i <= n; i++) { const a = from + ((Math.PI - from) * i) / n; prof.push([Math.max(0, Math.sin(a) / 2), -Math.cos(a) / 2]); }
    return lathe(prof, 22).scale(w, h, d);
  },

  ring: ({ r, thick, axis = "z", arc = 360 }) => {
    const g = new THREE.TorusGeometry(r, thick / 2, 6, Math.max(8, Math.round(arc / 13)), arc * DEG);
    if (axis === "y") g.rotateX(Math.PI / 2); if (axis === "x") g.rotateY(Math.PI / 2);
    return g;
  },

  // path [[x,y,z]...] smoothed. ribs > 0 gives a segmented hose with that many ribs.
  tube({ path, r, ribs = 0 }) {
    const curve = new THREE.CatmullRomCurve3(path.map((q) => new V3(...q)), false, "centripetal");
    const segs = ribs ? ribs * 4 : path.length * 4;
    const g = new THREE.TubeGeometry(curve, segs, r, 8, false);
    if (ribs) {
      const at = g.attributes.position, c = new V3(), v = new V3();
      for (let i = 0; i <= segs; i++) {
        curve.getPointAt(i / segs, c); const k = i % 4 < 2 ? 1 : 0.72;
        for (let j = 0; j <= 8; j++) { const q = i * 9 + j; v.fromBufferAttribute(at, q).sub(c).multiplyScalar(k).add(c); at.setXYZ(q, v.x, v.y, v.z); }
      }
    }
    const caps = [0, 1].map((t) => new THREE.SphereGeometry(r * 0.98, 8, 5).translate(...curve.getPointAt(t).toArray()));
    return mergeGeometries([g, ...caps].map(plain));
  },
};

// A raised panel in another colour on a plate or box.
// {color, margin, lift? (> 0), face?: front|back|left|right|top}
function insetOf(p) {
  const { margin = 1.2, lift = 0.35, face = "front" } = p.inset;
  if (p.shape === "plate") {
    const flip = face === "back" ? -1 : 1, t = Math.abs(lift) + 0.4;
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(insetPolygon(ccw(p.outline), margin)), { depth: t, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, flip > 0 ? p.depth / 2 + lift - t : -p.depth / 2 - lift);
    return p.bend ? bendY(g, p.outline, p.bend) : g;
  }
  const [w, h, d] = p.size, m = margin, t = Math.abs(lift) + 0.4, pts = [];
  const pick = { front: [0, 1, 2, 1], back: [0, 1, 2, -1], left: [2, 1, 0, 1], right: [2, 1, 0, -1], top: [0, 2, 1, 1] }[face];
  const half = [w / 2, h / 2, d / 2], [a, b, n, s] = pick;
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) for (const up of [-t, lift]) {
    const q = [0, 0, 0]; q[a] = sa * (half[a] - m); q[b] = sb * (half[b] - m); q[n] = s * half[n];
    const r = boxWarp(q, h, p.taper ?? [1, 1], p.shear ?? [0, 0]);
    r.setComponent(n, r.getComponent(n) + s * up); pts.push(r);
  }
  return new ConvexGeometry(pts);
}

function boxWarp([x, y, z], h, [tx, tz], [sx, sz]) {
  const k = y / h + 0.5; // 0 at the bottom, 1 at the top
  return new V3(x * (1 + (tx - 1) * k) + sx * k, y, z * (1 + (tz - 1) * k) + sz * k);
}
const ccw = (o) => { const p = o.map(([x, y]) => new V2(x, y)); return THREE.ShapeUtils.area(p) < 0 ? p.reverse() : p; };

/** Moves every edge of a counter-clockwise polygon inward by m. */
export function insetPolygon(pts, m) {
  if (!m) return pts;
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const e1 = p.clone().sub(a).normalize(), e2 = b.clone().sub(p).normalize();
    const n1 = new V2(-e1.y, e1.x), n2 = new V2(-e2.y, e2.x), mid = n1.clone().add(n2);
    // Sharp tips would shoot far inward; hold them to three margins.
    const k = Math.min(m / Math.max(0.05, 1 + n1.dot(n2)), m * 3 / Math.max(0.01, mid.length()));
    return p.clone().addScaledVector(mid, k);
  });
}
function bendY(g, outline, deg) {
  const xs = outline.map((q) => q[0]), w = Math.max(...xs) - Math.min(...xs), R = w / (deg * DEG);
  g = slice(g, w / 10); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) / R, r = R + p.getZ(i); p.setXYZ(i, Math.sin(a) * r, p.getY(i), Math.cos(a) * r - R); }
  return g;
}
// Cuts every triangle along the same upright planes, so neighbours still share their edges after the bend.
function slice(g, max) {
  let src = Array.from(plain(g).attributes.position.array), lo = Infinity, hi = -Infinity;
  for (let i = 0; i < src.length; i += 3) { lo = Math.min(lo, src[i]); hi = Math.max(hi, src[i]); }
  const n = Math.max(1, Math.round((hi - lo) / max));
  for (let k = 1; k < n; k++) {
    const at = lo + ((hi - lo) * k) / n, out = [];
    const cut = (p, q) => { if (p[0] > q[0]) [p, q] = [q, p]; const t = (at - p[0]) / (q[0] - p[0]); return [at, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]; };
    for (let i = 0; i < src.length; i += 9) {
      const t = [0, 3, 6].map((o) => src.slice(i + o, i + o + 3)), sides = [[], []];
      for (let e = 0; e < 3; e++) {
        const p = t[e], q = t[(e + 1) % 3], dp = p[0] - at, dq = q[0] - at;
        if (dp <= 1e-6) sides[0].push(p); if (dp >= -1e-6) sides[1].push(p);
        if ((dp < -1e-6 && dq > 1e-6) || (dp > 1e-6 && dq < -1e-6)) { const m = cut(p, q); sides[0].push(m); sides[1].push(m); }
      }
      for (const poly of sides) for (let j = 2; j < poly.length; j++) out.push(...poly[0], ...poly[j - 1], ...poly[j]);
    }
    src = out;
  }
  const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(src, 3)); return r;
}
const lathe = (prof, sides) => {
  // LatheGeometry faces outward only for profiles that climb.
  const p = prof.map(([r, y]) => new V2(Math.max(0, r), y)); const up = p.at(-1).y >= p[0].y;
  return new THREE.LatheGeometry(up ? p : p.reverse(), sides);
};
const turn = (g, axis) => (axis === "x" ? g.rotateZ(-Math.PI / 2) : axis === "z" ? g.rotateX(Math.PI / 2) : g);
const plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== "position") q.deleteAttribute(k); return q; };

function finish(g) {
  g = plain(g);
  // Drop slivers: they make black specks in the shading.
  const s = g.attributes.position.array, out = [], a = new V3(), b = new V3(), c = new V3();
  for (let i = 0; i < s.length; i += 9) {
    a.fromArray(s, i); b.fromArray(s, i + 3); c.fromArray(s, i + 6);
    if (b.clone().sub(a).cross(c.clone().sub(a)).lengthSq() > 1e-9) out.push(...s.slice(i, i + 9));
  }
  const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  return toCreasedNormals(r, 32 * DEG);
}
