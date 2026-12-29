// Everything a blueprint can get wrong, said in words an LLM can act on.
// Each check returns {errors, warnings, report}. Errors stop the build; warnings are advice.
//   validate(mech, {loadout, library, motion})   a mech as worn, with its modules and modes
//   validateModule(module)                       an add-on by itself: does it fit the slots it claims?
import * as THREE from "three";
import { ConvexHull } from "three/examples/jsm/math/ConvexHull.js";
import { type Kind, SHAPES, floats } from "./shapes.ts";
import type { Bone, Library, Loadout, Mech, MeshPiece, Mode, Module, Paint, Part, RegionName, SlotName, Solid, Vec3 } from "./types.ts";
import { BONES, BONE } from "./skeleton.ts";
import { type Assembly, type Chunk, FINISHES, type Placed, assemble, expand, paletteOf, solidGeometry, solidsOf } from "./build.ts";
import { SPAN, type Second } from "./both.ts";
import { FORMS, type Holds, type Sample, bothOf, clipsOf, modeAt, sample, stowShare, worldMatrices } from "./modes.ts";
export { worldMatrices } from "./modes.ts";
import { LEAK, leaks } from "./leaks.ts";
import { REGIONS, REGION_OF, ROOMS, SIZES, SLOTS, SLOT_TYPES, mountOf, regionNames, regionUnder, slotNames, spread } from "./slots.ts";

const COMMON = new Set(["name", "note", "bone", "shape", "color", "pos", "rot", "mirror", "side", "copies", "tuck"]);
const TOP = new Set(["name", "title", "concept", "palette", "omitFrame", "theme", "slots", "mounts", "modes", "hp", "parts", "attack"]);
const MODULE = new Set(["name", "title", "concept", "fits", "size", "hold", "second", "hp", "muzzles", "palette", "parts"]);
export const LIMITS = { triangles: 30000, solids: 260, headShare: [0.28, 0.45], reach: 75, clip: 4, pass: 7, loose: 1.5, mesh: 4000 };

type Say = (text: string) => void;
type Box = THREE.Box3;
type V = THREE.Vector3;
interface Measured extends Placed {
  pts: V[];
  rest: Box;
}
interface Posed {
  pts: V[];
  box: Box;
  axes: V[];
}
export interface Result {
  errors: string[];
  warnings: string[];
  /** Not faults: things worth another look. */
  hints?: string[];
  report: Record<string, unknown> | null;
}
// The files were typed, but an LLM may hand us anything, so shapes of values are checked again here.
// biome-ignore lint: unknown input
type Any = any;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const vec = (n: number) => (v: unknown) => Array.isArray(v) && v.length === n && v.every(isNum);
const KIND: Record<Kind, [(v: Any) => boolean, string]> = {
  num: [isNum, "a number"],
  bool: [(v) => typeof v === "boolean", "true or false"],
  vec3: [vec(3), "[x, y, z]"],
  vec2: [vec(2), "[x, z]"],
  axis: [(v) => ["x", "y", "z"].includes(v), '"x", "y" or "z"'],
  outline: [(v) => Array.isArray(v) && v.length >= 2 && v.every(vec(2)), "a list of [a, b] points"],
  path: [(v) => Array.isArray(v) && v.length >= 2 && v.every(vec(3)), "a list of 2+ [x, y, z] points"],
  rings: [
    (v) => Array.isArray(v) && v.length >= 2 && v.every((r: Any) => isNum(r?.y) && r.w > 0 && r.d > 0),
    "2+ rings of {y, w, d, x?, z?, corner?} with w and d above 0",
  ],
  mesh: [
    (v) => Array.isArray(v) && v.length > 0 && v.every((m: Any) => m?.at?.length && m?.tri?.length),
    "what free() returns: mesh: free(geometry)",
  ],
  inset: [(v) => v && typeof v === "object" && typeof v.color === "string", "{color, margin?, lift?, face?}"],
};
const near = (word: unknown, list: Iterable<string>) => {
  const dist = (a: string, b: string) => {
    const d = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      let p = d[0]!;
      d[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const t = d[j]!;
        d[j] = Math.min(t + 1, d[j - 1]! + 1, p + (a[i - 1] !== b[j - 1] ? 1 : 0));
        p = t;
      }
    }
    return d[b.length]!;
  };
  const best = [...list].sort((a, b) => dist(String(word), a) - dist(String(word), b))[0];
  return best ? ` Did you mean "${best}"?` : "";
};

