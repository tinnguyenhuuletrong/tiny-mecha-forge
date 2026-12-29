// Blueprint (JSON) -> solid parts on bones -> one skinned mesh on the shared skeleton.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildShape } from "./shapes.js";
import { BONES, BONE, HOLDS, U, makeBones, runtimeName } from "./skeleton.js";
import { HP, REGIONS, REGION_OF, SLOTS, SLOT_TYPES, mountOf, spread } from "./slots.js";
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

const flipX = () => new THREE.Matrix4().makeScale(-1, 1, 1);

/**
 * Turns a mech plus an optional loadout into chunks, one per breakable piece:
 *   {slot, kind: "frame"|"region"|"module", from, module?, parts, palette, hp}
 * loadout: {regions: {head: "rampart" | "none"}, slots: {shoulder: "rocket-pod" | "none"}}
 * library: {mechs, modules}, both name -> JSON.
 */
export function assemble(mech, loadout = {}, library = { mechs: {}, modules: {} }) {
  const omit = new Set(mech.omitFrame ?? []), chunks = [];
  chunks.push({ slot: "frame", kind: "frame", from: mech.name, palette: paletteOf(mech), parts: frame.parts.filter((p) => !omit.has(p.name)) });
  const regions = spread(loadout.regions, REGIONS);
  for (const [slot, r] of Object.entries(REGIONS)) {
    const from = regions[slot] ?? mech.name; if (from === "none") continue;
    const src = from === mech.name ? mech : library.mechs[from]; if (!src) throw new Error(`Region ${slot}: there is no mech "${from}".`);
    chunks.push({ slot, kind: "region", from, palette: paletteOf(src), hp: src.hp?.[slot] ?? r.hp, parts: src.parts ?? [] });
  }
  for (const [slot, name] of Object.entries({ ...spread(mech.slots, SLOTS), ...spread(loadout.slots, SLOTS) })) {
    if (!name || name === "none") continue;
    const module = library.modules[name]; if (!module) throw new Error(`Slot ${slot}: there is no module "${name}".`);
    // The armour under the socket may come from another mech, and then so does its mount.
    const under = Object.keys(REGIONS).find((r) => REGIONS[r].carries.includes(slot)), lender = regions[under], owner = lender && lender !== "none" ? library.mechs[lender] ?? mech : mech;
    chunks.push({ slot, kind: "module", from: name, module, mount: mountOf(owner, slot), palette: modulePalette(module, mech), hp: module.hp ?? HP[module.size], parts: module.parts });
  }
  return { name: loadout.name ?? mech.name, title: loadout.title ?? mech.title, concept: loadout.concept ?? mech.concept, mech, chunks, holds: Object.fromEntries(chunks.filter((c) => c.module?.hold).map((c) => [c.slot, c.module.hold])) };
}

/** A module may paint itself in the mech's own colours: "@main", "@second", "@accent". */
export function modulePalette(module, mech) {
  const own = paletteOf(mech), keys = Object.keys(mech.palette ?? {}), theme = { main: keys[0], second: keys[1] ?? keys[0], accent: keys[2] ?? keys[0], ...mech.theme };
  const out = { frame: own.frame };
  for (const [k, v] of Object.entries(module.palette ?? {})) {
    const c = typeof v === "string" ? v : v.color;
    out[k] = c[0] === "@" ? { ...own[theme[c.slice(1)]], ...(v.finish && { finish: v.finish }) } : typeof v === "string" ? { color: v, finish: "armor" } : { finish: "armor", ...v };
  }
  return out;
}

/** Every solid after mirroring and copying: {id, name, bone, part, matrix, slot, frame, gear, hold, chunk}. Matrices are in the bone's space, in u. */
export function expand(assembly) {
  const out = [];
  for (const c of assembly.chunks) if (c.kind !== "module") out.push(...solidsOf(c));
  const armour = [...out];
  for (const c of assembly.chunks) if (c.kind === "module") { c.at = seat(c, armour); out.push(...solidsOf(c)); }
  return out;
}

