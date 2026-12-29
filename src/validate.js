// Everything a blueprint can get wrong, said in words an LLM can act on.
// Each check returns {errors, warnings, report}. Errors stop the build; warnings are advice.
//   validate(mech, {loadout, library, motion})   a mech as worn, with its modules and modes
//   validateModule(module)                       an add-on by itself: does it fit the slots it claims?
import * as THREE from "three";
import { SHAPES } from "./shapes.js";
import { BONES, BONE } from "./skeleton.js";
import { FINISHES, assemble, expand, paletteOf, solidGeometry, solidsOf } from "./build.js";
import { FORMS, clipsOf, modeAt, sample } from "./modes.js";
import { REGIONS, SIZES, SLOTS, SLOT_TYPES, mountOf, spread } from "./slots.js";

const COMMON = new Set(["name", "note", "bone", "shape", "color", "pos", "rot", "mirror", "side", "copies"]);
const TOP = new Set(["name", "title", "concept", "palette", "omitFrame", "theme", "slots", "mounts", "modes", "hp", "parts", "attack"]);
const MODULE = new Set(["name", "title", "concept", "fits", "size", "hold", "hp", "muzzles", "palette", "parts"]);
export const LIMITS = { triangles: 30000, solids: 260, headShare: [0.28, 0.45], reach: 75, clip: 3.5 };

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