const HEX = /^#[0-9a-f]{6}$/i;
function palette(p: Record<string, Paint> | undefined, err: Say, adopt = false) {
  for (const [k, v] of Object.entries(p ?? {})) {
    const c = typeof v === "string" ? v : v?.color;
    if (!HEX.test(c ?? "") && !(adopt && ["@main", "@second", "@accent"].includes(c)))
      err(`palette.${k}: colour must look like "#a1b2c3"${adopt ? ' or be "@main", "@second" or "@accent" to take the mech\'s own' : ""}.`);
    if (typeof v === "object" && v.finish && !FINISHES[v.finish])
      err(`palette.${k}: unknown finish "${v.finish}". Use ${Object.keys(FINISHES).join(", ")}.`);
  }
}
function basics(o: Any, known: Set<string>, err: Say): boolean {
  if (!o || typeof o !== "object") {
    err("The file must export one definition: export default defineMech({ ... }).");
    return false;
  }
  for (const k of Object.keys(o)) if (!known.has(k)) err(`Unknown top-level key "${k}".${near(k, known)}`);
  if (!/^[a-z][a-z0-9-]*$/.test(o.name ?? "")) err('"name" must be lower-case letters, digits and dashes.');
  if (!Array.isArray(o.parts) || !o.parts.length) err('"parts" must be a non-empty list.');
  return true;
}
function partSchema(list: Any, colors: Set<string>, inModule: boolean, err: Say) {
  const bones = new Set<string>(BONES.map((b) => b.name).filter((b) => !/^(grip|tip)/.test(b)));
  (Array.isArray(list) ? list : []).forEach((p: Any, i: number) => {
    const id = `parts[${i}]${p?.name ? ` "${p.name}"` : ""}`,
      def = SHAPES[p?.shape as Part["shape"]];
    if (!p?.name) err(`${id}: every part needs a "name".`);
    if (!def) return err(`${id}: unknown shape "${p?.shape}". Use ${Object.keys(SHAPES).join(", ")}.`);
    if (inModule) {
      if (p.bone) err(`${id}: parts of a module take no "bone"; the slot decides.`);
    } else if (!bones.has(p.bone)) err(`${id}: unknown bone "${p.bone}".${near(p.bone, bones)}`);
    if (!colors.has(p.color)) err(`${id}: colour "${p.color}" is not in the palette (${[...colors].join(", ")}).`);
    if (p.inset && !colors.has(p.inset.color)) err(`${id}: inset colour "${p.inset.color}" is not in the palette.`);
    if (p.shape === "free" && KIND.mesh[0](p.mesh)) freeSchema(p.mesh, id, colors, err);
    for (const k of Object.keys(p))
      if (!COMMON.has(k) && !def[k]) err(`${id}: "${k}" means nothing on a ${p.shape}.${near(k, [...Object.keys(def), ...COMMON])}`);
    for (const [k, [kind, need]] of Object.entries(def)) {
      if (p[k] === undefined) {
        if (need) err(`${id}: ${p.shape} needs "${k}": ${KIND[kind][1]}.`);
      } else if (!KIND[kind][0](p[k])) err(`${id}: "${k}" must be ${KIND[kind][1]}.`);
    }
    for (const k of ["pos", "rot"]) if (p[k] !== undefined && !KIND.vec3[0](p[k])) err(`${id}: "${k}" must be [x, y, z].`);
    if (p.shape === "plate" && KIND.outline[0](p.outline) && p.outline.length < 3) err(`${id}: an outline needs 3+ points.`);
    if (p.shape === "box" && KIND.vec3[0](p.size) && Math.min(...p.size) <= 0) err(`${id}: sizes must be above 0.`);
    if (p.copies && !(Number.isInteger(p.copies.n) && p.copies.n >= 1 && p.copies.n <= 24)) err(`${id}: copies.n must be 1 to 24.`);
  });
}
/** A free mesh may look like anything; it must be a closed solid of a sane weight in colours that exist. */
function freeSchema(mesh: readonly MeshPiece[], id: string, colors: Set<string>, err: Say) {
  const n = mesh.reduce((t, m) => t + m.tri.length / 3, 0);
  if (n > LIMITS.mesh) err(`${id}: ${n} triangles in one free shape; ${LIMITS.mesh} is the limit. Use fewer segments, or fewer cuts.`);
  for (const m of mesh) {
    if (m.color?.[0] === "#") {
      const [hex, finish] = m.color.split("/") as [string, string?];
      if (!HEX.test(hex) || (finish !== undefined && !(finish in FINISHES)))
        err(`${id}: colour "${m.color}" must be a palette colour, "#d4af37", or "#d4af37/finish" with one of ${Object.keys(FINISHES).join(", ")}.`);
    } else if (m.color && !colors.has(m.color)) err(`${id}: colour "${m.color}" is not in the palette (${[...colors].join(", ")}).`);
    if (n > LIMITS.mesh) continue;
    const { share, where } = leaks(m.at, m.tri);
    if (share > LEAK)
      err(
        `${id}: the mesh${m.color ? ` in "${m.color}"` : ""} is not closed (near [${where!.map((v) => v.toFixed(1)).join(", ")}] you can look into it from outside). Close its ends, or let solids overlap instead of sharing half a wall.`,
      );
  }
}
const slotWords: string[] = [...slotNames, ...Object.keys(SLOT_TYPES)],
  regionWords: string[] = [...regionNames, "pauldron", "sleeve", "leg"];
function mechSchema(bp: Mech, err: Say) {
  if (!basics(bp, TOP, err)) return;
  palette(bp.palette, err);
  partSchema(bp.parts, new Set(Object.keys(paletteOf(bp))), false, err);
  for (const k of Object.keys(bp.mounts ?? {})) if (!slotWords.includes(k)) err(`mounts: there is no slot "${k}".${near(k, slotWords)}`);
  for (const [k, v] of Object.entries(bp.theme ?? {}))
    if (!["main", "second", "accent"].includes(k) || !paletteOf(bp)[v]) err(`theme.${k}: use main, second and accent, each naming a palette colour.`);
  const bones: string[] = BONES.map((b) => b.name).filter((b) => !/^(grip|tip)/.test(b)); // a held weapon docks by itself
  for (const [name, m] of Object.entries(bp.modes ?? {})) {
    if (!/^[a-z]+$/.test(name)) err(`modes: "${name}" must be one lower-case word.`);
    if (m.base && !FORMS[m.base]) err(`modes.${name}: unknown base "${m.base}". Use ${Object.keys(FORMS).join(", ")}.`);
    for (const [b, d] of Object.entries(m.bones ?? {})) {
      const id = `modes.${name}.${b}`;
      if (!bones.includes(b)) {
        err(`${id}: unknown bone.${near(b, bones)}`);
        continue;
      }
      for (const k of Object.keys(d))
        if (k === "scale") err(`${id}: bones never change size. A part that must hide has to fold or slide inside another.`);
        else if (!["pos", "rot", "when", "via", "note"].includes(k)) err(`${id}: unknown key "${k}". Use pos, rot, when, via.`);
      for (const k of ["pos", "rot"] as const) if (d.via?.[k] && !KIND.vec3[0](d.via[k])) err(`${id}: "via.${k}" must be [x, y, z].`);
      for (const k of ["pos", "rot"] as const) if (d[k] && !KIND.vec3[0](d[k])) err(`${id}: "${k}" must be [x, y, z].`);
      if (d.when && !(KIND.vec2[0](d.when) && d.when[0] >= 0 && d.when[1] <= 1 && d.when[1] - d.when[0] >= 0.1))
        err(`${id}: "when" must be [start, end] within 0 to 1, at least 0.1 apart.`);
    }
  }
}
/** Slots and regions of a mech plus loadout: do the names exist, does each module fit? */
function fitSchema(bp: Mech, loadout: Partial<Loadout>, library: Library, err: Say) {
  for (const [k, v] of Object.entries(loadout.regions ?? {})) {
    if (!regionWords.includes(k)) err(`regions: there is no "${k}".${near(k, regionWords)}`);
    if (v !== "none" && v !== bp.name && !library.mechs[v]) err(`regions.${k}: there is no mech "${v}".${near(v, Object.keys(library.mechs))}`);
  }
  for (const src of [bp.slots, loadout.slots])
    for (const k of Object.keys(src ?? {})) if (!slotWords.includes(k)) err(`slots: there is no "${k}".${near(k, slotWords)}`);
  for (const [slot, name] of Object.entries({ ...spread(bp.slots, SLOTS), ...spread(loadout.slots, SLOTS) }) as [SlotName, string][]) {
    if (!name || name === "none") continue;
    const m = library.modules[name],
      { type } = SLOTS[slot];
    if (!m) {
      err(`slots.${slot}: there is no module "${name}".${near(name, Object.keys(library.modules))}`);
      continue;
    }
    if (!m.fits.includes(type)) err(`slots.${slot}: "${name}" fits ${m.fits.join(", ")}, not ${type}.`);
    const under = regionUnder(slot),
      lender = under && spread<RegionName, string>(loadout.regions, REGIONS)[under],
      mount = mountOf((lender && library.mechs[lender]) || bp, slot);
    if (mount && type === "hand" && (mount.pos || mount.rot))
      err(`mounts.${slot}: a fist cannot be moved or turned. Turn the parts of "${name}" instead.`);
    if (mount === false) err(`slots.${slot}: ${lender && lender !== "none" ? lender : bp.name} has no mount there.`);
    else if (mount?.max && SIZES.indexOf(m.size) > SIZES.indexOf(mount.max))
      err(`slots.${slot}: "${name}" is size ${m.size}; this mount takes up to ${mount.max}.`);
  }
}

