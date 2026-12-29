// Blueprint (JSON) -> solid parts on bones -> one skinned mesh on the shared skeleton.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildShape } from "./shapes.js";
import { BONES, BONE, HOLDS, U, makeBones } from "./skeleton.js";
import frame from "./frame.json" with { type: "json" };

const DEG = Math.PI / 180;
export const FINISHES = {
  armor: { roughness: 0.36, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.35 },
  matte: { roughness: 0.75, metalness: 0 },
  frame: { roughness: 0.55, metalness: 0.35 },
  metal: { roughness: 0.3, metalness: 0.85 },
  glow: { roughness: 0.3, metalness: 0, glow: 0.7 },
};
const DEFAULT_PALETTE = { frame: { color: "#4a4f59", finish: "frame" } };

export const paletteOf = (bp) => {
  const out = {};
  for (const [k, v] of Object.entries({ ...DEFAULT_PALETTE, ...bp.palette })) out[k] = typeof v === "string" ? { color: v, finish: "armor" } : { finish: "armor", ...v };
  return out;
};

/** Every solid in the mech after mirroring and copying: {id, name, bone, part, matrix, frame, gear}. Matrices are in the bone's space, in u. */
export function expand(bp) {
  const out = [];
  const omit = new Set(bp.omitFrame ?? []);
  const add = (list, extra, base = new THREE.Matrix4(), forceBone) => list.forEach((part, index) => {
    const bone = forceBone ?? part.bone;
    const n = part.copies?.n ?? 1;
    for (let i = 0; i < n; i++) {
      const own = matrix(part.pos, part.rot);
      const c = part.copies ?? {};
      // Copy i: step further, turned and scaled further, all relative to the first.
      const step = matrix((c.step ?? [0, 0, 0]).map((v) => v * i), (c.turn ?? [0, 0, 0]).map((v) => v * i));
      const s = Math.pow(c.scale ?? 1, i);
      const m = matrix([0, 0, 0], (c.orbit ?? [0, 0, 0]).map((v) => v * i)).multiply(matrix(part.pos)) // orbit goes round the joint
        .multiply(step).multiply(matrix([0, 0, 0], part.rot)).scale(new THREE.Vector3(s, s, s));
      const placed = base.clone().multiply(n > 1 ? m : own);
      const id = `${extra.gear ? extra.gear + "/" : ""}${part.name ?? part.shape + index}${n > 1 ? "#" + i : ""}`;
      out.push({ id, name: part.name, bone, part, matrix: placed, index, ...extra });
      const other = bone.endsWith(".L") && !extra.gear && part.side !== "only" ? bone.slice(0, -2) + ".R" : part.mirror ? bone : null;
      if (other) {
        const flipped = part.mirror && other === bone && extra.gear
          ? base.clone().multiply(new THREE.Matrix4().makeScale(-1, 1, 1)).multiply(n > 1 ? m : own) // gear mirrors in its own space
          : new THREE.Matrix4().makeScale(-1, 1, 1).multiply(placed);
        out.push({ id: id + "'", name: part.name, bone: other, part, matrix: flipped, index, mirrored: true, ...extra });
      }
      if (part.mirror && bone.endsWith(".L") && !extra.gear) {
        const local = new THREE.Matrix4().makeScale(-1, 1, 1).multiply(placed);
        out.push({ id: id + "''", name: part.name, bone, part, matrix: local, index, mirrored: true, ...extra });
        if (part.side !== "only") out.push({ id: id + "'''", name: part.name, bone: bone.slice(0, -2) + ".R", part, matrix: placed, index, mirrored: true, ...extra });
      }
    }
  });
  add(frame.parts.filter((p) => !omit.has(p.name)), { frame: true });
  add(bp.parts ?? [], {});
  for (const g of bp.gear ?? []) {
    const h = HOLDS[g.hold], at = [...h.at];
    if (g.bone.endsWith(".R")) at[0] *= -1;
    const base = matrix(at, h[g.bone]).multiply(matrix(g.pos, g.rot));
    add(g.parts, { gear: g.name, hold: g.hold }, base, g.bone);
  }
  return out;
}

function matrix(pos = [0, 0, 0], rot = [0, 0, 0]) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot.map((v) => v * DEG), "XYZ")), new THREE.Vector3(1, 1, 1));
}

/** The pieces of one solid, in the bone's space, winding fixed for mirrored copies. */
export function solidGeometry(solid) {
  return buildShape(solid.part).map(({ geometry, color }) => {
    geometry.applyMatrix4(solid.matrix);
    if (solid.matrix.determinant() < 0) flip(geometry);
    return { geometry, color };
  });
}
function flip(g) {
  for (const k of ["position", "normal"]) {
    const a = g.attributes[k].array;
    for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t; }
  }
}

/**
 * Builds the mech. Returns {object, mesh, skeleton, bones, stats}. `object` is a Group ready for a scene
 * and an AnimationMixer; every vertex follows exactly one bone, so plates stay rigid.
 */
export function buildMech(bp, { onlyFrame = false } = {}) {
  const palette = paletteOf(bp), order = Object.keys(palette);
  const { list, map, root } = makeBones();
  const boneIndex = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
  const buckets = new Map();
  const area = {};
  let triangles = 0;
  for (const solid of expand(bp)) {
    if (onlyFrame && !solid.frame) continue;
    for (const { geometry, color } of solidGeometry(solid)) {
      const n = geometry.attributes.position.count, at = BONE[solid.bone].world;
      triangles += n / 3;
      area[color] = (area[color] ?? 0) + (solid.frame ? 0 : surface(geometry));
      geometry.translate(...at).scale(U, U, U);
      const idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { idx[i * 4] = boneIndex[solid.bone]; w[i * 4] = 1; }
      geometry.setAttribute("skinIndex", new THREE.BufferAttribute(idx, 4));
      geometry.setAttribute("skinWeight", new THREE.BufferAttribute(w, 4));
      if (!buckets.has(color)) buckets.set(color, []);
      buckets.get(color).push(geometry);
    }
  }
  const colors = order.filter((c) => buckets.has(c));
  const merged = mergeGeometries(colors.map((c) => mergeGeometries(buckets.get(c))), true);
  const materials = colors.map((c) => material(c, palette[c]));
  const mesh = new THREE.SkinnedMesh(merged, materials);
  mesh.name = "armor"; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const object = new THREE.Group(); object.name = bp.name;
  object.add(root, mesh); object.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list); mesh.bind(skeleton, new THREE.Matrix4());
  return { object, mesh, skeleton, bones: map, stats: { triangles, area, materials: colors.length } };
}
function material(name, { color, finish }) {
  const { glow, ...f } = FINISHES[finish] ?? FINISHES.armor;
  const m = new THREE.MeshPhysicalMaterial({ color, ...f }); m.name = name;
  if (glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = glow; }
  return m;
}
function surface(g) {
  const s = g.attributes.position.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let t = 0;
  for (let i = 0; i < s.length; i += 9) { a.fromArray(s, i); b.fromArray(s, i + 3).sub(a); c.fromArray(s, i + 6).sub(a); t += b.cross(c).length() / 2; }
  return t;
}