export function solidsOf(chunk) {
  const out = [], isModule = chunk.kind === "module", home = isModule && SLOTS[chunk.slot].bone;
  const mine = (bone) => chunk.kind !== "region" || REGION_OF[bone] === chunk.slot;
  const tag = { slot: chunk.slot, chunk, frame: chunk.kind === "frame", gear: isModule ? chunk.from : undefined, hold: chunk.module?.hold };
  const base = isModule ? chunk.at : new THREE.Matrix4();
  chunk.parts.forEach((part, index) => {
    const bone = home || part.bone, n = part.copies?.n ?? 1, c = part.copies ?? {}, hub = c.orbitAt ?? [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const s = Math.pow(c.scale ?? 1, i);
      // orbit goes round orbitAt (the joint if not given); step, turn and scale go from copy to copy
      const own = matrix(hub, (c.orbit ?? [0, 0, 0]).map((v) => v * i)).multiply(matrix((part.pos ?? [0, 0, 0]).map((v, k) => v - hub[k])))
        .multiply(matrix((c.step ?? [0, 0, 0]).map((v) => v * i), (c.turn ?? [0, 0, 0]).map((v) => v * i))).multiply(matrix([0, 0, 0], part.rot)).scale(new THREE.Vector3(s, s, s));
      const id = `${isModule ? chunk.from + "/" : ""}${part.name ?? part.shape + index}${n > 1 ? "#" + i : ""}`;
      const add = (on, m, tail) => { if (mine(on)) out.push({ id: id + tail, name: part.name, bone: on, part, index, matrix: base.clone().multiply(m), mirrored: !!tail, ...tag }); };
      add(bone, own, "");
      if (part.mirror) add(bone, flipX().multiply(own), "''");
      if (!isModule && bone.endsWith(".L") && part.side !== "only") {
        const other = bone.slice(0, -2) + ".R"; add(other, flipX().multiply(own), "'"); if (part.mirror) add(other, own, "'''");
      }
    }
  });
  return out;
}

/** Where a module's space sits on its bone. Hands and arms are fixed; the rest come to rest on the armour. */
export function seat({ slot, mount, module }, solids = []) {
  const { type, side, bone } = SLOTS[slot], t = SLOT_TYPES[type], right = side === "R";
  if (type === "hand") { const h = HOLDS[module?.hold ?? "gun"]; return matrix(h.at, h[bone]); }
  if (type === "arm") { const h = HOLDS.shield, m = matrix(h.at, h["shield.L"]); return right ? flipX().multiply(m) : m; }
  if (t.fixed) return right ? flipX() : new THREE.Matrix4();
  const rot = mount?.rot ?? t.rot, line = new THREE.Vector3(...(mount?.pos ?? t.line));
  if (!mount?.pos) {
    const e = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; matrix([0, 0, 0], rot).extractBasis(...e);
    const [ax, out, az] = e, tris = [];
    for (const s of solids) if (s.bone === bone) for (const { geometry } of solidGeometry(s)) tris.push(geometry.attributes.position.array);
    // Feel for the surface at the socket and round it; the lowest touch wins, so the plug is never in the air.
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), hit = new THREE.Vector3();
    const touch = (x, z) => {
      const from = line.clone().addScaledVector(ax, x).addScaledVector(az, z).addScaledVector(out, 60), dir = out.clone().negate(); if (right) { from.x *= -1; dir.x *= -1; }
      const ray = new THREE.Ray(from, dir); let best = null;
      for (const p of tris) for (let i = 0; i < p.length; i += 9) if (ray.intersectTriangle(a.fromArray(p, i), b.fromArray(p, i + 3), c.fromArray(p, i + 6), false, hit)) { const d = 60 - hit.distanceTo(from); if (best === null || d > best) best = d; }
      return best;
    };
    const hits = [[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]].map(([x, z]) => touch(x, z)).filter((v) => v !== null && v > -12);
    if (hits.length) line.addScaledVector(out, Math.min(...hits) - 0.8);
  }
  const m = matrix(line.toArray(), rot);
  return right ? flipX().multiply(m) : m;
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
 * Builds the mech. Every piece is its own skinned mesh on ONE skeleton, so pieces come and go while the
 * animation runs. Returns:
 *   object, skeleton, bones, stats
 *   pieces           {slot: {mesh, hp, maxHp, from, kind}}
 *   damage(slot, n)  takes hp; at 0 the piece breaks. Returns the debris, or [] while it holds
 *   detach(slot)     breaks it now, with whatever it carries. Returns loose meshes in world space
 *   attach(slot)     puts a broken piece back
 */