const HEX = /^#[0-9a-f]{6}$/i;
function palette(p, err, adopt) {
  for (const [k, v] of Object.entries(p ?? {})) {
    const c = typeof v === "string" ? v : v?.color;
    if (!HEX.test(c ?? "") && !(adopt && ["@main", "@second", "@accent"].includes(c))) err(`palette.${k}: colour must look like "#a1b2c3"${adopt ? ' or be "@main", "@second" or "@accent" to take the mech\'s own' : ""}.`);
    if (v?.finish && !FINISHES[v.finish]) err(`palette.${k}: unknown finish "${v.finish}". Use ${Object.keys(FINISHES).join(", ")}.`);
  }
}
function basics(o, known, err) {
  if (!o || typeof o !== "object") return err("The file must hold one JSON object."), false;
  for (const k of Object.keys(o)) if (!known.has(k)) err(k === "gear" ? '"gear" is gone: put each weapon in modules/<name>.json and name it under "slots".' : `Unknown top-level key "${k}".${near(k, known)}`);
  if (!/^[a-z][a-z0-9-]*$/.test(o.name ?? "")) err('"name" must be lower-case letters, digits and dashes.');
  if (!Array.isArray(o.parts) || !o.parts.length) err('"parts" must be a non-empty list.');
  return true;
}
function partSchema(list, colors, inModule, err) {
  const bones = new Set(BONES.map((b) => b.name));
  (Array.isArray(list) ? list : []).forEach((p, i) => {
    const id = `parts[${i}]${p?.name ? ` "${p.name}"` : ""}`, def = SHAPES[p?.shape];
    if (!def) return err(`${id}: unknown shape "${p?.shape}". Use ${Object.keys(SHAPES).join(", ")}.`);
    if (inModule) { if (p.bone) err(`${id}: parts of a module take no "bone"; the slot decides.`); }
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
  });
}
const slotNames = [...Object.keys(SLOTS), ...Object.keys(SLOT_TYPES)], regionNames = [...Object.keys(REGIONS), "pauldron", "sleeve", "leg"];
function mechSchema(bp, err) {
  if (!basics(bp, TOP, err)) return;
  palette(bp.palette, err); partSchema(bp.parts, new Set(Object.keys(paletteOf(bp))), false, err);
  for (const k of Object.keys(bp.mounts ?? {})) if (!slotNames.includes(k)) err(`mounts: there is no slot "${k}".${near(k, slotNames)}`);
  for (const [k, v] of Object.entries(bp.theme ?? {})) if (!["main", "second", "accent"].includes(k) || !paletteOf(bp)[v]) err(`theme.${k}: use main, second and accent, each naming a palette colour.`);
  const bones = BONES.map((b) => b.name);
  for (const [name, m] of Object.entries(bp.modes ?? {})) {
    if (!/^[a-z]+$/.test(name)) err(`modes: "${name}" must be one lower-case word.`);
    if (m.base && !FORMS[m.base]) err(`modes.${name}: unknown base "${m.base}". Use ${Object.keys(FORMS).join(", ")}.`);
    for (const [b, d] of Object.entries(m.bones ?? {})) {
      const id = `modes.${name}.${b}`; if (!bones.includes(b)) { err(`${id}: unknown bone.${near(b, bones)}`); continue; }
      for (const k of Object.keys(d)) if (k === "scale") err(`${id}: bones never change size. A part that must hide has to fold or slide inside another.`); else if (!["pos", "rot", "when", "note"].includes(k)) err(`${id}: unknown key "${k}". Use pos, rot, when.`);
      for (const k of ["pos", "rot"]) if (d[k] && !KIND.vec3[0](d[k])) err(`${id}: "${k}" must be [x, y, z].`);
      if (d.when && !(KIND.vec2[0](d.when) && d.when[0] >= 0 && d.when[1] <= 1 && d.when[1] - d.when[0] >= 0.1)) err(`${id}: "when" must be [start, end] within 0 to 1, at least 0.1 apart.`);
    }
  }
}
/** Slots and regions of a mech plus loadout: do the names exist, does each module fit? */
function fitSchema(bp, loadout, library, err) {
  for (const [k, v] of Object.entries(loadout.regions ?? {})) { if (!regionNames.includes(k)) err(`regions: there is no "${k}".${near(k, regionNames)}`); if (v !== "none" && v !== bp.name && !library.mechs[v]) err(`regions.${k}: there is no mech "${v}".${near(v, Object.keys(library.mechs))}`); }
  for (const src of [bp.slots, loadout.slots]) for (const k of Object.keys(src ?? {})) if (!slotNames.includes(k)) err(`slots: there is no "${k}".${near(k, slotNames)}`);
  for (const [slot, name] of Object.entries({ ...spread(bp.slots, SLOTS), ...spread(loadout.slots, SLOTS) })) {
    if (!name || name === "none") continue;
    const m = library.modules[name], { type } = SLOTS[slot];
    if (!m) { err(`slots.${slot}: there is no module "${name}".${near(name, Object.keys(library.modules))}`); continue; }
    if (!m.fits.includes(type)) err(`slots.${slot}: "${name}" fits ${m.fits.join(", ")}, not ${type}.`);
    const under = Object.keys(REGIONS).find((r) => REGIONS[r].carries.includes(slot)), lender = spread(loadout.regions, REGIONS)[under], mount = mountOf(library.mechs[lender] ?? bp, slot);
    if (mount === false) err(`slots.${slot}: ${lender && lender !== "none" ? lender : bp.name} has no mount there.`);
    else if (mount?.max && SIZES.indexOf(m.size) > SIZES.indexOf(mount.max)) err(`slots.${slot}: "${name}" is size ${m.size}; this mount takes up to ${mount.max}.`);
  }
}

const boxOf = (pts) => new THREE.Box3().setFromPoints(pts);
function pointsOf(solid) {
  const pts = [], area = {}; let triangles = 0;
  for (const { geometry, color } of solidGeometry(solid)) {
    const a = geometry.attributes.position.array;
    if (!a.length || a.some((v) => !Number.isFinite(v))) throw new Error("it came out empty or broken; check for crossing outlines or zero sizes");
    triangles += a.length / 9; area[color] = (area[color] ?? 0) + areaOf(a);
    for (let i = 0; i < a.length; i += 3) pts.push(new THREE.Vector3(a[i], a[i + 1], a[i + 2]));
  }
  return { pts: dedupe(pts), area, triangles };
}
/** Solids that no chain of touching boxes ties to `seeds`: [{solid, gap}]. */
function floating(solids, seeds, box) {
  const seen = new Set(seeds);
  for (let grew = true; grew;) { grew = false; for (const s of solids) if (!seen.has(s) && [...seen].some((o) => box(o).clone().expandByScalar(0.3).intersectsBox(box(s)))) { seen.add(s); grew = true; } }
  const gap = (a, b) => Math.hypot(...["x", "y", "z"].map((k) => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])));
  return solids.filter((s) => !seen.has(s)).map((s) => ({ solid: s, gap: Math.min(...[...seen].map((o) => gap(box(o), box(s)))) }));
}