const boxOf = (pts: V[]) => new THREE.Box3().setFromPoints(pts);
function pointsOf(solid: Placed) {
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
/** Solids that no chain of touching boxes ties to `seeds`: [{solid, gap}]. */
function floating<T extends Placed>(solids: T[], seeds: T[], box: (s: T) => Box): { solid: T; gap: number; from: string }[] {
  const seen = new Set(seeds);
  for (let grew = true; grew;) {
    grew = false;
    for (const s of solids)
      if (!seen.has(s) && [...seen].some((o) => box(o).clone().expandByScalar(0.3).intersectsBox(box(s)))) {
        seen.add(s);
        grew = true;
      }
  }
  return solids
    .filter((s) => !seen.has(s))
    .map((s) => {
      const [gap, o] = [...seen].map((x): [number, T] => [gapOf(box(x), box(s)), x]).sort((a, b) => a[0] - b[0])[0]!;
      return { solid: s, gap, from: o.id };
    });
}
/**
 * How much of a solid can be seen, 0 to 1: points spread over its faces, minus those inside another solid.
 * A dark visor sunk a little too deep into a helmet passes every other test and shows nothing.
 */
function shown(s: Placed, others: { tris: Float32Array | number[]; box: Box }[]): number {
  const pts: [V, number][] = [];
  for (const { geometry } of solidGeometry(s)) {
    const t = floats(geometry);
    for (let i = 0; i < t.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3(t[i + k], t[i + k + 1], t[i + k + 2])) as [V, V, V],
        size = areaOf([...t.slice(i, i + 9)]),
        n = Math.min(6, Math.max(1, Math.ceil(Math.sqrt(size) / 2)));
      for (let u = 0; u < n; u++)
        for (let v = 0; v < n - u; v++) {
          const x = (u + 1 / 3) / n,
            y = (v + 1 / 3) / n;
          pts.push([
            a
              .clone()
              .multiplyScalar(1 - x - y)
              .addScaledVector(b, x)
              .addScaledVector(c, y),
            size / ((n * (n + 1)) / 2),
          ]);
        }
    }
  }
  while (pts.length > 700) for (let i = pts.length - 1; i >= 0; i -= 2) pts.splice(i, 1); // enough for a share
  const way = new THREE.Vector3(0.31, 0.83, 0.46).normalize(), // any direction no face is likely to lie along
    [a, b, c, at] = [0, 0, 0, 0].map(() => new THREE.Vector3()) as [V, V, V, V];
  const inside = (p: V, o: { tris: Float32Array | number[]; box: Box }) => {
    if (!o.box.containsPoint(p)) return false;
    const ray = new THREE.Ray(p, way);
    let hits = 0;
    for (let i = 0; i < o.tris.length; i += 9)
      if (ray.intersectTriangle(a.fromArray(o.tris, i), b.fromArray(o.tris, i + 3), c.fromArray(o.tris, i + 6), false, at)) hits++;
    return hits % 2 === 1;
  };
  let all = 0,
    open = 0;
  for (const [p, w] of pts) {
    all += w;
    if (!others.some((o) => inside(p, o))) open += w;
  }
  return all ? open / all : 1;
}