export function buildMech(assembly, { onlyFrame = false } = {}) {
  if (!assembly.chunks) assembly = assemble({ ...assembly, slots: {} });
  const { list, map, root } = makeBones(), boneIndex = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
  const object = new THREE.Group(); object.name = assembly.name; object.add(root); object.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list), paints = new Map(), pieces = {}, buckets = {};
  let triangles = 0;
  for (const solid of expand(assembly)) {
    if (onlyFrame && !solid.frame) continue;
    for (const { geometry, color } of solidGeometry(solid)) {
      const n = geometry.attributes.position.count, paint = solid.chunk.palette[color], key = `${paint.color}|${paint.finish}`;
      if (!paints.has(key)) paints.set(key, material(color, paint));
      triangles += n / 3;
      geometry.translate(...BONE[solid.bone].world).scale(U, U, U);
      const idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { idx[i * 4] = boneIndex[solid.bone]; w[i * 4] = 1; }
      geometry.setAttribute("skinIndex", new THREE.BufferAttribute(idx, 4)); geometry.setAttribute("skinWeight", new THREE.BufferAttribute(w, 4));
      const b = (buckets[solid.slot] ??= new Map()); if (!b.has(key)) b.set(key, []); b.get(key).push(geometry);
    }
  }
  for (const chunk of assembly.chunks) {
    const b = buckets[chunk.slot]; if (!b) continue;
    const mesh = new THREE.SkinnedMesh(mergeGeometries([...b.values()].map((g) => mergeGeometries(g)), true), [...b.keys()].map((k) => paints.get(k)));
    mesh.name = "piece_" + runtimeName(chunk.slot); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    mesh.userData = { slot: chunk.slot, kind: chunk.kind, from: chunk.from, ...(chunk.hp && { hp: chunk.hp }), ...(REGIONS[chunk.slot] && { carries: REGIONS[chunk.slot].carries }) };
    object.add(mesh); mesh.bind(skeleton, new THREE.Matrix4());
    pieces[chunk.slot] = { mesh, from: chunk.from, kind: chunk.kind, hp: chunk.hp, maxHp: chunk.hp };
  }
  addSockets(assembly, map);

  const show = (p, on) => { p.mesh.visible = on; p.lines?.forEach((l) => { l.visible = on; }); };
  const detach = (slot) => {
    const p = pieces[slot], loose = [];
    if (p && p.kind !== "frame" && p.mesh.visible) { loose.push(...debris(p.mesh, slot)); show(p, false); p.hp = 0; }
    for (const s of REGIONS[slot]?.carries ?? []) loose.push(...detach(s));
    return loose;
  };
  const attach = (slot) => { const p = pieces[slot]; if (p) { show(p, true); p.hp = p.maxHp; } };
  const damage = (slot, n) => { const p = pieces[slot]; if (!p?.mesh.visible || p.kind === "frame") return []; p.hp -= n; return p.hp > 0 ? [] : detach(slot); };
  return { object, skeleton, bones: map, pieces, detach, attach, damage, stats: { triangles, materials: paints.size } };
}

