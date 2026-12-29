// Everything a blueprint can get wrong, said in words an LLM can act on.
// validate(bp) -> {errors, warnings, report}. Errors stop the build; warnings are advice.
import * as THREE from "three";
import { SHAPES } from "./shapes.js";
import { BONES, BONE, HOLDS } from "./skeleton.js";
import { CLIPS, solve } from "./clips.js";
import { FINISHES, expand, paletteOf, solidGeometry } from "./build.js";

const COMMON = new Set(["name", "note", "bone", "shape", "color", "pos", "rot", "mirror", "side", "copies"]);
const TOP = new Set(["name", "title", "concept", "palette", "omitFrame", "parts", "gear", "attack"]);
export const LIMITS = { triangles: 30000, solids: 260, headShare: [0.28, 0.46], reach: 75, clip: 3.5 };

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const vec = (n) => (v) => Array.isArray(v) && v.length === n && v.every(isNum);
const KIND = {
  num: [isNum, "a number"], vec3: [vec(3), "[x, y, z]"], vec2: [vec(2), "[x, z]"],
  axis: [(v) => ["x", "y", "z"].includes(v), '"x", "y" or "z"'],
  outline: [(v) => Array.isArray(v) && v.length >= 2 && v.every(vec(2)), "a list of [a, b] points"],
  path: [(v) => Array.isArray(v) && v.length >= 2 && v.every(vec(3)), "a list of 2+ [x, y, z] points"],
  rings: [(v) => Array.isArray(v) && v.length >= 2 && v.every((r) => isNum(r?.y) && r.w > 0 && r.d > 0), "2+ rings of {y, w, d, x?, z?, corner?} with w and d above 0"],
  inset: [(v) => v && typeof v === "object" && typeof v.color === "string", "{color, margin?, lift?, face?}"],
};
const near = (word, list) => {
  const dist = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } return d[b.length]; };
  const best = [...list].sort((a, b) => dist(String(word), a) - dist(String(word), b))[0];
  return best ? ` Did you mean "${best}"?` : "";
};