export function validateModule(m) {
  const errors = [], warnings = [], err = (t) => errors.push(t), warn = (t) => warnings.push(t);
  if (basics(m, MODULE, err)) {
    palette(m.palette, err, true); partSchema(m.parts, new Set(["frame", ...Object.keys(m.palette ?? {})]), true, err);
    if (!Array.isArray(m.fits) || !m.fits.length) err(`"fits" must list slot types: ${Object.keys(SLOT_TYPES).join(", ")}.`); else for (const f of m.fits) if (!SLOT_TYPES[f]) err(`fits: there is no slot type "${f}".${near(f, Object.keys(SLOT_TYPES))}`);
    if (!SIZES.includes(m.size)) err('"size" must be "S", "M" or "L".');
    if (m.fits?.includes("hand")) { if (!["gun", "blade"].includes(m.hold)) err('A hand module needs "hold": "gun" (barrel along the forearm) or "blade" (across the fist).'); if (m.fits.length > 1) err('A hand module fits only "hand": its space is turned differently from the others.'); }
    if (m.fits?.includes("arm") && m.fits.length > 1) err('An arm module fits only "arm": its space is turned differently from the others.');
    if (m.fits?.includes("drone") && m.fits.length > 1) err('A drone module fits only "drone": it has no plug.');
    for (const p of m.muzzles ?? []) if (!KIND.vec3[0](p)) err('"muzzles" must be a list of [x, y, z] points.');
  }
  if (errors.length) return { errors, warnings, report: null };
  const solids = []; let triangles = 0;
  for (const s of solidsOf({ kind: "module", slot: "crest", from: m.name, module: m, parts: m.parts, at: new THREE.Matrix4() })) try { const r = pointsOf(s); triangles += r.triangles; solids.push({ ...s, box: boxOf(r.pts) }); } catch (e) { err(`"${s.id}": ${e.message}.`); }
  if (errors.length) return { errors, warnings, report: null };
  const all = solids.reduce((b, s) => b.union(s.box), new THREE.Box3()), lo = all.min.toArray(), hi = all.max.toArray();
  for (const f of m.fits) {
    const out = (size) => { const [a, b] = SLOT_TYPES[f].box[size]; return ["x", "y", "z"].flatMap((k, i) => [lo[i] < a[i] - 0.05 && `${k} reaches ${lo[i].toFixed(1)}, limit ${a[i]}`, hi[i] > b[i] + 0.05 && `${k} reaches ${hi[i].toFixed(1)}, limit ${b[i]}`]).filter(Boolean); };
    const over = out(m.size), fit = SIZES.find((s) => !out(s).length);
    if (over.length) err(`Too big for a size ${m.size} ${f} slot: ${over.join("; ")}.${fit ? ` It would fit as size ${fit}.` : " It is too big for any size."}`);
    else if (fit !== m.size) warn(`On ${f} it would fit in size ${fit}. Use the room, or call it ${fit}.`);
  }
  const o = new THREE.Vector3(), first = [...solids].sort((a, b) => a.box.distanceToPoint(o) - b.box.distanceToPoint(o))[0], d = first.box.distanceToPoint(o);
  if (d > 1 && !m.fits.includes("drone")) warn(`Nothing is at the plug: the nearest solid, "${first.id}", is ${d.toFixed(1)}u from the origin. ${m.fits.includes("hand") ? "Put the grip there." : "Put a mounting foot there, from y = -1 up."}`);
  for (const { solid, gap } of floating(solids, [first], (s) => s.box)) if (!solid.mirrored) warn(`"${solid.id}" floats, ${gap.toFixed(1)}u from the nearest solid that is held.`);
  for (const p of m.muzzles ?? []) if (all.distanceToPoint(new THREE.Vector3(...p)) > 4) warn(`Muzzle [${p}] is ${all.distanceToPoint(new THREE.Vector3(...p)).toFixed(1)}u away from the module.`);
  if (triangles > 8000) warn(`${triangles} triangles; keep a module under 8000.`);
  return { errors, warnings, report: { solids: solids.length, triangles, min: lo.map((v) => +v.toFixed(1)), max: hi.map((v) => +v.toFixed(1)) } };
}