/** Is there a bar to hold where the second fist closes, is it thin enough, and do both arms reach in every clip? */
function checkSecond(m: Module, { at, along = "z" }: Second, solids: { id: string; box: Box }[], warn: Say) {
  const p = new THREE.Vector3(...at),
    near = [...solids].sort((a, b) => a.box.distanceToPoint(p) - b.box.distanceToPoint(p)),
    d = near[0]!.box.distanceToPoint(p);
  if (d > 0.5) warn(`Nothing to hold at "second": the nearest solid, "${near[0]!.id}", is ${d.toFixed(1)}u away. Put a bar about 3u thick there.`);
  const [u, v] = (["x", "y", "z"] as const).filter((k) => k !== along) as ["x" | "y", "y" | "z"];
  for (const s of near.filter((x) => x.box.containsPoint(p))) {
    const w = s.box.getSize(new THREE.Vector3());
    if (Math.min(w[u], w[v]) > 6.5)
      warn(`"${s.id}" is ${Math.min(w[u], w[v]).toFixed(1)}u thick where the second fist closes; a fist is 6.5u. Slim it there, or move "second".`);
  }
  const holds: Holds = { "hand.R": { hold: m.hold!, second: { at, along } } };
  let worst = { miss: 1, clip: "" };
  for (const [clip, c] of Object.entries(clipsOf(null, holds)))
    if (clip !== UNUSED[m.hold!])
      for (let i = 0; i <= 12; i++) {
        const miss = sample(c, (c.time * i) / 12).miss ?? 0;
        if (miss > worst.miss) worst = { miss, clip };
      }
  if (worst.clip)
    warn(
      `In "${worst.clip}" a hand falls ${worst.miss.toFixed(1)}u short of the weapon. Bring "second" nearer to the grip and to the weapon's middle line.`,
    );
}
export function validateModule(m: Module): Result {
  const errors: string[] = [],
    warnings: string[] = [],
    err: Say = (t) => errors.push(t),
    warn: Say = (t) => warnings.push(t);
  if (basics(m, MODULE, err)) {
    palette(m.palette, err, true);
    partSchema(m.parts, new Set(["frame", ...Object.keys(m.palette ?? {})]), true, err);
    if (!Array.isArray(m.fits) || !m.fits.length) err(`"fits" must list slot types: ${Object.keys(SLOT_TYPES).join(", ")}.`);
    else
      for (const f of m.fits as readonly string[])
        if (!(f in SLOT_TYPES)) err(`fits: there is no slot type "${f}".${near(f, Object.keys(SLOT_TYPES))}`);
    if (!SIZES.includes(m.size)) err('"size" must be "S", "M" or "L".');
    if (m.fits?.includes("hand")) {
      if (!["gun", "blade"].includes(m.hold ?? "")) err('A hand module needs "hold": "gun" (barrel along the forearm) or "blade" (across the fist).');
      if (m.fits.length > 1) err('A hand module fits only "hand": its space is turned differently from the others.');
    }
    if (m.fits?.includes("arm") && m.fits.length > 1) err('An arm module fits only "arm": its space is turned differently from the others.');
    if (m.fits?.includes("drone") && m.fits.length > 1) err('A drone module fits only "drone": it has no plug.');
    if (m.second !== undefined) {
      const { at, along } = m.second;
      if (!m.fits?.includes("hand")) err('"second" is for hand modules: it is where the other fist closes.');
      if (!at || !KIND.vec3[0](at)) err('"second" needs "at": [x, y, z], the middle of the other fist.');
      else {
        const d = Math.hypot(...at);
        if (d < SPAN[0] || d > SPAN[1])
          err(`The second hand is ${d.toFixed(1)}u from the grip; these arms can hold ${SPAN[0]} to ${SPAN[1]}u apart. Move "second.at".`);
      }
      if (along !== undefined && !["x", "y", "z"].includes(along)) err('"second.along" is the way the bar runs: "x", "y" or "z".');
    }
    for (const p of m.muzzles ?? []) if (!KIND.vec3[0](p)) err('"muzzles" must be a list of [x, y, z] points.');
  }
  if (errors.length) return { errors, warnings, report: null };
  const solids: (Placed & { box: Box })[] = [];
  let triangles = 0;
  for (const s of solidsOf({ kind: "module", slot: "crest", from: m.name, palette: {}, module: m, parts: m.parts, at: new THREE.Matrix4() }))
    try {
      const r = pointsOf(s);
      triangles += r.triangles;
      solids.push({ ...s, box: boxOf(r.pts) });
    } catch (e) {
      err(`"${s.id}": ${(e as Error).message}.`);
    }
  if (errors.length) return { errors, warnings, report: null };
  const all = solids.reduce((b, s) => b.union(s.box), new THREE.Box3()),
    lo = all.min.toArray(),
    hi = all.max.toArray();
  for (const f of m.fits) {
    const out = (size: Module["size"]) => {
      const [a, b] = SLOT_TYPES[f].box[size];
      return ["x", "y", "z"]
        .flatMap((k, i) => [
          lo[i]! < a[i]! - 0.05 && `${k} reaches ${lo[i]!.toFixed(1)}, limit ${a[i]}`,
          hi[i]! > b[i]! + 0.05 && `${k} reaches ${hi[i]!.toFixed(1)}, limit ${b[i]}`,
        ])
        .filter(Boolean);
    };
    const over = out(m.size),
      fit = SIZES.find((s) => !out(s).length);
    if (over.length)
      err(
        `Too big for a size ${m.size} ${f} slot: ${over.join("; ")}.${fit ? ` It would fit as size ${fit}.` : " L is the largest there is, so trim it by that much."}`,
      );
    else if (fit !== m.size) warn(`On ${f} it would fit in size ${fit}. Use the room, or call it ${fit}.`);
  }
  const o = new THREE.Vector3(),
    first = [...solids].sort((a, b) => a.box.distanceToPoint(o) - b.box.distanceToPoint(o))[0]!,
    d = first.box.distanceToPoint(o);
  if (d > 1 && !m.fits.includes("drone"))
    warn(
      `Nothing is at the plug: the nearest solid, "${first.id}", is ${d.toFixed(1)}u from the origin. ${m.fits.includes("hand") ? "Put the grip there." : "Put a mounting foot there, from y = -1 up."}`,
    );
  for (const { solid, gap, from } of floating(solids, [first], (s) => s.box))
    if (!solid.mirrored)
      warn(
        `"${solid.id}" floats ${gap.toFixed(1)}u from "${from}", the nearest solid that is held (held = a chain of touching solids back to the plug). Sink it 1u in.`,
      );
  if (m.hold === "gun" && hi[2]! > 39)
    warn(
      `The barrel ends at z = ${hi[2]!.toFixed(0)}. A gun in one hand points at the floor when the arm hangs and cuts it past z = 38; only blades may use the room beyond.`,
    );
  if (m.second) checkSecond(m, m.second, solids, warn);
  for (const p of m.muzzles ?? [])
    if (all.distanceToPoint(new THREE.Vector3(...p)) > 4)
      warn(`Muzzle [${p}] is ${all.distanceToPoint(new THREE.Vector3(...p)).toFixed(1)}u away from the module.`);
  if (triangles > 8000) warn(`${triangles} triangles; keep a module under 8000.`);
  return { errors, warnings, report: { solids: solids.length, triangles, min: lo.map((v) => +v.toFixed(1)), max: hi.map((v) => +v.toFixed(1)) } };
}