function schema(bp, err) {
  if (!bp || typeof bp !== "object") return err("The blueprint must be a JSON object.");
  for (const k of Object.keys(bp)) if (!TOP.has(k)) err(`Unknown top-level key "${k}".${near(k, TOP)}`);
  if (!/^[a-z][a-z0-9-]*$/.test(bp.name ?? "")) err('"name" must be lower-case letters, digits and dashes.');
  if (!Array.isArray(bp.parts) || !bp.parts.length) err('"parts" must be a non-empty list.');
  for (const [k, v] of Object.entries(bp.palette ?? {})) {
    const c = typeof v === "string" ? v : v?.color;
    if (!/^#[0-9a-f]{6}$/i.test(c ?? "")) err(`palette.${k}: colour must look like "#a1b2c3".`);
    if (v?.finish && !FINISHES[v.finish]) err(`palette.${k}: unknown finish "${v.finish}". Use ${Object.keys(FINISHES).join(", ")}.`);
  }
  const colors = new Set(Object.keys(paletteOf(bp))), bones = new Set(BONES.map((b) => b.name));
  const part = (p, at, inGear) => {
    const id = `${at}${p?.name ? ` "${p.name}"` : ""}`;
    const def = SHAPES[p?.shape];
    if (!def) return err(`${id}: unknown shape "${p?.shape}". Use ${Object.keys(SHAPES).join(", ")}.`);
    if (inGear) { if (p.bone) err(`${id}: gear parts take no "bone"; the gear has one.`); }
    else if (!bones.has(p.bone)) err(`${id}: unknown bone "${p.bone}".${near(p.bone, bones)}`);
    if (!colors.has(p.color)) err(`${id}: colour "${p.color}" is not in the palette (${[...colors].join(", ")}).`);
    if (p.inset && !colors.has(p.inset.color)) err(`${id}: inset colour "${p.inset.color}" is not in the palette.`);
    for (const k of Object.keys(p)) if (!COMMON.has(k) && !def[k]) err(`${id}: "${k}" means nothing on a ${p.shape}.${near(k, [...Object.keys(def), ...COMMON])}`);
    for (const [k, [kind, need]] of Object.entries(def)) {
      if (p[k] === undefined) { if (need) err(`${id}: ${p.shape} needs "${k}": ${KIND[kind][1]}.`); }
      else if (!KIND[kind][0](p[k])) err(`${id}: "${k}" must be ${KIND[kind][1]}.`);
    }
    for (const k of ["pos", "rot"]) if (p[k] !== undefined && !KIND.vec3[0](p[k])) err(`${id}: "${k}" must be [x, y, z].`);
    if (p.shape === "plate" && KIND.outline[0](p.outline) && p.outline.length < 3) err(`${id}: an outline needs 3+ points.`);
    if (p.shape === "box" && KIND.vec3[0](p.size) && Math.min(...p.size) <= 0) err(`${id}: sizes must be above 0.`);
    if (p.copies && !(Number.isInteger(p.copies.n) && p.copies.n >= 1 && p.copies.n <= 24)) err(`${id}: copies.n must be 1 to 24.`);
  };
  (Array.isArray(bp.parts) ? bp.parts : []).forEach((p, i) => part(p, `parts[${i}]`));
  (bp.gear ?? []).forEach((g, i) => {
    const h = HOLDS[g.hold];
    if (!g.name) err(`gear[${i}] needs a "name".`);
    if (!h) return err(`gear[${i}]: unknown hold "${g.hold}". Use ${Object.keys(HOLDS).join(", ")}.`);
    if (!h[g.bone]) err(`gear[${i}] "${g.name}": a ${g.hold} goes on ${Object.keys(h).filter((k) => k !== "at").join(" or ")}, not "${g.bone}".`);
    if (!Array.isArray(g.parts) || !g.parts.length) err(`gear[${i}] "${g.name}" needs "parts".`); else g.parts.forEach((p, j) => part(p, `gear[${i}].parts[${j}]`, true));
  });
}

export function validate(bp, { motion = true } = {}) {
  const errors = [], warnings = [], err = (m) => errors.push(m), warn = (m) => warnings.push(m);
  schema(bp, err);
  if (errors.length) return { errors, warnings, report: null };

  const solids = [];
  let triangles = 0; const area = {};
  for (const s of expand(bp)) {
    try {
      const pts = [];
      for (const { geometry, color } of solidGeometry(s)) {
        const a = geometry.attributes.position.array;
        if (!a.length || a.some((v) => !Number.isFinite(v))) throw new Error("it came out empty or broken; check for crossing outlines or zero sizes");
        triangles += a.length / 9;
        if (!s.frame) { const k = areaOf(a); area[color] = (area[color] ?? 0) + k; }
        for (let i = 0; i < a.length; i += 3) pts.push(new THREE.Vector3(a[i], a[i + 1], a[i + 2]));
      }
      const uniq = dedupe(pts), at = new THREE.Vector3(...BONE[s.bone].world);
      solids.push({ ...s, pts: uniq, rest: new THREE.Box3().setFromPoints(uniq).translate(at) });
    } catch (e) { err(`"${s.id}": ${e.message}.`); }
  }
  if (errors.length) return { errors, warnings, report: null };

  const own = solids.filter((s) => !s.frame), body = own.filter((s) => !s.gear);
  const all = own.reduce((b, s) => b.union(s.rest), new THREE.Box3()), bodyBox = body.reduce((b, s) => b.union(s.rest), new THREE.Box3());

  // Feet on the floor.
  const sole = Math.min(...body.filter((s) => s.bone.startsWith("foot")).map((s) => s.rest.min.y), Infinity);
  if (sole === Infinity) warn("No armour on foot.L: SD mechs need big feet to stand on.");
  else if (sole < -0.4) warn(`The feet go ${(-sole).toFixed(1)}u below the floor. The sole must be at foot-local y = ${-BONE["foot.L"].world[1]}.`);
  else if (sole > 0.6) warn(`The feet hover ${sole.toFixed(1)}u above the floor. The sole must be at foot-local y = ${-BONE["foot.L"].world[1]}.`);
  for (const s of body) if (/Leg|skirt/.test(s.bone) && s.rest.min.y < -0.4) warn(`"${s.id}" goes through the floor at rest.`);

  // Super-deformed proportions: the head's solid mass, not its antennae.
  const heads = body.filter((s) => s.bone === "head"), mass = heads.filter((s) => { const z = s.rest.getSize(new THREE.Vector3()); return Math.min(z.x, z.y, z.z) > 7; });
  const headBox = mass.reduce((b, s) => b.union(s.rest), new THREE.Box3());
  const share = mass.length ? (headBox.max.y - headBox.min.y) / headBox.max.y : 0;
  if (!mass.length) warn("The head has no solid armour (nothing thicker than 7u).");
  else if (share < LIMITS.headShare[0]) warn(`The head is ${(share * 100) | 0}% of the height; SD wants ${LIMITS.headShare[0] * 100}-${LIMITS.headShare[1] * 100}%. Make it bigger.`);
  else if (share > LIMITS.headShare[1]) warn(`The head is ${(share * 100) | 0}% of the height; above ${LIMITS.headShare[1] * 100}% it swallows the body.`);

  // Nothing may hang in the air: walk from the frame through touching boxes on the same bone.
  for (const bone of new Set(own.map((s) => s.bone))) {
    const here = solids.filter((s) => s.bone === bone), seen = new Set(here.filter((s) => s.frame));
    if (/^(skirt|shoulder|shield)/.test(bone)) { // no frame piece here, so start from the solid nearest the joint
      const j = new THREE.Vector3(...BONE[bone].world); const first = [...here].sort((a, b) => a.rest.distanceToPoint(j) - b.rest.distanceToPoint(j))[0];
      if (first) { seen.add(first); const d = first.rest.distanceToPoint(j); if (d > 7) warn(`"${first.id}" starts ${d.toFixed(1)}u from its joint (${bone}), so it will look detached.`); }
    }
    for (let grew = true; grew;) { grew = false; for (const s of here) if (!seen.has(s) && [...seen].some((o) => o.rest.clone().expandByScalar(0.3).intersectsBox(s.rest))) { seen.add(s); grew = true; } }
    for (const s of here) if (!seen.has(s) && !s.mirrored) warn(`"${s.id}" on ${bone} touches nothing: it floats. Move it in or add a mount.`);
  }

  for (const s of own) { const far = Math.max(Math.abs(s.rest.min.x), Math.abs(s.rest.max.x), Math.abs(s.rest.min.z), Math.abs(s.rest.max.z)); if (far > LIMITS.reach && !s.gear) warn(`"${s.id}" reaches ${far.toFixed(0)}u from the middle; past ${LIMITS.reach}u it will not fit the camera or a game's hitbox.`); }
  if (triangles > LIMITS.triangles) warn(`${triangles} triangles; the budget is ${LIMITS.triangles}. Lower "sides" or the number of copies.`);
  if (solids.length > LIMITS.solids) warn(`${solids.length} solids; the budget is ${LIMITS.solids}.`);
  const missing = ["head", "chest", "shoulder.L", "foreArm.L", "upperLeg.L", "lowerLeg.L", "foot.L", "skirtF.L", "back"].filter((b) => !body.some((s) => s.bone === b));
  if (missing.length) warn(`Bare frame shows at: ${missing.join(", ")}.`);
  const total = Object.values(area).reduce((a, b) => a + b, 0), mixOf = Object.entries(area).map(([k, v]) => [k, Math.round((v / total) * 100)]).sort((a, b) => b[1] - a[1]);
  if (mixOf[0]?.[1] > 80) warn(`"${mixOf[0][0]}" covers ${mixOf[0][1]}% of the armour: it will read as one lump. Aim near 60 / 25 / 10 / 5.`);

  const clashes = motion ? clashIn(solids) : [];
  for (const c of clashes.slice(0, 8)) warn(`In "${c.clip}" at ${c.time.toFixed(2)}s, "${c.a}" cuts ${c.depth.toFixed(1)}u into "${c.b}". Trim or move the smaller one.`);
  if (clashes.length > 8) warn(`...and ${clashes.length - 8} more pairs clash in motion.`);

  const size = all.getSize(new THREE.Vector3()), bs = bodyBox.getSize(new THREE.Vector3());
  return { errors, warnings, report: { solids: own.length, triangles, headShare: +share.toFixed(2), bodySize: bs.toArray().map(Math.round), sizeWithGear: size.toArray().map(Math.round), colorMix: Object.fromEntries(mixOf) } };
}

const areaOf = (s) => { let t = 0; for (let i = 0; i < s.length; i += 9) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = s.slice(i, i + 9); const u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az]; t += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return t; };
const dedupe = (pts) => [...new Map(pts.map((p) => [`${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`, p])).values()];