export function validate(bp, { motion = true, loadout = {}, library = { mechs: {}, modules: {} } } = {}) {
  const errors = [], warnings = [], err = (m) => errors.push(m), warn = (m) => warnings.push(m);
  mechSchema(bp, err); if (!errors.length) fitSchema(bp, loadout, library, err);
  if (errors.length) return { errors, warnings, report: null };

  const solids = [];
  let triangles = 0; const area = {};
  const assembly = assemble(bp, loadout, library);
  for (const s of expand(assembly)) {
    try {
      const r = pointsOf(s); triangles += r.triangles;
      if (!s.frame && !s.gear) for (const [k, v] of Object.entries(r.area)) area[k] = (area[k] ?? 0) + v;
      solids.push({ ...s, pts: r.pts, rest: boxOf(r.pts).translate(new THREE.Vector3(...BONE[s.bone].world)) });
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
  else if (share < LIMITS.headShare[0]) warn(`The head is ${(share * 100).toFixed(1)}% of the height; SD wants ${LIMITS.headShare[0] * 100}-${LIMITS.headShare[1] * 100}%. Make it bigger.`);
  else if (share > LIMITS.headShare[1]) warn(`The head is ${(share * 100).toFixed(1)}% of the height (chimneys and crests over 7u thick count); above ${LIMITS.headShare[1] * 100}% it swallows the body.`);

  // Nothing may hang in the air: walk from the frame through touching boxes on the same bone.
  for (const bone of new Set(own.map((s) => s.bone))) {
    const here = solids.filter((s) => s.bone === bone && !s.gear), seen = new Set(here.filter((s) => s.frame));
    if (!seen.size) { // no frame piece here, so start from the solid nearest the joint
      const j = new THREE.Vector3(...BONE[bone].world); const first = [...here].sort((a, b) => a.rest.distanceToPoint(j) - b.rest.distanceToPoint(j))[0];
      if (first) { seen.add(first); const d = first.rest.distanceToPoint(j); if (d > 7) warn(`"${first.id}" starts ${d.toFixed(1)}u from its joint (${bone}), so it will look detached.`); }
    }
    for (const { solid, gap } of floating(here.filter((s) => !s.gear), [...seen], (s) => s.rest)) if (!solid.mirrored) warn(`"${solid.id}" on ${bone} floats: ${gap.toFixed(1)}u from the nearest solid that is held. Move it in or add a mount.`);
  }

  for (const s of own) { const far = Math.max(Math.abs(s.rest.min.x), Math.abs(s.rest.max.x), Math.abs(s.rest.min.z), Math.abs(s.rest.max.z)); if (far > LIMITS.reach && !s.gear) warn(`"${s.id}" reaches ${far.toFixed(0)}u from the middle; past ${LIMITS.reach}u it will not fit the camera or a game's hitbox.`); }
  const budget = LIMITS.triangles + (loadout.base ? 12000 : 0); // a loadout may carry more
  if (triangles > budget) warn(`${triangles} triangles; the budget is ${budget}. Lower "sides" or the number of copies.`);
  if (solids.length > LIMITS.solids) warn(`${solids.length} solids; the budget is ${LIMITS.solids}.`);
  const missing = ["head", "chest", "shoulder.L", "foreArm.L", "upperLeg.L", "lowerLeg.L", "foot.L", "skirtF.L", "back"].filter((b) => !body.some((s) => s.bone === b));
  if (missing.length) warn(`Bare frame shows at: ${missing.join(", ")}.`);
  const total = Object.values(area).reduce((a, b) => a + b, 0), mixOf = Object.entries(area).map(([k, v]) => [k, Math.round((v / total) * 100)]).sort((a, b) => b[1] - a[1]);
  if (mixOf[0]?.[1] > 80) warn(`"${mixOf[0][0]}" covers ${mixOf[0][1]}% of the armour: it will read as one lump. Aim near 60 / 25 / 10 / 5.`);

  const clashes = motion ? clashIn(solids, bp) : [];
  for (const c of clashes.slice(0, 8)) warn(`In "${c.clip}" at ${c.time.toFixed(2)}s, "${c.a}" cuts ${c.depth.toFixed(1)}u into "${c.b}".${c.way ? ` Moving it ${c.way} on its bone, or trimming that side, clears it.` : ""}`);
  if (clashes.length > 8) warn(`...and ${clashes.length - 8} more pairs clash in motion.`);

  const modes = {};
  for (const [name, mode] of Object.entries(bp.modes ?? {})) modes[name] = checkMode(name, mode, solids, warn, assembly.holds);

  const size = all.getSize(new THREE.Vector3()), bs = bodyBox.getSize(new THREE.Vector3());
  return { errors, warnings, report: { solids: own.length, triangles, headShare: +share.toFixed(2), bodySize: bs.toArray().map(Math.round), sizeWithGear: size.toArray().map(Math.round), colorMix: Object.fromEntries(mixOf), ...(bp.modes && { modes }) } };
}

const areaOf = (s) => { let t = 0; for (let i = 0; i < s.length; i += 9) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = s.slice(i, i + 9); const u = [bx - ax, by - ay, bz - az], v = [cx - ax, cy - ay, cz - az]; t += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return t; };
const dedupe = (pts) => [...new Map(pts.map((p) => [`${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`, p])).values()];

// --- clash test -----------------------------------------------------------------------------------
// Which groups of bones should stay out of each other. Neighbours share a joint and may overlap.
const GROUP = (b) => (b.startsWith("shield") || b.startsWith("hand") || b.startsWith("foreArm") ? "arm" + b.slice(-1) : b.startsWith("shoulder") ? "shoulder" + b.slice(-1) : /^(lowerLeg|foot)/.test(b) ? "leg" + b.slice(-1) : b === "head" ? "head" : b.startsWith("wing") || b === "back" ? "back" : b === "chest" ? "chest" : /^(hips|skirt)/.test(b) ? "waist" : b.startsWith("upperLeg") ? "leg" + b.slice(-1) : null);
const PAIRS = [["head", "shoulderL"], ["head", "shoulderR"], ["head", "armL"], ["head", "armR"], ["head", "back"], ["legL", "legR"], ["armL", "legL"], ["armR", "legR"], ["armL", "legR"], ["armR", "legL"], ["armL", "chest"], ["armR", "chest"], ["armL", "armR"], ["armL", "back"], ["armR", "back"], ["legL", "back"], ["legR", "back"], ["armL", "waist"], ["armR", "waist"], ["shoulderL", "back"], ["shoulderR", "back"], ["head", "chest"]];
const HOVER = new Set(["jump"]); // the only shared clip that leaves the floor on purpose, apart from modes

/** Samples every shared clip (8 moments each). Modes are judged by checkMode. */
function clashIn(solids, bp) {
  const worst = new Map(), groups = {};
  for (const s of solids) { const g = GROUP(s.bone); if (g && !s.frame) (groups[g] ??= []).push(s); }
  const note = (clip, time, a, b, depth, way) => { const k = a + "|" + b, w = worst.get(k); if (!w || depth > w.depth) worst.set(k, { clip, time, a, b, depth, way }); };
  // A gun is never swung and a blade is never aimed, so do not judge them on it.
  const unused = { gun: "slash", blade: "shoot" };
  // What already overlaps at rest is built that way (a strap in a gauntlet, a collar under a chin).
  const atRest = new Map(), M0 = worldMatrices({ q: Object.fromEntries(BONES.map((b) => [b.name, new THREE.Quaternion()])), at: {} });
  const place = (s, M) => { const pts = s.pts.map((p) => p.clone().applyMatrix4(M)); return { pts, box: boxOf(pts), axes: axesOf(M) }; };
  const restDepth = (a, b) => { const k = a.id + "|" + b.id; if (!atRest.has(k)) atRest.set(k, overlap(place(a, M0[a.bone]), place(b, M0[b.bone])).depth); return atRest.get(k); };
  for (const [clip, c] of Object.entries(clipsOf())) for (let i = 0; i < 8; i++) {
    const time = (c.time * i) / (c.loop ? 8 : 7), m = worldMatrices(sample(c, time));
    const live = new Map(solids.map((s) => [s, null]));
    const get = (s) => { let w = live.get(s); if (!w) live.set(s, (w = place(s, m[s.bone]))); return w; };
    for (const [ga, gb] of PAIRS) for (const a of groups[ga] ?? []) for (const b of groups[gb] ?? []) {
      if (unused[a.hold] === clip || unused[b.hold] === clip) continue;
      const A = get(a), B = get(b); if (!A.box.intersectsBox(B.box)) continue;
      const o = overlap(A, B); if (o.depth <= LIMITS.clip || o.depth - restDepth(a, b) <= LIMITS.clip * 0.7) continue;
      // Say which way to move the thing nearer the end of a limb, in its own bone's directions.
      const [x, y, flip] = a.gear || !b.gear ? [a, b, 1] : [b, a, -1]; note(clip, time, x.id, y.id, o.depth, wayOf(o.axis.clone().multiplyScalar(flip), m[x.bone]));
    }
    if (!HOVER.has(clip) || time < c.time * 0.25 || time > c.time * 0.75) for (const s of solids) if (s.gear && unused[s.hold] !== clip) { const y = get(s).box.min.y; if (y < -4) note(clip, time, s.id, "the floor", -y); }
  }
  // One line per thing that is in the way, not one per pair.
  const seen = new Set();
  return [...worst.values()].sort((a, b) => b.depth - a.depth).filter((w) => { const k = [w.a, w.b].map((s) => s.replace(/[#'].*/, "")).join("|"); if (seen.has(k)) return false; seen.add(k); return true; });
}
const axesOf = (M) => { const e = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; M.extractBasis(...e); return e; };
const wayOf = (v, M) => { const l = v.transformDirection(M.clone().invert()), k = ["x", "y", "z"].reduce((a, b) => (Math.abs(l[b]) > Math.abs(l[a]) ? b : a)); return `toward ${l[k] > 0 ? "+" : "-"}${k}`; };
// Least overlap along the 15 box axes, measured on the real corner points: how far, and which way, A must move to be clear.
function overlap(A, B) {
  let depth = Infinity, axis = null; const axes = [...A.axes, ...B.axes];
  for (const a of A.axes) for (const b of B.axes) { const x = new THREE.Vector3().crossVectors(a, b); if (x.lengthSq() > 0.02) axes.push(x.normalize()); }
  for (const x of axes) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of A.pts) { const v = p.dot(x); if (v < a0) a0 = v; if (v > a1) a1 = v; }
    for (const p of B.pts) { const v = p.dot(x); if (v < b0) b0 = v; if (v > b1) b1 = v; }
    const back = a1 - b0, on = b1 - a0, d = Math.min(back, on); if (d <= 0) return { depth: 0 };
    if (d < depth) { depth = d; axis = x.clone().multiplyScalar(on < back ? 1 : -1); }
  }
  return { depth, axis };
}
/** World matrix of each bone (u) from {q, at}. */
export function worldMatrices({ q, at }) {
  const m = {}, one = new THREE.Vector3(1, 1, 1);
  for (const b of BONES) { const l = new THREE.Matrix4().compose(at[b.name] ?? new THREE.Vector3(...b.local), q[b.name], one); m[b.name] = b.parent ? m[b.parent].clone().multiply(l) : l; }
  return m;
}

// --- transforming ---------------------------------------------------------------------------------
/** Does the folded mech read as the other thing? */
function checkMode(name, mode, solids, warn, holds) {
  const m = worldMatrices(modeAt(mode, 1, { holds })), say = (t) => warn(`Mode "${name}": ${t}`);
  const put = solids.map((s) => { const pts = s.pts.map((p) => p.clone().applyMatrix4(m[s.bone])); return { s, pts, box: boxOf(pts), axes: axesOf(m[s.bone]) }; });
  const all = put.reduce((b, p) => b.union(p.box), new THREE.Box3()), z = all.getSize(new THREE.Vector3());
  if (z.z < z.y * 1.6) say(`it is ${z.z.toFixed(0)}u long but ${z.y.toFixed(0)}u tall, so it still reads as a robot lying down. Flatten it: length should be 1.6 times the height or more.`);
  if (all.min.y < 1) say(`it touches the floor (lowest point ${all.min.y.toFixed(1)}u). Raise hips.pos y.`);

  // Look from dead ahead: what does the eye meet? A face there gives the trick away.
  const seen = {}, a = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, -1), hit = new THREE.Vector3(), N = 15; let hits = 0;
  const body = put.filter((p) => !p.s.gear), front = body.reduce((b, p) => b.union(p.box), new THREE.Box3());
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    a.set(-16 + (32 * (i + 0.5)) / N, front.min.y + ((front.max.y - front.min.y) * (j + 0.5)) / N, 300); const ray = new THREE.Ray(a, dir); let best = null, who = null;
    for (const p of body) { if (!ray.intersectBox(p.box, hit)) continue; if (best === null || hit.z > best) { best = hit.z; who = p.s; } }
    if (who) { hits++; seen[who.slot] = (seen[who.slot] ?? 0) + 1; }
  }
  const lead = Object.entries(seen).sort((x, y) => y[1] - x[1])[0]?.[0], want = mode.nose;
  if (!want && (seen.head ?? 0) / hits > 0.35) say(`the robot's head is ${Math.round((seen.head / hits) * 100)}% of the view from ahead. Slide a cowl over it (often "back" or "chest"), tuck it in, or say "nose": "head" if it is meant to be the figurehead.`);

  for (const p of put) if (p.s.gear && p.s.chunk.module.muzzles && !p.s.chunk.told) {
    p.s.chunk.told = true; const d = new THREE.Vector3(0, 0, 1).transformDirection(m[p.s.bone].clone().multiply(p.s.chunk.at));
    if (d.z < 0.7) say(`"${p.s.gear}" on ${p.s.slot} points ${Math.abs(d.y) > 0.7 ? (d.y > 0 ? "up" : "down") : d.z < -0.7 ? "backward" : "sideways"}; guns should face forward. Turn that bone in the mode.`);
  }
  for (const p of put) delete p.s.chunk.told;

  // Pieces may nest, but limbs must not end up inside each other.
  const by = {}; for (const p of put) { const g = GROUP(p.s.bone); if (g && !p.s.frame) (by[g] ??= []).push(p); }
  const worst = new Map();
  for (const [ga, gb] of PAIRS) if (ga !== "head") for (const A of by[ga] ?? []) for (const B of by[gb] ?? []) if (A.box.intersectsBox(B.box)) { const o = overlap(A, B); if (o.depth > 5) { const k = [A.s.id, B.s.id].map((t) => t.replace(/[#'].*/, "")).join("|"); if (!worst.has(k) || worst.get(k).depth < o.depth) worst.set(k, { a: A.s, b: B.s, depth: o.depth, way: wayOf(o.axis, m[A.s.bone]) }); } }
  for (const w of [...worst.values()].sort((x, y) => y.depth - x.depth).slice(0, 4)) say(`"${w.a.id}" ends ${w.depth.toFixed(1)}u inside "${w.b.id}". Slide ${w.a.bone} ${w.way}, or turn it away.`);
  return { size: z.toArray().map(Math.round), nose: want ?? lead };
}