/** Empty nodes an engine can parent things to: socket_<slot> for every hardpoint, muzzle_<slot>_<n> for every barrel fitted. */
function addSockets(assembly, bones) {
  const armour = assembly.chunks.filter((c) => c.kind !== "module").flatMap(solidsOf);
  for (const [slot, { bone }] of Object.entries(SLOTS)) {
    const c = assembly.chunks.find((x) => x.slot === slot), mount = mountOf(assembly.mech ?? {}, slot);
    if (mount === false && !c) continue;
    const socket = new THREE.Object3D(); socket.name = "socket_" + runtimeName(slot);
    (c?.at ?? seat({ slot, mount }, armour)).decompose(socket.position, socket.quaternion, socket.scale); socket.position.multiplyScalar(U); bones[bone].add(socket);
    c?.module?.muzzles?.forEach((at, i) => { const o = new THREE.Object3D(); o.name = `muzzle_${runtimeName(slot)}_${i}`; o.position.set(...at).multiplyScalar(U); socket.add(o); });
  }
}

/** The piece as loose rigid meshes, one per bone, where it is right now. Each turns about its own middle. */
function debris(mesh, slot) {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, skin = g.attributes.skinIndex, by = new Map();
  for (const { start, count, materialIndex } of g.groups) for (let i = start; i < start + count; i++) {
    const b = skin.getX(i); if (!by.has(b)) by.set(b, new Map()); const m = by.get(b); if (!m.has(materialIndex)) m.set(materialIndex, [[], []]);
    const [p, n] = m.get(materialIndex); p.push(pos.getX(i), pos.getY(i), pos.getZ(i)); n.push(nor.getX(i), nor.getY(i), nor.getZ(i));
  }
  return [...by].map(([b, parts]) => {
    const merged = mergeGeometries([...parts.values()].map(([p, n]) => { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); q.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); return q; }), true);
    const bone = mesh.skeleton.bones[b]; bone.updateWorldMatrix(true, false);
    merged.applyMatrix4(new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[b]));
    merged.computeBoundingBox(); const c = merged.boundingBox.getCenter(new THREE.Vector3()); merged.translate(-c.x, -c.y, -c.z);
    const loose = new THREE.Mesh(merged, [...parts.keys()].map((k) => mesh.material[k])); loose.position.copy(c); loose.castShadow = true; loose.userData.slot = slot;
    return loose;
  });
}

/** A module on its own, in metres, plug at the origin: a pick-up on the floor, or a GLB of its own. */
export function buildModule(module, mech = {}) {
  const palette = modulePalette(module, { palette: { main: "#b9bec6", second: "#5d6673", accent: "#e08a2e" }, ...mech }), by = new Map();
  for (const s of solidsOf({ kind: "module", slot: "crest", from: module.name, module, parts: module.parts, at: new THREE.Matrix4() })) for (const { geometry, color } of solidGeometry(s)) { if (!by.has(color)) by.set(color, []); by.get(color).push(geometry.scale(U, U, U)); }
  const mesh = new THREE.Mesh(mergeGeometries([...by.values()].map((g) => mergeGeometries(g)), true), [...by.keys()].map((c) => material(c, palette[c]))); mesh.name = "module"; mesh.castShadow = true;
  const object = new THREE.Group(); object.name = module.name; object.add(mesh);
  object.userData = { fits: module.fits, size: module.size, hp: module.hp ?? HP[module.size], ...(module.hold && { hold: module.hold }) };
  module.muzzles?.forEach((at, i) => { const o = new THREE.Object3D(); o.name = "muzzle_" + i; o.position.set(...at).multiplyScalar(U); object.add(o); });
  return object;
}

function material(name, { color, finish }) {
  const { glow, ...f } = FINISHES[finish] ?? FINISHES.armor;
  const m = new THREE.MeshPhysicalMaterial({ color, ...f }); m.name = name;
  if (glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = glow; }
  return m;
}