// --- clash test -----------------------------------------------------------------------------------
// Which groups of bones should stay out of each other. Neighbours share a joint and may overlap.
const GROUP = (b) => (b.startsWith("shield") || b.startsWith("hand") || b.startsWith("foreArm") ? "arm" + b.slice(-1) : b.startsWith("shoulder") ? "shoulder" + b.slice(-1) : /^(lowerLeg|foot)/.test(b) ? "leg" + b.slice(-1) : b === "head" ? "head" : b.startsWith("wing") || b === "back" ? "back" : b === "chest" ? "chest" : null);
const PAIRS = [["head", "shoulderL"], ["head", "shoulderR"], ["head", "armL"], ["head", "armR"], ["head", "back"], ["legL", "legR"], ["armL", "legL"], ["armR", "legR"], ["armL", "legR"], ["armR", "legL"], ["armL", "chest"], ["armR", "chest"], ["armL", "armR"]];
const FLOOR = new Set(["idle", "walk", "run", "shoot", "guard", "slash"]);

function clashIn(solids) {
  const worst = new Map(), groups = {};
  for (const s of solids) { const g = GROUP(s.bone); if (g && !s.frame) (groups[g] ??= []).push(s); }
  const note = (clip, time, a, b, depth) => { const k = a + "|" + b, w = worst.get(k); if (!w || depth > w.depth) worst.set(k, { clip, time, a, b, depth }); };
  // A gun is never swung and a blade is never aimed, so do not judge them on it.
  const unused = { gun: "slash", blade: "shoot" };
  for (const [clip, c] of Object.entries(CLIPS)) for (let i = 0; i < 8; i++) {
    const time = (c.time * i) / (c.loop ? 8 : 7), m = worldMatrices(c.pose(time));
    const live = new Map(solids.map((s) => [s, null]));
    const get = (s) => { let w = live.get(s); if (!w) { const M = m[s.bone]; const pts = s.pts.map((p) => p.clone().applyMatrix4(M)); w = { pts, box: new THREE.Box3().setFromPoints(pts), axes: axesOf(M) }; live.set(s, w); } return w; };
    for (const [ga, gb] of PAIRS) for (const a of groups[ga] ?? []) for (const b of groups[gb] ?? []) {
      if (unused[a.hold] === clip || unused[b.hold] === clip) continue;
      const A = get(a), B = get(b); if (!A.box.intersectsBox(B.box)) continue;
      const d = overlap(A, B); if (d > LIMITS.clip) note(clip, time, a.id, b.id, d);
    }
    if (FLOOR.has(clip)) for (const s of solids) if (s.gear && unused[s.hold] !== clip) { const y = get(s).box.min.y; if (y < -2.5) note(clip, time, s.id, "the floor", -y); }
  }
  // One line per thing that is in the way, not one per pair.
  const seen = new Set();
  return [...worst.values()].sort((a, b) => b.depth - a.depth).filter((w) => { const k = [w.a, w.b].map((s) => s.replace(/[#'].*/, "")).join("|"); if (seen.has(k)) return false; seen.add(k); return true; });
}
const axesOf = (M) => { const e = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; M.extractBasis(...e); return e; };
// Least overlap along the 15 box axes, measured on the real corner points: how far one must move to be clear.
function overlap(A, B) {
  let least = Infinity; const axes = [...A.axes, ...B.axes];
  for (const a of A.axes) for (const b of B.axes) { const x = new THREE.Vector3().crossVectors(a, b); if (x.lengthSq() > 0.02) axes.push(x.normalize()); }
  for (const x of axes) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of A.pts) { const v = p.dot(x); if (v < a0) a0 = v; if (v > a1) a1 = v; }
    for (const p of B.pts) { const v = p.dot(x); if (v < b0) b0 = v; if (v > b1) b1 = v; }
    const d = Math.min(a1 - b0, b1 - a0); if (d <= 0) return 0; if (d < least) least = d;
  }
  return least;
}
/** World matrix of each bone (u) in a pose. */
export function worldMatrices(pose) {
  const { q, hipsAt } = solve(pose), m = {}, one = new THREE.Vector3(1, 1, 1);
  for (const b of BONES) { const l = new THREE.Matrix4().compose(b.name === "hips" ? hipsAt : new THREE.Vector3(...b.local), q[b.name], one); m[b.name] = b.parent ? m[b.parent].clone().multiply(l) : l; }
  return m;
}