export interface Options {
  motion?: boolean;
  loadout?: Partial<Loadout>;
  library?: Library;
}
export function validate(bp: Mech, { motion = true, loadout = {}, library = { mechs: {}, modules: {} } }: Options = {}): Result {
  const errors: string[] = [],
    warnings: string[] = [],
    err: Say = (m) => errors.push(m),
    warn: Say = (m) => warnings.push(m);
  mechSchema(bp, err);
  if (!errors.length) fitSchema(bp, loadout, library, err);
  if (errors.length) return { errors, warnings, report: null };

  const solids: Measured[] = [];
  let triangles = 0;
  const area: Record<string, number> = {};
  const assembly = assemble(bp, loadout, library);
  for (const s of expand(assembly)) {
    try {
      const r = pointsOf(s);
      triangles += r.triangles;
      if (!s.frame && !s.gear) for (const [k, v] of Object.entries(r.area)) area[k] = (area[k] ?? 0) + v;
      solids.push({ ...s, pts: r.pts, rest: boxOf(r.pts).translate(new THREE.Vector3(...BONE[s.bone].world)) });
    } catch (e) {
      err(`"${s.id}": ${(e as Error).message}.`);
    }
  }
  if (errors.length) return { errors, warnings, report: null };

  const own = solids.filter((s) => !s.frame),
    body = own.filter((s) => !s.gear);
  const all = own.reduce((b, s) => b.union(s.rest), new THREE.Box3()),
    bodyBox = body.reduce((b, s) => b.union(s.rest), new THREE.Box3());

  // Feet on the floor.
  const sole = Math.min(...body.filter((s) => s.bone.startsWith("foot")).map((s) => s.rest.min.y), Infinity);
  if (sole === Infinity) warn("No armour on foot.L: SD mechs need big feet to stand on.");
  else if (sole < -0.4) warn(`The feet go ${(-sole).toFixed(1)}u below the floor. The sole must be at foot-local y = ${-BONE["foot.L"].world[1]}.`);
  else if (sole > 0.6) warn(`The feet hover ${sole.toFixed(1)}u above the floor. The sole must be at foot-local y = ${-BONE["foot.L"].world[1]}.`);
  for (const s of body) if (/Leg|skirt/.test(s.bone) && s.rest.min.y < -0.4) warn(`"${s.id}" goes through the floor at rest.`);

  // Super-deformed proportions: the head's solid mass, not its antennae.
  const heads = body.filter((s) => s.bone === "head"),
    mass = heads.filter((s) => {
      const z = s.rest.getSize(new THREE.Vector3());
      return Math.min(z.x, z.y, z.z) > 5;
    });
  const headBox = mass.reduce((b, s) => b.union(s.rest), new THREE.Box3());
  const share = mass.length ? (headBox.max.y - headBox.min.y) / headBox.max.y : 0;
  if (!mass.length) warn("The head has no solid armour (nothing thicker than 5u).");
  else if (share < LIMITS.headShare[0])
    warn(
      `The head is ${(share * 100).toFixed(1)}% of the height; SD wants 28-45%. Make it bigger. Only solids over 5u in width, height and depth count, from the lowest to the highest of them.`,
    );
  else if (share > LIMITS.headShare[1])
    warn(`The head is ${(share * 100).toFixed(1)}% of the height (chimneys and crests over 5u thick count); above 45% it swallows the body.`);

  // Nothing may hang in the air: walk from the frame through touching boxes on the same bone.
  for (const bone of new Set(own.map((s) => s.bone))) {
    const here = solids.filter((s) => s.bone === bone && !s.gear),
      seen = new Set(here.filter((s) => s.frame));
    if (!seen.size) {
      // no frame piece here, so start from the solid nearest the joint
      const j = new THREE.Vector3(...BONE[bone].world);
      const first = [...here].sort((a, b) => a.rest.distanceToPoint(j) - b.rest.distanceToPoint(j))[0];
      if (first) {
        seen.add(first);
        const d = first.rest.distanceToPoint(j);
        if (d > 7) warn(`"${first.id}" starts ${d.toFixed(1)}u from its joint (${bone}), so it will look detached.`);
      }
    }
    for (const { solid, gap, from } of floating(
      here.filter((s) => !s.gear),
      [...seen],
      (s) => s.rest,
    ))
      if (!solid.mirrored)
        warn(`"${solid.id}" on ${bone} floats ${gap.toFixed(1)}u from "${from}", the nearest solid that is held. Sink it 1u in, or add a mount.`);
  }

  // A free shape may be anything inside its bone's room.
  for (const s of body)
    if (s.part.shape === "free" && !s.mirrored) {
      const [lo, hi] = ROOMS[s.bone.split(".")[0]!]!,
        at = BONE[s.bone].world,
        right = s.bone.endsWith(".R"),
        over = (["x", "y", "z"] as const).flatMap((k, i) => {
          const [a, b] = right && k === "x" ? [-hi[0], -lo[0]] : [lo[i]!, hi[i]!],
            [p, q] = [s.rest.min[k] - at[i]!, s.rest.max[k] - at[i]!];
          return [p < a - 0.05 && `${k} reaches ${p.toFixed(1)}, limit ${a}`, q > b + 0.05 && `${k} reaches ${q.toFixed(1)}, limit ${b}`].filter(
            Boolean,
          );
        });
      if (over.length)
        err(`"${s.id}" leaves the room of a free shape on ${s.bone}: ${over.join("; ")}. Make it smaller, or hang the far part on another bone.`);
    }
  if (errors.length) return { errors, warnings, report: null };
  for (const s of own) {
    const far = Math.max(Math.abs(s.rest.min.x), Math.abs(s.rest.max.x), Math.abs(s.rest.min.z), Math.abs(s.rest.max.z));
    if (far > LIMITS.reach && !s.gear)
      warn(`"${s.id}" reaches ${far.toFixed(0)}u from the middle; past ${LIMITS.reach}u it will not fit the camera or a game's hitbox.`);
  }
  const budget = LIMITS.triangles + (loadout.base ? 12000 : 0); // a loadout may carry more
  if (triangles > budget) warn(`${triangles} triangles; the budget is ${budget}. Lower "sides" or the number of copies.`);
  if (solids.length > LIMITS.solids) warn(`${solids.length} solids; the budget is ${LIMITS.solids}.`);
  const missing = (["head", "chest", "shoulder.L", "foreArm.L", "upperLeg.L", "lowerLeg.L", "foot.L", "skirtF.L", "back"] as Bone[]).filter(
    (b) => !body.some((s) => s.bone === b) && spread<RegionName, string>(loadout.regions, REGIONS)[REGION_OF[b]!] !== "none",
  );
  if (missing.length) warn(`Bare frame shows at: ${missing.join(", ")}.`);
  const total = Object.values(area).reduce((a, b) => a + b, 0),
    mixOf = Object.entries(area)
      .map(([k, v]): [string, number] => [k, Math.round((v / total) * 100)])
      .sort((a, b) => b[1] - a[1]);
  if (mixOf[0] && mixOf[0][1] > 80)
    warn(`"${mixOf[0][0]}" covers ${mixOf[0][1]}% of the armour: it will read as one lump. Aim near 60 / 25 / 10 / 5.`);

  const clashes = motion ? clashIn(solids, assembly.holds) : [];
  for (const c of clashes.slice(0, 8))
    warn(
      `In "${c.clip}" at ${c.time.toFixed(2)}s, "${c.a}" cuts ${c.depth.toFixed(1)}u into "${c.b}".${c.way ? ` Up to ${LIMITS.clip}u is let pass, so ${(c.depth - LIMITS.clip + 0.1).toFixed(1)}u is enough: move "${c.a}" ${c.way} on its bone, or trim that side of it.` : ""}`,
    );
  if (clashes.length > 8) warn(`...and ${clashes.length - 8} more pairs clash in motion.`);

  const modes: Record<string, unknown> = {};
  for (const [name, mode] of Object.entries(bp.modes ?? {})) modes[name] = checkMode(name, mode, solids, warn, assembly.holds);

  const hints: string[] = [];
  if (!loadout.base) {
    const groups = new Map<Bone, (Measured & { tris: number[]; box: Box })[]>();
    for (const s of solids.filter((x) => !x.gear)) {
      const g = groups.get(s.bone) ?? [];
      g.push({ ...s, tris: solidGeometry(s).flatMap(({ geometry }) => [...floats(geometry)]), box: boxOf(s.pts) });
      groups.set(s.bone, g);
    }
    for (const g of groups.values())
      for (const s of g) {
        if (s.frame || s.mirrored || s.part.note) continue; // a note says it is meant
        const open = shown(
          s,
          g.filter((o) => o !== s),
        );
        if (open < 0.12)
          warn(
            `"${s.id}" is ${Math.round((1 - open) * 100)}% inside other solids, so it hardly shows. Move it 1-3u out of them or delete it; if it is meant, say why in its "note".`,
          );
      }
    // What the finished mechs here have. A count is no proof of beauty, but a head of six solids has never had a face.
    const FULL: [RegionName, number, string][] = [
      ["head", 11, "brow, dark recess, eyes, cheeks, jaw and one odd feature"],
      ["chest", 4, "collar, vents or an emblem over the core"],
      ["pack", 4, "nozzles, tanks, a spine: a game shows the back most"],
    ];
    // One free shape can say as much as several plain ones.
    const worth = (list: Measured[]) =>
      list.reduce((n, { part: p }) => n + (p.shape === "free" ? 1 + Math.min(6, p.mesh.reduce((t, m) => t + m.tri.length / 3, 0) / 90) : 1), 0);
    for (const [region, least, what] of FULL) {
      const n = worth(own.filter((s) => !s.gear && REGION_OF[s.bone] === region));
      if (n < least)
        // No count in the text: given a number, an agent adds small parts until it is met.
        hints.push(
          `The ${region} is plain next to the finished mechs. Put your picture beside kestrel's: which of these is missing or unclear: ${what}?`,
        );
    }
    const flat = worth(own.filter((s) => !s.gear && !s.bone.endsWith(".R")));
    if (flat < 45)
      hints.push(
        "The armour still reads as a sketch. Go back to pass 2: change the big shapes until the concept is clear, then the face, then detail. Rivets do not help.",
      );
  }

  const size = all.getSize(new THREE.Vector3()),
    bs = bodyBox.getSize(new THREE.Vector3());
  return {
    errors,
    warnings,
    hints,
    report: {
      solids: own.length,
      triangles,
      headShare: +share.toFixed(2),
      bodySize: bs.toArray().map(Math.round),
      sizeWithGear: size.toArray().map(Math.round),
      colorMix: Object.fromEntries(mixOf),
      ...handsOf(assembly),
      ...(bp.modes && { modes }),
    },
  };
}

/** For a weapon made for two hands: are both on it, and if not, what is in the way? */
function handsOf({ chunks, holds }: Assembly): { hands?: string } {
  if (bothOf(holds)) return { hands: "both" };
  const weapon = chunks.find((c) => c.module?.second && c.slot.startsWith("hand"));
  if (!weapon) return {};
  const other = weapon.slot.endsWith("L") ? "R" : "L",
    busy = chunks.find((c) => c.module && (c.slot === `hand.${other}` || c.slot === `arm.${other}`));
  return { hands: `one: ${busy?.slot} carries ${busy?.from}` };
}

const gapOf = (a: Box, b: Box) => Math.hypot(...(["x", "y", "z"] as const).map((k) => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])));
/** The gap between two solids along their own axes: tighter than boxes that stand upright in the world. */
function apart(A: Posed, B: Posed): number {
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

// --- clash test -----------------------------------------------------------------------------------
// Which groups of bones should stay out of each other. Neighbours share a joint and may overlap.
const GROUP = (b: string): string | null =>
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
const PAIRS: [string, string][] = [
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
const HOVER = new Set(["jump"]); // the only shared clip that leaves the floor on purpose, apart from modes

/** Samples every shared clip (8 moments each). Modes are judged by checkMode. */
interface Clash {
  clip: string;
  time: number;
  a: string;
  b: string;
  depth: number;
  way?: string;
}
/** A gun is never swung and a blade is never aimed, so do not judge them on it. */
const UNUSED: Record<string, string> = { gun: "slash", blade: "shoot" };
function clashIn(solids: Measured[], holds?: Holds): Clash[] {
  const worst = new Map<string, Clash>(),
    groups: Record<string, Measured[]> = {};
  for (const s of solids) {
    const g = GROUP(s.bone);
    if (g && !s.frame) (groups[g] ??= []).push(s);
  }
  const note = (clip: string, time: number, a: string, b: string, depth: number, way?: string) => {
    const k = a + "|" + b,
      w = worst.get(k);
    if (!w || depth > w.depth) worst.set(k, { clip, time, a, b, depth, way });
  };
  const unused = UNUSED;
  // What already overlaps at rest is built that way (a strap in a gauntlet, a collar under a chin).
  const atRest = new Map<string, number>(),
    M0 = worldMatrices({ q: Object.fromEntries(BONES.map((b) => [b.name, new THREE.Quaternion()])) as Sample["q"], at: {} });
  const place = (s: Measured, M: THREE.Matrix4): Posed => {
    const pts = s.pts.map((p) => p.clone().applyMatrix4(M));
    return { pts, box: boxOf(pts), axes: axesOf(M) };
  };
  const restDepth = (a: Measured, b: Measured): number => {
    const k = a.id + "|" + b.id;
    if (!atRest.has(k)) atRest.set(k, overlap(place(a, M0[a.bone]), place(b, M0[b.bone])).depth);
    return atRest.get(k)!;
  };
  for (const [clip, c] of Object.entries(clipsOf(null, holds)))
    for (let i = 0; i < 8; i++) {
      const time = (c.time * i) / (c.loop ? 8 : 7),
        m = worldMatrices(sample(c, time));
      const live = new Map<Measured, Posed>();
      const get = (s: Measured): Posed => {
        let w = live.get(s);
        if (!w) live.set(s, (w = place(s, m[s.bone])));
        return w;
      };
      for (const [ga, gb] of PAIRS)
        for (const a of groups[ga] ?? [])
          for (const b of groups[gb] ?? []) {
            if (unused[a.hold ?? ""] === clip || unused[b.hold ?? ""] === clip) continue;
            const A = get(a),
              B = get(b);
            if (!A.box.intersectsBox(B.box)) continue;
            const o = overlap(A, B);
            if (!o.axis || o.depth <= LIMITS.clip || o.depth - restDepth(a, b) <= LIMITS.clip * 0.7 || !meet(a, A, m[a.bone], b, B, m[b.bone]))
              continue;
            // Say which way to move the thing nearer the end of a limb, in its own bone's directions.
            const [x, y, flip] = a.gear || !b.gear ? [a, b, 1] : [b, a, -1];
            note(clip, time, x.id, y.id, o.depth, wayOf(o.axis.clone().multiplyScalar(flip), m[x.bone]));
          }
      if (!HOVER.has(clip) || time < c.time * 0.25 || time > c.time * 0.75)
        for (const s of solids)
          if (s.gear && unused[s.hold ?? ""] !== clip) {
            const y = get(s).box.min.y;
            if (y < -4) note(clip, time, s.id, "the floor", -y);
          }
    }
  // One line per thing that is in the way, not one per pair.
  const seen = new Set<string>();
  return [...worst.values()]
    .sort((a, b) => b.depth - a.depth)
    .filter((w) => {
      const k = [w.a, w.b].map((s) => s.replace(/[#'].*/, "")).join("|");
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}
const axesOf = (M: THREE.Matrix4): V[] => {
  const e: [V, V, V] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  M.extractBasis(...e);
  for (const v of e) v.normalize();
  return e;
};
const wayOf = (v: V, M: THREE.Matrix4) => {
  const l = v.transformDirection(M.clone().invert()),
    k = (["x", "y", "z"] as const).reduce((a, b) => (Math.abs(l[b]) > Math.abs(l[a]) ? b : a));
  return `toward ${l[k] > 0 ? "+" : "-"}${k}`;
};
/**
 * The hull of a curved cowl also fills the hollow it curves round. So before a clash is reported, the solids are cut into
 * pieces with no hollows (a loft at its rings, a tube at its bends, a dented plate into triangles) and two pieces must meet.
 */
const cut = new WeakMap<Placed, V[][]>();
function piecesOf(s: Measured): V[][] {
  let out = cut.get(s);
  if (out) return out;
  const p = s.part,
    pairs = <T>(list: readonly T[]): [T, T][] => list.slice(1).map((v, i) => [list[i]!, v]);
  let bits: Solid[] = [];
  if (p.shape === "loft" && p.rings.length > 2) bits = pairs(p.rings.toSorted((a, b) => a.y - b.y)).map((rings) => ({ ...p, rings }));
  else if (p.shape === "tube" && p.path.length > 2) bits = pairs(p.path).map((path) => ({ ...p, path }));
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
function lumps(s: Measured, cell = 7): V[][] {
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
function meet(a: Measured, A: Posed, Ma: THREE.Matrix4, b: Measured, B: Posed, Mb: THREE.Matrix4): boolean {
  const pose = (s: Measured, M: THREE.Matrix4, axes: V[]): Posed[] =>
    piecesOf(s).map((q) => {
      const pts = q.map((v) => v.clone().applyMatrix4(M));
      return { pts, box: boxOf(pts), axes };
    });
  const other = pose(b, Mb, B.axes);
  return pose(a, Ma, A.axes).some((x) => other.some((y) => x.box.intersectsBox(y.box) && overlap(x, y).depth > 1));
}
// Least overlap along the 15 box axes, measured on the real corner points: how far, and which way, A must move to be clear.
function overlap(A: Posed, B: Posed): { depth: number; axis: V | null } {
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
/** Does the folded mech read as the other thing? */
function checkMode(name: string, mode: Mode, solids: Measured[], warn: Say, holds: Holds) {
  const m = worldMatrices(modeAt(mode, 1, { holds, name })),
    say: Say = (t) => warn(`Mode "${name}": ${t}`);
  const put = solids.map((s) => {
    const pts = s.pts.map((p) => p.clone().applyMatrix4(m[s.bone]));
    return { s, pts, box: boxOf(pts), axes: axesOf(m[s.bone]) };
  });
  const all = put.reduce((b, p) => b.union(p.box), new THREE.Box3()),
    z = all.getSize(new THREE.Vector3());
  if (z.z < z.y * 1.6)
    say(
      `it is ${z.z.toFixed(0)}u long but ${z.y.toFixed(0)}u tall, so it still reads as a robot lying down. Flatten it: length should be 1.6 times the height or more.`,
    );
  if (all.min.y < 1) say(`it touches the floor (lowest point ${all.min.y.toFixed(1)}u). Raise hips.pos y.`);

  // Look from dead ahead: what does the eye meet? A face there gives the trick away.
  const seen: Record<string, number> = {},
    a = new THREE.Vector3(),
    dir = new THREE.Vector3(0, 0, -1),
    hit = new THREE.Vector3(),
    N = 15;
  let hits = 0;
  const body = put.filter((p) => !p.s.gear),
    front = body.reduce((b, p) => b.union(p.box), new THREE.Box3());
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      a.set(-16 + (32 * (i + 0.5)) / N, front.min.y + ((front.max.y - front.min.y) * (j + 0.5)) / N, 300);
      const ray = new THREE.Ray(a, dir);
      let best = -Infinity,
        who: Measured | null = null;
      for (const p of body) {
        if (!ray.intersectBox(p.box, hit)) continue;
        if (hit.z > best) {
          best = hit.z;
          who = p.s;
        }
      }
      if (who) {
        hits++;
        seen[who.slot] = (seen[who.slot] ?? 0) + 1;
      }
    }
  const lead = Object.entries(seen).sort((x, y) => y[1] - x[1])[0]?.[0],
    want = mode.nose;
  if (!want && (seen.head ?? 0) / hits > 0.35)
    say(
      `the robot's head is ${Math.round((seen.head / hits) * 100)}% of the view from ahead. Slide a cowl over it (often "back" or "chest"), tuck it in, or say "nose": "head" if it is meant to be the figurehead.`,
    );

  const told = new Set<Chunk>();
  for (const p of put)
    if (p.s.chunk.module?.muzzles && p.s.chunk.at && !told.has(p.s.chunk)) {
      told.add(p.s.chunk);
      const d = new THREE.Vector3(0, 0, 1).transformDirection(m[p.s.bone].clone().multiply(p.s.chunk.at));
      if (d.z < 0.7)
        say(
          `"${p.s.gear}" on ${p.s.slot} points ${Math.abs(d.y) > 0.7 ? (d.y > 0 ? "up" : "down") : d.z < -0.7 ? "backward" : "sideways"}; guns should face forward. Turn that bone in the mode.`,
        );
    }

  // Pieces may nest, but limbs must not end up inside each other.
  const by: Record<string, typeof put> = {};
  for (const p of put) {
    const g = GROUP(p.s.bone);
    if (g && !p.s.frame && !holds[p.s.slot as SlotName]?.docks?.[name]) /* a docked weapon sits in a recess */ (by[g] ??= []).push(p);
  }
  const worst = new Map<string, { a: Measured; b: Measured; depth: number; way: string }>();
  for (const [ga, gb] of PAIRS)
    if (ga !== "head")
      for (const A of by[ga] ?? [])
        for (const B of by[gb] ?? [])
          if (A.box.intersectsBox(B.box)) {
            const o = overlap(A, B);
            if (o.axis && o.depth > 5 && meet(A.s, A, m[A.s.bone], B.s, B, m[B.s.bone])) {
              const k = [A.s.id, B.s.id].map((t) => t.replace(/[#'].*/, "")).join("|");
              if (!worst.has(k) || worst.get(k)!.depth < o.depth) worst.set(k, { a: A.s, b: B.s, depth: o.depth, way: wayOf(o.axis, m[A.s.bone]) });
            }
          }
  for (const w of [...worst.values()].sort((x, y) => y.depth - x.depth).slice(0, 4))
    say(`"${w.a.id}" ends ${w.depth.toFixed(1)}u inside "${w.b.id}". Slide ${w.a.bone} ${w.way}, or turn it away.`);
  checkChange(name, mode, solids, say, holds);
  return { size: z.toArray().map(Math.round), nose: want ?? lead };
}

/** Would the change work as a machine? Films it from the crouch to the lock and looks for parts that pass through each other. */
function checkChange(name: string, mode: Mode, solids: Measured[], say: Say, holds: Holds) {
  const first = stowShare(Object.values(holds).some((h) => h.docks?.[name])),
    N = 14,
    group = (s: Measured) => (/^(grip|tip)/.test(s.bone) ? "held" : s.frame ? null : GROUP(s.bone));
  const by: Record<string, Measured[]> = {};
  for (const s of solids) {
    const g = group(s);
    if (g) (by[g] ??= []).push(s);
  }
  const pairs = [...PAIRS, ...["head", "chest", "waist", "back", "legL", "legR"].map((g): [string, string] => ["held", g])];
  const film = Array.from({ length: N + 1 }, (_, i) => {
    const k = first + ((1 - first) * i) / N,
      m = worldMatrices(modeAt(mode, k, { holds, name })),
      live = new Map<Measured, Posed>();
    return {
      k,
      m,
      get: (s: Measured) => {
        let p = live.get(s);
        if (!p) {
          const pts = s.pts.map((v) => v.clone().applyMatrix4(m[s.bone]));
          live.set(s, (p = { pts, box: boxOf(pts), axes: axesOf(m[s.bone]) }));
        }
        return p;
      },
    };
  });
  const worst = new Map<string, { a: Measured; b: Measured; depth: number; at: number; way: string }>();
  for (const [ga, gb] of pairs)
    for (const a of by[ga] ?? [])
      for (const b of by[gb] ?? []) {
        const deep = film.map(({ m, get }) => {
          const A = get(a),
            B = get(b);
          if (!A.box.intersectsBox(B.box)) return 0;
          const d = overlap(A, B).depth;
          return d > LIMITS.pass && meet(a, A, m[a.bone], b, B, m[b.bone]) ? d : 0;
        });
        // Nesting at either end is the design; only what happens on the way counts.
        const top = Math.max(...deep),
          over = top - Math.max(deep[0]!, deep[N]!);
        if (top <= LIMITS.pass || over < 2) continue;
        const key = `${a.bone.slice(0, -2)}|${b.bone.slice(0, -2)}`;
        if (!worst.has(key) || worst.get(key)!.depth < top) {
          const i = deep.indexOf(top),
            { m, get } = film[i]!,
            free = a.gear ? b : a,
            axis = overlap(get(a), get(b)).axis!.multiplyScalar(a.gear ? -1 : 1);
          worst.set(key, { a, b, depth: top, at: i / N, way: `${free.bone} ${wayOf(axis, m[BONE[free.bone].parent!])}` });
        }
      }
  for (const w of [...worst.values()].sort((x, y) => y.depth - x.depth).slice(0, 4))
    say(
      `on the way (${w.at.toFixed(2)} of the fold), "${w.a.id}" passes ${w.depth.toFixed(1)}u through "${w.b.id}". Start one of them earlier or later with "when", or bend the route with a "via" that takes ${w.way}.`,
    );

  // Nothing may leave the machine: each moving bone's armour has to stay close to the rest of it all the way.
  const far = new Map<string, { s: Measured; gap: number; at: number }>();
  for (const bone of ["head", "back", "wing.L", "wing.R", "skirtB", "shoulder.L", "foreArm.L", "lowerLeg.L", "foot.L"] as Bone[]) {
    const own = solids.filter((s) => s.bone === bone && !s.gear),
      rest = solids.filter((s) => s.bone !== bone && !/^(drone|grip|tip)/.test(s.bone));
    if (own.length)
      film.forEach(({ get, m }, i) => {
        const bits = new Map<Measured, Posed[]>(),
          split = (s: Measured): Posed[] => {
            if (!bits.has(s))
              bits.set(
                s,
                piecesOf(s).map((q) => {
                  const pts = q.map((v) => v.clone().applyMatrix4(m[s.bone]));
                  return { pts, box: boxOf(pts), axes: get(s).axes };
                }),
              );
            return bits.get(s)!;
          };
        let gap = Infinity,
          who = own[0]!;
        search: for (const s of own)
          for (const o of rest) {
            if (gapOf(get(s).box, get(o).box) >= gap) continue;
            const d = Math.min(...split(s).flatMap((x) => split(o).map((y) => (gapOf(x.box, y.box) >= gap ? Infinity : apart(x, y)))));
            if (d < gap) {
              gap = d;
              who = s;
            }
            if (gap <= LIMITS.loose) break search;
          }
        if (gap > LIMITS.loose && gap > (far.get(bone)?.gap ?? 0)) far.set(bone, { s: who, gap, at: i / N });
      });
  }
  for (const [bone, w] of far)
    if (!(bone === "wing.R" && far.has("wing.L")))
      say(
        `on the way (${w.at.toFixed(2)} of the fold), the armour on ${bone} hangs ${w.gap.toFixed(1)}u from anything else, so it looks thrown, not hinged. Keep its "via" closer in.`,
      );
}
