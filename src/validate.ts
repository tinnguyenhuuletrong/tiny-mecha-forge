// Everything a blueprint can get wrong, said in words an LLM can act on.
// Each check returns {errors, warnings, report}. Errors stop the build; warnings are advice.
//   validate(mech, {loadout, library, motion})   a mech as worn, with its modules and modes
//   validateModule(module)                       an add-on by itself: does it fit the slots it claims?
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { ConvexHull } from "three/examples/jsm/math/ConvexHull.js";
import { type Kind, SHAPES, floats, radiusAt } from "./shapes.ts";
import type {
  ArmourBone,
  Bone,
  Fold,
  FormName,
  Library,
  Loadout,
  Mech,
  MeshPiece,
  Mode,
  Module,
  Paint,
  Part,
  RegionName,
  SlotName,
  SlotType,
  Solid,
  Vec3,
} from "./types.ts";
import { BONES, BONE, isFormBone } from "./skeleton.ts";
import {
  type Assembly,
  type Chunk,
  FINISHES,
  type Placed,
  assemble,
  expand,
  isSkull,
  paletteOf,
  seat as seatOf,
  solidGeometry,
  placesOf,
  solidsOf,
} from "./build.ts";
import { SPAN, type Second } from "./both.ts";
import { FORMS, type Holds, type Sample, bothOf, modeAt, modeBones, posed, worldMatrices } from "./modes.ts";
import { LOOSE, plateOf } from "./loose.ts";
import { latestStart, toForm } from "./flight.ts";
import type { Lump } from "./mass.ts";
import { type Mover, clipsOf, modeClips, sample, suits } from "./moves.ts";
export { worldMatrices } from "./modes.ts";
import { cueFaults } from "./effects.ts";
import { FRAME } from "./frame.ts";
import { LEAK, leaks } from "./leaks.ts";
import { type Skin, inside, seat, skinOf } from "./seam.ts";
import { READY } from "./pose.ts";
import {
  REGIONS,
  REGION_OF,
  ROOMS,
  SIZES,
  SLOTS,
  SLOT_TYPES,
  roomOf,
  mountOf,
  regionNames,
  regionUnder,
  slotNames,
  slotsOf,
  spread,
} from "./slots.ts";

const COMMON = new Set(["name", "note", "bone", "shape", "color", "pos", "rot", "mirror", "side", "copies", "weld"]);
const TOP = new Set(["name", "title", "concept", "palette", "omitFrame", "theme", "slots", "mounts", "modes", "loose", "hp", "effects", "parts"]);
const MODULE = new Set(["name", "title", "concept", "fits", "size", "hold", "second", "hp", "muzzles", "effects", "palette", "parts"]);
// The comments become the table in docs/how-it-works/loop.md, by `bun run docs`.
export const LIMITS = {
  triangles: 30000, // triangles in a mech, with its gear
  refit: 42000, // triangles in a mech with parts of other mechs
  module: 8000, // triangles in a weapon, a pack or another module
  solids: 260, // solids in a mech
  mesh: 4000, // triangles in one free shape
  headShare: [0.28, 0.45], // share of the height that is head: this is what makes it chibi
  reach: 75, // u from the middle, for armour. Past it, it leaves the camera
  slack: 1, // u that a part may stick out of its room before anybody complains
  clip: 4.5, // u that two parts may cut into each other in a move. Real model robots rub a little too
  pass: 7, // u that two parts may pass through each other in the middle of a fold
  sunk: 0.2, // share of a part that must show outside the body in a form, such as the gun of a tank
  neck: 4, // u of air between the head and the body when the robot stands still. More, and the head floats
  loose: 1.5, // u that armour may be away from everything else in a fold. More looks thrown, not hinged
  stuck: 0.05, // share of a shield that may sit inside other parts when the robot stands still
  mask: 0.35, // share of the eyes that a weapon may hide
};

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
  radii: [
    (v) => [v].flat().length > 0 && [v].flat().every((n: Any) => typeof n === "number" && n > 0),
    "a number, or a list of them from the start to the end of the path",
  ],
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
    if (p.weld !== undefined) {
      const near = list.filter((o: Any) => o !== p && o?.bone === p.bone).map((o: Any) => o.name);
      if (!near.includes(p.weld)) err(`${id}: "weld" must name another part on the same bone: ${near.join(", ") || "there is none"}.`);
    }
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
  for (const k of bp.omitFrame ?? [])
    if (/^skull/.test(k))
      err(`omitFrame: "${k}" stays. Every robot has a head under its helmet, and the harness makes it small enough to hide. Delete "${k}" here.`);
    else if (!FRAME.some((p) => p.name === k))
      err(`omitFrame: the frame has no "${k}".${near(k, new Set(FRAME.filter((p) => !p.name.startsWith("skull")).map((p) => p.name)))}`);
  for (const k of Object.keys(bp.mounts ?? {})) if (!slotWords.includes(k)) err(`mounts: there is no slot "${k}".${near(k, slotWords)}`);
  for (const [k, v] of Object.entries(bp.theme ?? {}))
    if (!["main", "second", "accent"].includes(k) || !paletteOf(bp)[v]) err(`theme.${k}: use main, second and accent, each naming a palette colour.`);
  for (const [k, v] of Object.entries(bp.loose ?? {}))
    if (!(k in LOOSE)) err(`loose: there is no plate "${k}".${near(k, new Set(Object.keys(LOOSE)))}`);
    else if (!isNum(v) || v < 0 || v > 1.5) err(`loose.${k} must be a number from 0 (bolted on) to 1.5; 1 is normal.`);
  const bones: string[] = BONES.map((b) => b.name).filter((b) => !b.startsWith("grip") && !isFormBone(b)); // these hide and come out by themselves
  for (const [name, m] of Object.entries(bp.modes ?? {})) {
    if (!(name in FORMS)) {
      err(`modes: there is no form "${name}". Use ${Object.keys(FORMS).join(" or ")}.`);
      continue;
    }
    for (const k of Object.keys(m)) if (!["nose", "bones"].includes(k)) err(`modes.${name}: unknown key "${k}". Use nose, bones.`);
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
      if (d.when !== undefined && !(typeof d.when === "number" && d.when >= 0 && d.when <= 1))
        err(`${id}: "when" must be one number from 0 to 1: when it starts. How long it takes comes from its mass.`);
      if (d.when !== undefined && b === "hips") err(`${id}: the hips have no "when": the jump turns them.`);
    }
  }
}
/** Slots and regions of a mech plus loadout: do the names exist, does each module fit? */
function fitSchema(bp: Mech, loadout: Partial<Loadout>, library: Library, err: Say) {
  for (const [k, v] of Object.entries(loadout.regions ?? {})) {
    if (!regionWords.includes(k)) err(`regions: there is no "${k}".${near(k, regionWords)}`);
    if (v !== "none" && v !== bp.name && !library.mechs[v]) err(`regions.${k}: there is no mech "${v}".${near(v, Object.keys(library.mechs))}`);
  }
  for (const k of Object.keys(loadout.mounts ?? {})) if (!slotWords.includes(k)) err(`mounts: there is no slot "${k}".${near(k, slotWords)}`);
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
    const { form } = SLOT_TYPES[type];
    if (form && !bp.modes?.[form])
      err(
        `slots.${slot}: ${bp.name} cannot become a ${form}, so this would never show. Give its design modes: { ${form}: {} }, or leave the slot out.`,
      );
    if (!m.fits.includes(type)) err(`slots.${slot}: "${name}" fits ${m.fits.join(", ")}, not ${type}.`);
    const under = regionUnder(slot),
      lender = under && spread<RegionName, string>(loadout.regions, REGIONS)[under],
      mount = mountOf((lender && library.mechs[lender]) || bp, slot, loadout.mounts);
    if (mount && type === "hand" && (mount.pos || mount.rot))
      err(`mounts.${slot}: a fist cannot be moved or turned. Turn the parts of "${name}" instead.`);
    if (mount === false) err(`slots.${slot}: ${lender && lender !== "none" ? lender : bp.name} has no mount there.`);
    else if (mount?.max && SIZES.indexOf(m.size) > SIZES.indexOf(mount.max))
      err(`slots.${slot}: "${name}" is size ${m.size}; this mount takes up to ${mount.max}.`);
  }
}

const boxOf = (pts: V[]) => new THREE.Box3().setFromPoints(pts);
const measured = (s: Placed): Measured => {
  const { pts } = pointsOf(s);
  return { ...s, pts, rest: boxOf(pts).translate(new THREE.Vector3(...BONE[s.bone].world)) };
};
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
interface Shaped extends Placed {
  pts: V[];
}
/** The pieces of a solid with the ways its faces look: all that is needed to find a gap between two of them. */
const faced = new WeakMap<Placed, { pts: V[]; ways: V[]; box: Box }[]>();
function facesOf(s: Shaped) {
  let out = faced.get(s);
  if (!out) {
    out = piecesOf(s).map((pts) => {
      const ways = new Map<string, V>();
      if (pts.length > 3)
        for (const { normal: n } of new ConvexHull().setFromPoints(pts).faces) ways.set(`${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)}`, n);
      return { pts, ways: [...ways.values()], box: boxOf(pts) };
    });
    faced.set(s, out);
  }
  return out;
}
/** The air between two solids on one bone, by their real shapes. Never more than there is. */
function airBetween(a: Shaped, b: Shaped): number {
  let least = Infinity;
  for (const p of facesOf(a))
    for (const q of facesOf(b)) {
      let gap = gapOf(p.box, q.box);
      for (const [one, two] of [
        [p, q],
        [q, p],
      ] as const)
        for (const n of one.ways) {
          if (gap >= least) break;
          gap = Math.max(gap, Math.min(...two.pts.map((v) => v.dot(n))) - Math.max(...one.pts.map((v) => v.dot(n))));
        }
      least = Math.min(least, gap);
      if (least < 0.5) return least;
    }
  return least;
}
const touch = (a: Shaped, b: Shaped, box: Box, other: Box) => box.clone().expandByScalar(0.3).intersectsBox(other) && airBetween(a, b) < 0.6;
/** Groups of solids that no chain of touching solids ties to `seeds`. One line per group: its nearest solid, and what hangs on it. */
function floating<T extends Shaped>(solids: T[], seeds: T[], box: (s: T) => Box): { solid: T; gap: number; from: T; all: T[] }[] {
  const grow = (from: T[]) => {
    const seen = new Set(from);
    for (const o of seen) for (const s of solids) if (!seen.has(s) && touch(o, s, box(o), box(s))) seen.add(s); // a Set also walks what is added on the way
    return seen;
  };
  const held = grow(seeds),
    left = new Set(solids.filter((s) => !held.has(s))),
    out: { solid: T; gap: number; from: T; all: T[] }[] = [];
  for (const first of left) {
    const all = [...grow([first])];
    for (const s of all) left.delete(s);
    const best = all
      .flatMap((s) =>
        [...held]
          .sort((p, q) => gapOf(box(p), box(s)) - gapOf(box(q), box(s)))
          .slice(0, 8)
          .map((o) => ({ solid: s, gap: airBetween(o, s), from: o, all })),
      )
      .sort((p, q) => p.gap - q.gap)[0]!;
    out.push(best);
  }
  return out;
}
/** "x floats 3.0u from y": what to do about it. */
const hanging = ({ solid, gap, from, all }: { solid: Placed; gap: number; from: Placed; all: Placed[] }) => {
  const rest = [...new Set(all.filter((s) => !s.mirrored).map(plainId))].filter((n) => n !== plainId(solid));
  return `"${solid.id}" floats ${gap.toFixed(1)}u from "${from.id}", the nearest solid that is held${rest.length ? `, and carries "${rest.join('", "')}"` : ""}. Move it ${(gap + 1).toFixed(0)}u closer, or make ${from.frame ? `it deep enough to reach "${from.id}", which is the inner frame` : `"${from.id}" long enough to reach it`}.`;
};
/**
 * Seams between solids of one bone. A part can touch in one point and still stand off its body like a loose sticker:
 * it passes the floating test, and from the side a person sees through behind it.
 */
/** How much of the skin of each shield is inside other parts, in the pose the mech stands in. The arm that carries it does not count. */
function standing(assembly: Assembly, only?: SlotName): Map<SlotName, { share: number; by: Map<string, number> }> {
  const m = worldMatrices(posed(READY, assembly.holds)),
    solids = expand(assembly).map((s) => {
      const skin = skinOf(solidGeometry(s).flatMap(({ geometry }) => floats(geometry.applyMatrix4(m[s.bone]))));
      return { s, skin };
    }),
    out = new Map<SlotName, { share: number; by: Map<string, number> }>(),
    p = new THREE.Vector3();
  for (const slot of new Set(solids.filter(({ s }) => s.gear).map(({ s }) => s.slot as SlotName))) {
    const { type, side } = SLOTS[slot];
    if (type !== "arm" || (only && slot !== only)) continue;
    const home = `sleeve.${side}`,
      own = solids.filter(({ s }) => s.slot === slot),
      others = solids.filter(({ s }) => s.slot !== slot && s.slot !== home && !s.frame),
      by = new Map<string, number>();
    let all = 0,
      stuck = 0;
    for (const { skin } of own)
      for (let i = 0; i < skin.tris.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(skin.tris, i + k)) as [V, V, V],
          size = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2,
          n = Math.ceil(Math.sqrt(Math.min(36, Math.max(1, size / 4))));
        for (let j = 0; j < n * n; j++) {
          let [u, v] = [((j % n) + 0.5) / n, (Math.floor(j / n) + 0.5) / n];
          if (u + v > 1) [u, v] = [1 - u, 1 - v];
          p.copy(a)
            .multiplyScalar(1 - u - v)
            .addScaledVector(b, u)
            .addScaledVector(c, v);
          all += size / (n * n);
          const hit = others.find((o) => inside(p, o.skin));
          if (!hit) continue;
          stuck += size / (n * n);
          by.set(plainId(hit.s), (by.get(plainId(hit.s)) ?? 0) + size);
        }
      }
    if (by.size) out.set(slot, { share: stuck / all, by });
  }
  return out;
}
/** The gear that hides the eyes from a person in front, in the pose the mech stands in: how much of them, and by what. */
function masked(assembly: Assembly): { share: number; by: string } | null {
  const m = worldMatrices(posed(READY, assembly.holds)),
    solids = expand(assembly) as Shaped[],
    eyes = solids.filter((s) => s.bone === "head" && !s.gear && !s.frame && /eye(?!lid|-lid|rim|pod)|visor/.test(s.id)),
    gear = solids.filter((s) => s.gear).map((s) => ({ s, skin: bvhOf(s), M: m[s.bone].clone().invert() }));
  let worst: { share: number; by: string } | null = null;
  for (const yaw of [0, -32]) {
    const to = new THREE.Vector3(Math.sin((yaw * Math.PI) / 180), 0.1, Math.cos((yaw * Math.PI) / 180)).normalize(),
      by = new Map<string, number>();
    let all = 0;
    for (const e of eyes) {
      const t = solidGeometry(e).flatMap(({ geometry }) => [...floats(geometry.applyMatrix4(m[e.bone]))]);
      for (let i = 0; i < t.length; i += 9) {
        const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(t, i + k)) as [V, V, V],
          size = b.clone().sub(a).cross(c.clone().sub(a)).dot(to) / 2;
        if (size <= 0) continue;
        all += size;
        const at = a.add(b).add(c).divideScalar(3),
          hit = gear.find(({ skin, M }) =>
            skin.raycastFirst(new THREE.Ray(at.clone().applyMatrix4(M), to.clone().transformDirection(M)), THREE.DoubleSide),
          );
        if (hit) by.set(hit.s.gear!, (by.get(hit.s.gear!) ?? 0) + size);
      }
    }
    for (const [id, size] of by) if (size / all > (worst?.share ?? 0)) worst = { share: size / all, by: id };
  }
  return worst;
}
/** Does the shield still touch the arm that carries it? `by` moves a solid, in its bone's space, on the way. */
function strapped(solids: { s: Placed; pts: V[]; by?: V | null }[], slot: string): boolean {
  const m = worldMatrices(posed(READY)),
    side = slot.slice(-1),
    put = ({ s, pts, by }: (typeof solids)[number]): Posed => {
      const at = pts.map((p) => (by ? p.clone().add(by) : p.clone()).applyMatrix4(m[s.bone]));
      return { pts: at, box: boxOf(at), axes: axesOf(m[s.bone]) };
    },
    own = solids.filter(({ s }) => s.slot === slot).map(put),
    limb = solids.filter(({ s }) => s.slot === `sleeve.${side}` || (s.frame && (s.bone === `foreArm.${side}` || s.bone === `hand.${side}`))).map(put);
  return own.some((a) => limb.some((b) => gapOf(a.box, b.box) < 1.5 && apart(a, b) < 1.5));
}
/** Tries straps for a shield, nearest first, until one stands free and starts nothing else. */
function unstick(bp: Mech, loadout: Partial<Loadout>, library: Library, slot: SlotName): string {
  const { pos = [0, 0, 0], ...rest } = assemble(bp, loadout, library).chunks.find((c) => c.slot === slot)!.mount || {},
    steps = [0, 2, 4, 6, 8, 10, 13].flatMap((down) => [0, 2, 4, 6, 9].flatMap((out) => [0, -3, 3, -6, 6].map((aside): Vec3 => [aside, -down, out])));
  let tries = 0;
  for (const d of steps.toSorted((a, b) => Math.hypot(...a) - Math.hypot(...b)).slice(1)) {
    const at = pos.map((v, i) => +(v + d[i]!).toFixed(1)) as unknown as Vec3,
      mounts = { [slot]: { ...rest, pos: at } },
      [mech, refit] = loadout.base
        ? [bp, { ...loadout, mounts: { ...loadout.mounts, ...mounts } }]
        : [{ ...bp, mounts: { ...bp.mounts, ...mounts } }, loadout],
      now = assemble(mech, refit, library);
    if ((standing(now, slot).get(slot)?.share ?? 0) > LIMITS.stuck * 0.75) continue;
    if (++tries > 4) break;
    const solids = expand(now).map(measured);
    if (
      !strapped(
        solids.map((s) => ({ s, pts: s.pts })),
        slot,
      )
    )
      continue;
    if (clashIn(solids, now, !!loadout.base).some((c) => c.a.slot === slot || c.b?.slot === slot)) continue;
    return `Set mounts: { "${slot}": { pos: [${at.join(", ")}]${rest.rot ? `, rot: [${rest.rot.join(", ")}]` : ""} } }: tried, and it stands free and stays clear in every clip.`;
  }
  return "";
}
/** Where people look from: all round, level and from above. */
const EYES = [0, 45, 90, 135, 180, 225, 270, 315].flatMap((yaw) =>
  [3, 35].map((up) => new THREE.Vector3().setFromSphericalCoords(1, ((90 - up) * Math.PI) / 180, (yaw * Math.PI) / 180)),
);
/** Can a person see this spot, on a face that looks along `n`, in any of these poses? Both in the space of the bone. */
type Seen = (bone: Bone, at: V, n: V) => boolean;
function eyesOn(solids: Shaped[], poses: Partial<Record<Bone, THREE.Matrix4>>[]): Seen {
  const on = Map.groupBy(solids, (s) => s.bone),
    back = poses.map((m) => new Map([...on.keys()].map((b) => [b, m[b]!.clone().invert()])));
  return (bone, at, n) =>
    poses.some((m, i) => {
      const from = at.clone().addScaledVector(n, 0.1).applyMatrix4(m[bone]!),
        way = n.clone().transformDirection(m[bone]!);
      return EYES.some(
        (eye) =>
          way.dot(eye) > 0.15 &&
          ![...on].some(([b, list]) => {
            const ray = new THREE.Ray(from.clone(), eye.clone()).applyMatrix4(back[i]!.get(b)!);
            return list.some((s) => bvhOf(s).raycastFirst(ray, THREE.DoubleSide));
          }),
      );
    });
}
/** The poses a mech is seen in: a few moments of each of its clips. */
const moments = (mover: Mover, n = 5) =>
  Object.values(clipsOf(mover)).flatMap((c) => Array.from({ length: n }, (_, i) => worldMatrices(sample(c, (c.time * i) / (c.loop ? n : n - 1)))));

/**
 * Upper arm armour that comes through a thin shoulder plate: a stray corner in the middle of a smooth face. They share a joint,
 * so the clash test lets them overlap. Asked with two hands on a weapon too, whatever the mech carries: that pulls the
 * arms in, and any mech may be given such a weapon. The dark joint of the frame may show: it looks like a joint.
 */
function throughShoulder(solids: Measured[], warn: Say) {
  const holds: Holds[] = [{}, ...[14.5, -9].map((z): Holds => ({ "hand.R": { hold: "blade", second: { at: [0, 0, z] } } }))],
    poses = holds.flatMap((h) => ["idle", "guard"].map((clip) => worldMatrices(sample(clipsOf({ holds: h })[clip]!, 0)))),
    armour = solids.filter((s) => !s.gear && !s.frame);
  const told = new Set<string>();
  for (const arm of armour.filter((s) => s.bone.startsWith("upperArm")))
    for (const plate of armour.filter((s) => s.bone === arm.bone.replace("upperArm", "shoulder"))) {
      const skin = facets(arm),
        looks = poses.map((m) =>
          eyesOn(
            armour.filter((s) => s !== arm),
            [m],
          ),
        );
      /** The most that shows in one pose, when the part is moved by `by`. */
      const showing = (by = new THREE.Vector3()) =>
        poses
          .map((m, i) => {
            const M = m[plate.bone].clone().invert().multiply(m[arm.bone]),
              out = skin.filter(({ at, n }) => {
                const p = at.clone().add(by),
                  way = n.clone().transformDirection(M),
                  side = new THREE.Vector3(way.y, way.z, way.x).cross(way).setLength(2.5),
                  up = side.clone().cross(way),
                  // A thin plate under it, and 2.5u to each side as well. Out of a solid pad, or past the rim, it is only an arm.
                  over = [new THREE.Vector3(), side, side.clone().negate(), up, up.clone().negate()].every((d) => {
                    const [top, under] = bvhOf(plate)
                      .raycast(new THREE.Ray(p.clone().applyMatrix4(M).add(d), way.clone().negate()), THREE.DoubleSide)
                      .sort((a, b) => a.distance - b.distance);
                    return top && under && top.distance < LIMITS.clip && top.face!.normal.dot(way) > 0.3 && under.distance - top.distance < 5;
                  });
                // Toward the body is where the arm goes in.
                const inward = n.clone().transformDirection(m[arm.bone]).x * (arm.bone.endsWith("L") ? -1 : 1);
                return over && inward < 0.3 && looks[i]!(arm.bone, p, n);
              });
            return { out, size: out.reduce((sum, d) => sum + d.size, 0) };
          })
          .reduce((a, b) => (b.size > a.size ? b : a));
      const { out, size } = showing(),
        key = `${plainId(arm)}|${plainId(plate)}`;
      if (size < 10 || told.has(key)) continue;
      told.add(key);
      const at = out.reduce((sum, d) => sum.addScaledVector(d.at, d.size / size), new THREE.Vector3()),
        down = [1, 2, 3, 4].find((d) => showing(new THREE.Vector3(0, -d, 0)).size < 2);
      if (arm.mirrored) at.x *= -1;
      warn(
        `"${plainId(arm)}" comes out through "${plainId(plate)}" near [${at.toArray().map(Math.round).join(", ")}] in some moves, and shows there as a stray corner. ${
          down
            ? `Add [0, -${down}, 0] to the "pos" of "${plainId(arm)}": tried, and it stays under the plate.`
            : `Make "${plainId(arm)}" smaller there, or move "${plainId(plate)}" out.`
        }`,
      );
    }
}
const SAME = 0.03; // u between two faces that the hangar's camera cannot tell apart from its furthest place
/**
 * Two colours in one plane: the screen shows a bit of each and it flickers. Told only where it can be seen,
 * in any move: a sleeve ends in front of the camera when the arm bends, and a sole shows when the robot kneels or flies.
 */
function flicker(solids: Shaped[], seen: Seen, warn: Say) {
  type Face = { s: Shaped; color: string; tri: [V, V, V]; n: V; at: number };
  const faces: Face[] = [],
    skins = new Map<Shaped, ReturnType<typeof skinOf>>();
  for (const s of solids) {
    const pieces = solidGeometry(s).map(({ geometry, color }) => ({ color: `${s.gear ?? s.chunk.from}/${color}`, at: floats(geometry) }));
    skins.set(s, skinOf(pieces.flatMap((p) => p.at)));
    for (const { color, at } of pieces)
      for (let i = 0; i < at.length; i += 9) {
        const tri = [0, 3, 6].map((k) => new THREE.Vector3(at[i + k], at[i + k + 1], at[i + k + 2])) as [V, V, V],
          n = tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0]));
        if (n.length() < 0.4) continue;
        n.normalize();
        faces.push({ s, color, tri, n, at: n.dot(tri[0]) });
      }
  }
  faces.sort((a, b) => a.at - b.at);
  const found = new Map<string, { a: Shaped; b: Shaped; n: V; area: number }>();
  for (const [i, a] of faces.entries())
    for (let j = i + 1; j < faces.length && faces[j]!.at - a.at < SAME; j++) {
      const b = faces[j]!;
      if (a.s === b.s || a.color === b.color || (a.s.frame && b.s.frame) || a.n.dot(b.n) < 0.9998) continue;
      const both = shared(a.tri, b.tri, a.n);
      if (both.length < 3) continue;
      const middle = both.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(both.length),
        area = both.slice(2).reduce((sum, p, k) => sum + both[k + 1]!.clone().sub(both[0]!).cross(p.clone().sub(both[0]!)).length() / 2, 0);
      if (area < 0.02) continue;
      const spots = [middle, ...both.map((p) => p.clone().lerp(middle, 0.3))],
        open = spots.filter((p) => !solids.some((o) => inside(p.clone().addScaledVector(a.n, 0.1), skins.get(o)!)) && seen(a.s.bone, p, a.n));
      const [one, two] = a.s.frame || (!b.s.frame && solids.indexOf(a.s) > solids.indexOf(b.s)) ? [b.s, a.s] : [a.s, b.s],
        key = `${plainId(one)}|${plainId(two)}|${a.n.toArray().map(Math.round)}`,
        sum = found.get(key) ?? { a: one, b: two, n: a.n.clone(), area: 0 };
      sum.area += (area * open.length) / spots.length;
      found.set(key, sum);
    }
  for (const { a, b, n, area } of found.values()) {
    if (area < 4) continue; // smaller is a few dots
    if (a.mirrored) n.x *= -1; // said for the side that is written down
    const k = [n.x, n.y, n.z].reduce((best, v, i, all) => (Math.abs(v) > Math.abs(all[best]!) ? i : best), 0),
      [one, two] = [`"${plainId(a)}"`, b.frame ? `the frame's "${plainId(b)}"` : `"${plainId(b)}"`];
    warn(
      `${one} and ${two} have a face in the same plane, so it will flicker. ${
        a.bone.startsWith("foot") && n.y < -0.9
          ? `It is the sole, which shows when the mech kneels: raise the bottom of the one that must not show 0.3u, and leave the other on the floor.`
          : `Move or grow ${one} 0.3u toward ${n.getComponent(k) > 0 ? "+" : "-"}${"xyz"[k]}.`
      }`,
    );
  }
}
/** What two triangles in one plane share. */
function shared(a: V[], b: [V, V, V], n: V): V[] {
  let poly = a;
  for (let i = 0; i < 3 && poly.length > 2; i++) {
    const p = b[i]!,
      in_ = n.clone().cross(b[(i + 1) % 3]!.clone().sub(p)),
      side = poly.map((q) => q.clone().sub(p).dot(in_));
    poly = poly.flatMap((q, j) => {
      const k = (j + 1) % poly.length,
        [s, t] = [side[j]!, side[k]!];
      return [...(s >= 0 ? [q] : []), ...(s >= 0 !== t >= 0 ? [q.clone().lerp(poly[k]!, s / (s - t))] : [])];
    });
  }
  return poly;
}
/** The least width of a solid, whichever way it leans: a feather is thin even when its box is not. */
function thinnest(pts: V[]): number {
  const across = (way: V) => {
    const far = pts.map((p) => p.dot(way));
    return Math.max(...far) - Math.min(...far);
  };
  let best = new THREE.Vector3(0, 1, 0),
    least = across(best);
  const tryWay = (way: V) => {
    const w = across(way.normalize());
    if (w < least) [best, least] = [way, w];
  };
  for (let i = 0; i < 60; i++) {
    const y = i / 60,
      r = Math.sqrt(1 - y * y);
    tryWay(new THREE.Vector3(Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r));
  }
  // A long thin plate is wide again a few degrees off, so close in on the best way.
  for (let step = 0.12; step > 0.002; step /= 2)
    for (let again = true; again;) {
      const old = least;
      for (const d of [-step, step]) for (const k of ["x", "y", "z"] as const) tryWay(Object.assign(best.clone(), { [k]: best[k] + d }));
      again = least < old - 1e-4;
    }
  return least;
}
function seams(solids: Shaped[], known: Set<Placed>, warn: Say) {
  const skins = new Map(solids.map((s) => [s, skinOf(solidGeometry(s).flatMap(({ geometry }) => floats(geometry)))]));
  for (const s of solids) {
    if (s.frame || s.gear || s.mirrored || s.part.note || known.has(s)) continue; // a note says it is meant
    const others = solids.filter((o) => o !== s && o.bone === s.bone),
      { held, air, gap, on } = seat(
        skins.get(s)!.tris,
        others.map((o) => skins.get(o)!),
      ),
      [least, most] = s.part.shape === "free" ? [0.12, 0.15] : [0.12, 0.3];
    if (held > least! || air < most!) continue;
    const body = others.find((o) => skins.get(o) === on);
    warn(
      `"${s.id}" hardly touches "${body?.id}": there is up to ${gap.toFixed(1)}u of air behind it. ${
        s.part.weld || !body || body.frame || body.part === s.part
          ? "Sink it 1-3u in until its whole back is inside."
          : `Add weld: "${body.part.name}" to pull its back onto it, or sink it in.`
      }`,
    );
  }
}
/** Points spread over the faces of a solid, in its bone's space: which way the face looks there, and how much of it a point stands for. */
function facets(s: Placed): { at: V; n: V; size: number }[] {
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
function shown(s: Placed, others: Skin[]): number {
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

/** A free shape in the middle of the body that is the same on both sides but for one place: that place and its mirror image, as its mesh has them. */
function lopsided(s: Measured): [string, string] | null {
  if (s.part.shape !== "free" || s.part.weld || s.gear || s.part.note || /\.[LR]$/.test(s.bone)) return null;
  const skin = bvhOf(s),
    flip = (p: V) => p.clone().multiply(new THREE.Vector3(-1, 1, 1)),
    off = s.pts.map((p) => ({ p, d: skin.closestPointToPoint(flip(p))!.distance })),
    worst = off.reduce((a, b) => (b.d > a.d ? b : a)),
    drawn = s.matrix.clone().invert(),
    say = (p: V) => `[${p.clone().applyMatrix4(drawn).toArray().map(Math.round).join(", ")}]`;
  return worst.d > 1.5 && off.filter((o) => o.d < 0.3).length > off.length * 0.8 ? [say(worst.p), say(flip(worst.p))] : null;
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
  for (const [clip, c] of Object.entries(clipsOf({ holds })))
    if (suits(c, m.hold!))
      for (let t = 0; t <= c.time; t += 1 / LOOKS) {
        const miss = sample(c, t).miss ?? 0;
        if (miss > worst.miss) worst = { miss, clip };
      }
  if (worst.clip)
    warn(
      `In "${worst.clip}" a hand falls ${worst.miss.toFixed(1)}u short of the weapon. Bring "second" nearer to the grip and to the weapon's middle line.`,
    );
}
/** A game starts a shot at a muzzle and sends it along +z. So every gun has one, and nothing of the gun is in the way. */
function checkMuzzles(m: Module, solids: (Shaped & { box: Box })[], warn: Say) {
  const ahead = (from: V) =>
      solids.flatMap((s) =>
        bvhOf(s)
          .raycast(new THREE.Ray(from, new THREE.Vector3(0, 0, 1)), THREE.DoubleSide)
          .map((h) => ({ far: h.distance, id: s.id })),
      ),
    all = solids.reduce((b, s) => b.union(s.box), new THREE.Box3());
  if (!m.muzzles?.length) {
    if (m.hold !== "gun" && !m.fits.some((f) => f.endsWith("-gun") && f !== "tank-top-gun")) return; // a lamp or a hatch may sit on the turret
    const [x, y] = new THREE.Box3()
      .setFromPoints(solids.flatMap((s) => s.pts.filter((p) => p.z > all.max.z - 1)))
      .getCenter(new THREE.Vector3())
      .toArray();
    warn(
      `A gun without a muzzle: a game cannot know where its shots start. Put one in the middle of the mouth of each barrel. The front end is near muzzles: [[${[x, y, all.max.z].map((n) => +n!.toFixed(1)).join(", ")}]].`,
    );
  }
  for (const p of m.muzzles ?? []) {
    const at = new THREE.Vector3(...p),
      away = all.distanceToPoint(at),
      last = ahead(at).sort((a, b) => b.far - a.far)[0];
    if (away > 4) warn(`Muzzle [${p}] is ${away.toFixed(1)}u away from the module.`);
    else if (last && last.far > 1)
      warn(
        `The shot from muzzle [${p}] goes through "${last.id.replace(/[#'].*/, "")}". Shots leave along +z: put the muzzle in front of it, at z = ${(at.z + last.far).toFixed(1)}.`,
      );
  }
}
/** How much air is there between the helmet and the chest or neck under it? Less than 0: the one sits in the other. */
function headGap(solids: Placed[]): number {
  const skins = (which: (s: Placed) => boolean) =>
      solids
        .filter((s) => !s.gear && which(s))
        .flatMap((s) => solidGeometry(s).map(({ geometry }) => floats(geometry.translate(...(BONE[s.bone].world as [number, number, number]))))),
    helmet = skins((s) => s.bone === "head" && !s.frame),
    chest = skins((s) => s.bone === "chest" || (!!s.frame && plainId(s) === "neck")),
    [a, b, c, hit] = [0, 0, 0, 0].map(() => new THREE.Vector3()) as [V, V, V, V];
  const heights = (skins: ArrayLike<number>[], x: number, z: number) => {
    const ray = new THREE.Ray(new THREE.Vector3(x, -10, z), new THREE.Vector3(0, 1, 0)),
      out: number[] = [];
    for (const t of skins)
      for (let i = 0; i < t.length; i += 9)
        if (ray.intersectTriangle(a.fromArray(t, i), b.fromArray(t, i + 3), c.fromArray(t, i + 6), false, hit)) out.push(hit.y);
    return out;
  };
  const across = [-12, -8, -4, 0.1, 4, 8, 12],
    gaps = across.flatMap((x) => across.map((z) => Math.min(...heights(helmet, x, z)) - Math.max(...heights(chest, x, z))));
  return Math.min(...gaps.filter(Number.isFinite), Infinity);
}
const inHand = (f: SlotType) => ["hand", "ship-gun", "tank-gun"].includes(f);
export function validateModule(m: Module, effects?: Library["effects"]): Result {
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
      if (!["gun", "blade", "staff"].includes(m.hold ?? ""))
        err('A hand module needs "hold": "gun" (barrel along the forearm), "blade" (across the fist) or "staff" (across the fist, always upright).');
      if (m.fits.some((f) => !inHand(f)))
        err('A hand module fits "hand", and the two main guns, "ship-gun" and "tank-gun". The space of the other slots is turned differently.');
    }
    if (m.fits?.includes("arm") && m.fits.length > 1) err('An arm module fits only "arm": its space is turned differently from the others.');
    if (m.fits?.includes("drone") && m.fits.length > 1) err('A drone module fits only "drone": it has no plug.');
    if (m.second !== undefined) {
      const { at, along } = m.second;
      if (!m.fits?.includes("hand")) err('"second" is for hand modules: it is where the other fist closes.');
      if (m.hold === "staff") err('A "staff" stands upright in one hand. Take "second" out, or use hold: "blade" for a weapon in both hands.');
      if (!at || !KIND.vec3[0](at)) err('"second" needs "at": [x, y, z], the middle of the other fist.');
      else {
        const d = Math.hypot(...at);
        if (d < SPAN[0] || d > SPAN[1])
          err(`The second hand is ${d.toFixed(1)}u from the grip; these arms can hold ${SPAN[0]} to ${SPAN[1]}u apart. Move "second.at".`);
      }
      if (along !== undefined && !["x", "y", "z"].includes(along)) err('"second.along" is the way the bar runs: "x", "y" or "z".');
    }
    for (const p of m.muzzles ?? []) if (!KIND.vec3[0](p)) err('"muzzles" must be a list of [x, y, z] points.');
    for (const f of cueFaults(m.effects, m, effects)) err(f);
  }
  if (errors.length) return { errors, warnings, report: null };
  const solids: (Shaped & { box: Box })[] = [];
  let triangles = 0;
  for (const s of solidsOf({ kind: "module", slot: "crest", from: m.name, palette: {}, module: m, parts: m.parts, at: new THREE.Matrix4() }))
    try {
      const r = pointsOf(s);
      triangles += r.triangles;
      solids.push({ ...s, pts: r.pts, box: boxOf(r.pts) });
    } catch (e) {
      err(`"${s.id}": ${(e as Error).message}.`);
    }
  if (errors.length) return { errors, warnings, report: null };
  const all = solids.reduce((b, s) => b.union(s.box), new THREE.Box3()),
    lo = all.min.toArray(),
    hi = all.max.toArray();
  for (const f of m.fits.filter((t) => t === "hand" || !m.fits.includes("hand"))) {
    const out = (size: Module["size"]) => {
      const [a, b] = roomOf(f, size, m.hold),
        who = (end: "min" | "max", k: "x" | "y" | "z") => solids.find((s) => s.box[end][k] === all[end][k])!.id;
      return (["x", "y", "z"] as const)
        .flatMap((k, i) => [
          lo[i]! < a[i]! - LIMITS.slack &&
            `"${who("min", k)}" reaches ${k} = ${lo[i]!.toFixed(1)}, limit ${a[i]}: ${(a[i]! - lo[i]!).toFixed(1)}u too far`,
          hi[i]! > b[i]! + LIMITS.slack &&
            `"${who("max", k)}" reaches ${k} = ${hi[i]!.toFixed(1)}, limit ${b[i]}: ${(hi[i]! - b[i]!).toFixed(1)}u too far`,
        ])
        .filter(Boolean);
    };
    const over = out(m.size),
      fit = SIZES.find((s) => !out(s).length);
    if (over.length)
      err(
        `Too big for a size ${m.size} ${f} slot: ${over.join("; ")}.${fit ? ` It would fit as size ${fit}.` : " L is the largest there is: make it smaller, or move it back to the plug."}`,
      );
    else if (fit !== m.size) warn(`On ${f} it would fit in size ${fit}. Use the room, or call it ${fit}.`);
  }
  const o = new THREE.Vector3(),
    first = [...solids].sort((a, b) => a.box.distanceToPoint(o) - b.box.distanceToPoint(o))[0]!,
    d = first.box.distanceToPoint(o);
  if (m.fits.includes("tank-wheel")) {
    if (Math.abs(lo[1]!) > 0.6) warn(`Its lowest point is y = ${lo[1]!.toFixed(1)}. The ground is y = 0, and wheels stand on it.`);
    if (lo[0]! > 1) warn(`Its inner side is at x = ${lo[0]!.toFixed(1)}, so it does not reach the tank. Bring it, or an axle, to x = 0.`);
  } else if (d > 1 && !m.fits.includes("drone"))
    warn(
      `Nothing is at the plug: the nearest solid, "${first.id}", is ${d.toFixed(1)}u from the origin. ${m.fits.includes("hand") ? "Put the grip there." : "Put a mounting foot there, from y = -1 up."}`,
    );
  const loose = floating(solids, [first], (s) => s.box),
    turns = [0, 90, 180, 270].map((x) => ({ [first.bone]: new THREE.Matrix4().makeRotationX((x * Math.PI) / 180) })); // who knows how it will be worn
  seams(solids, new Set(loose.flatMap((l) => l.all)), warn);
  flicker(solids, eyesOn(solids, turns), warn);
  for (const l of loose) if (!l.solid.mirrored) warn(hanging(l));
  if (m.hold === "gun" && hi[2]! > 39)
    warn(
      `The barrel ends at z = ${hi[2]!.toFixed(0)}. A gun in one hand points at the floor when the arm hangs and cuts it past z = 38; only blades may use the room beyond.`,
    );
  if (m.second) checkSecond(m, m.second, solids, warn);
  checkMuzzles(m, solids, warn);
  for (const { play, at } of placesOf(m.effects)) {
    const away = all.distanceToPoint(new THREE.Vector3(...at));
    if (away > 6) warn(`The effect "${play}" starts at [${at}], ${away.toFixed(1)}u away from the module. Bring "at" to where it comes out.`);
  }
  if (triangles > LIMITS.module) warn(`${triangles} triangles; keep a module under ${LIMITS.module}.`);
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
  for (const f of cueFaults(bp?.effects, null, library.effects)) err(f);
  if (errors.length) return { errors, warnings, report: null };

  const solids: Measured[] = [],
    extras: Measured[] = []; // the parts of a form: hidden on the robot
  let triangles = 0;
  const area: Record<string, number> = {};
  const assembly = assemble(bp, loadout, library);
  let blind = false; // something cannot be built, so nothing can be measured. A part that is only too big can.
  for (const [from, module] of new Map(assembly.chunks.flatMap((c) => (c.module ? [[c.from, c.module] as const] : [])))) {
    const r = validateModule(module, library.effects);
    blind ||= !r.report;
    for (const e of r.errors) err(`modules/${from}.ts: ${e}`);
    for (const w of r.warnings) warn(`modules/${from}.ts: ${w}`);
  }
  for (const s of expand(assembly)) {
    try {
      const r = pointsOf(s);
      if (!isFormBone(s.bone)) triangles += r.triangles; // those of a form show only when what he carries does not
      if (!s.frame && !s.gear) for (const [k, v] of Object.entries(r.area)) area[k] = (area[k] ?? 0) + v;
      (isFormBone(s.bone) ? extras : solids).push({ ...s, pts: r.pts, rest: boxOf(r.pts).translate(new THREE.Vector3(...BONE[s.bone].world)) });
    } catch (e) {
      blind = true;
      err(`"${s.id}": ${(e as Error).message}.`);
    }
  }
  if (blind) return { errors, warnings, report: null };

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
  const wide = (s: Measured) => s.rest.max.x - s.rest.min.x,
    heads = body.filter((s) => s.bone === "head"),
    thick = heads.filter((s) => thinnest(s.pts) > 5),
    mass = thick.filter((s) => wide(s) > Math.max(...thick.map(wide)) * 0.4); // a horn or a comb is not head
  const headBox = mass.reduce((b, s) => b.union(s.rest), new THREE.Box3());
  const share = mass.length ? (headBox.max.y - headBox.min.y) / headBox.max.y : 0;
  if (!mass.length) warn("The head has no solid armour (nothing thicker than 5u).");
  else if (share < LIMITS.headShare[0])
    warn(`The head is ${(share * 100).toFixed(1)}% of the height; SD wants 28-45%. Make it bigger. Thin parts and narrow crests do not count.`);
  else if (share > LIMITS.headShare[1])
    warn(
      `The head is ${(share * 100).toFixed(1)}% of the height (parts thinner than 5u, or narrower than 40% of the widest one, do not count); above 45% it swallows the body. Its top is "${mass.reduce((a, b) => (b.rest.max.y > a.rest.max.y ? b : a)).id}".`,
    );

  const air = headGap(solids);
  if (heads.length && air > LIMITS.neck)
    warn(
      `The head floats: there are ${air.toFixed(0)}u of air between it and the body. Move the head's armour ${Math.round(air)}u down, let its chin or the collar of the chest fill the gap, or take "neck" out of omitFrame.`,
    );

  const visible = eyesOn(
    solids.filter((s) => !s.gear), // a person may take the weapon away
    moments(assembly),
  );
  // The harness hides the inner head under the helmet, if there is any room for it.
  const helmets = heads.map((s) => skinOf(solidGeometry(s).flatMap(({ geometry }) => floats(geometry)))),
    bald = (loadout.base || !heads.length ? [] : solids.filter((s) => s.frame && isSkull(s)))
      .flatMap(facets)
      .filter(({ at, n }) => !helmets.some((h) => inside(at, h)) && visible("head", at, n));
  if (bald.reduce((sum, d) => sum + d.size, 0) > 4) {
    const [x, y, z] = bald
      .reduce((sum, d) => sum.add(d.at), new THREE.Vector3())
      .divideScalar(bald.length)
      .toArray()
      .map(Math.round);
    warn(
      `The inner head shows through the helmet near [${x}, ${y}, ${z}]: there is no room to hide it, not even at 60% of its size. Make the solids of the head thicker there, or put a dark solid behind the face.`,
    );
  }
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
        const held = () =>
          solids.some((o) => o.bone !== bone && !o.gear && gapOf(o.rest, first.rest) < 1.5 && airBetween(o as Shaped, first as Shaped) < 1.5);
        if (d > 7 && !held())
          warn(
            `"${first.id}" starts ${d.toFixed(1)}u from its joint (${bone}) and touches nothing else, so it will look detached. Reach for the joint.`,
          );
      }
    }
    const loose = floating(
      here.filter((s) => !s.gear),
      [...seen],
      (s) => s.rest,
    );
    if (loadout.base) continue; // a loadout only wears finished parts
    seams(here, new Set(loose.flatMap((l) => l.all)), warn);
    flicker(
      here.filter((s) => !s.gear),
      visible,
      (t) => warnings.includes(t) || warn(t), // left and right are one fault
    );
    for (const l of loose) if (!l.solid.mirrored) warn(`On ${bone}, ${hanging(l)}`);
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
          return [
            p < a - LIMITS.slack && `${k} reaches ${p.toFixed(1)}, limit ${a}`,
            q > b + LIMITS.slack && `${k} reaches ${q.toFixed(1)}, limit ${b}`,
          ].filter(Boolean);
        });
      if (over.length)
        err(`"${s.id}" leaves the room of a free shape on ${s.bone}: ${over.join("; ")}. Make it smaller, or hang the far part on another bone.`);
    }
  for (const s of own) {
    const far = Math.max(Math.abs(s.rest.min.x), Math.abs(s.rest.max.x), Math.abs(s.rest.min.z), Math.abs(s.rest.max.z));
    if (far > LIMITS.reach && !s.gear)
      warn(`"${s.id}" reaches ${far.toFixed(0)}u from the middle; past ${LIMITS.reach}u it will not fit the camera or a game's hitbox.`);
  }
  const budget = loadout.base ? LIMITS.refit : LIMITS.triangles;
  if (triangles > budget) {
    const sum = (key: (s: Measured) => string) => {
      const count: Record<string, number> = {};
      for (const s of solids) count[key(s)] = (count[key(s)] ?? 0) + solidGeometry(s).reduce((n, { geometry }) => n + floats(geometry).length / 9, 0);
      return Object.entries(count)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([id, n]) => `"${id}" ${n}`)
        .join(", ");
    };
    warn(
      `${triangles} triangles, with frame and gear; the budget is ${budget}. Most are in ${sum((s) => (s.frame ? "frame" : (s.gear ?? s.slot.replace(/\.R$/, ".L"))))}. The heaviest parts: ${sum(plainId)}. Use fewer "sides" or segments, first where the part is small.`,
    );
  }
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

  if (motion)
    for (const [slot, cut] of standing(assembly)) {
      if (cut.share < LIMITS.stuck) continue;
      const by = [...cut.by].sort((a, b) => b[1] - a[1])[0]![0];
      warn(
        `As it stands, ${Math.round(cut.share * 100)}% of "${assembly.chunks.find((c) => c.slot === slot)!.from}" is inside other parts, most of it in "${by}", so it looks cut off. ${unstick(bp, loadout, library, slot) || `No place within reach of its strap clears it: make "${by}" or the shield smaller where they meet, or give the shield a longer strap and move it out.`}`,
      );
    }

  const mask = motion ? masked(assembly) : null;
  if (mask && mask.share > LIMITS.mask)
    warn(
      `"${mask.by}" hides ${Math.round(mask.share * 100)}% of the eyes when the mech just stands there. Turn its narrow side to the front, make it slimmer where it passes the face, or let a blade lean away from it (its parts further to -y). If it is a pole for two hands, "second" ahead of the grip ([0, 0, 16]) carries it low and across the body.`,
    );
  if (motion)
    for (const c of assembly.chunks) {
      if (
        SLOTS[c.slot as SlotName]?.type !== "arm" ||
        strapped(
          solids.map((s) => ({ s, pts: s.pts })),
          c.slot,
        )
      )
        continue;
      const p = (c.mount || undefined)?.pos ?? [0, 0, 0];
      warn(
        `"${c.from}" does not touch the arm, so it hangs in the air. Bring it closer with mounts: { "${c.slot}": { pos: ... } }: it is at [${p.join(", ")}] now, and a smaller z is nearer to the arm. Or give its back a longer strap.`,
      );
    }

  if (motion && !loadout.base) throughShoulder(solids, warn);
  const clashes = motion ? clashIn(solids, assembly, !!loadout.base) : [];
  const owner = (s: Measured) => assembly.chunks.find((k) => k.slot === s.slot)!.from;
  for (const c of clashes.slice(0, 8)) {
    const at = `In "${c.clip}" at ${c.time.toFixed(2)}s, "${c.a.id}" cuts ${c.depth.toFixed(1)}u into`,
      big = Math.ceil(c.depth - LIMITS.clip + 0.5);
    const yours = [c.a, c.b].flatMap((s, i): [Measured, 0 | 1][] => (s && (s.gear || !loadout.base) ? [[s, i as 0 | 1]] : []));
    if (!c.b) warn(`${at} the floor. ${c.calm ? `${capital(c.calm)}, or make` : "Make"} it ${big}u shorter.`);
    else
      warn(
        `${at} "${c.b.id}". ${
          c.fix
            ? `${c.fix}: tried, and it clears ${c.more ? `this and ${c.more} more clashes of it` : "this pair"} in every clip.${c.left ? ` Do it first: ${c.left} more may need another change after it.` : ""}${c.calm ? ` Or ${c.calm}: tried too.` : ""}`
            : c.calm
              ? `${capital(c.calm)}: tried, and it clears this pair in every clip.`
              : yours.length
                ? `No small move helps: make ${yours.map(([s, i]) => `"${plainId(s)}" near [${c.spots![i].join(", ")}]`).join(" or ")} about ${big}u smaller.`
                : bothOf(assembly.holds)
                  ? `Neither is part of a module. The weapon leads both arms, so move its "second" a little along the bar.`
                  : owner(c.a) === owner(c.b)
                    ? `Both are armour of ${owner(c.a)}, and a refit cannot move it: mend it in mechs/${owner(c.a)}.ts, or take the armour of another mech for one of them.`
                    : `Neither is part of a module. Take the armour of another mech for one of them.`
        }`,
      );
  }
  if (clashes.length > 8) warn(`...and ${clashes.length - 8} more pairs clash in motion.`);

  const modes: Record<string, unknown> = {};
  for (const [form, mode] of Object.entries(bp.modes ?? {}) as [FormName, Mode][]) {
    const off = slotsOf(form, true).filter((slot) => !assembly.chunks.some((c) => c.slot === slot)),
      types = [...new Set(off.map((slot) => SLOTS[slot].type))];
    for (const type of types) {
      const fit = Object.values(library.modules).filter((m) => m.fits.includes(type)).map((m) => m.name); // prettier-ignore
      const empty = off.filter((slot) => SLOTS[slot].type === type),
        where = empty.length > 1 ? type : empty[0]; // one wheel may be missing
      warn(
        `Mode "${form}" is off: slot "${where}" is empty (${SLOT_TYPES[type].what}). ${fit.length ? `Fill it with ${fit.slice(0, 6).join(", ")}, or draw one: ` : "Draw one: "}bun run new module <name> ${type} M.`,
      );
    }
    modes[form] = checkMode(form, mode, [...solids, ...extras.filter((s) => s.bone.startsWith(`${form}-`))], assembly.body(form), warn);
  }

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
        if (open < (s.part.shape === "free" ? 0.04 : 0.12))
          // an inlay is sunk on purpose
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
          `The ${region} is plain next to the finished mechs. Open docs/assets/gallery/kestrel.jpg beside your sheet: which of these is missing or unclear: ${what}?`,
        );
    }
    for (const s of own) {
      const at = lopsided(s);
      if (at)
        hints.push(
          `"${s.id}" is the same left and right, but in one place: its mesh near ${at.join(" is not like ")}. If one of the two is a wrong point, mend it; if it is meant, say so in its "note".`,
        );
    }
    const flat = worth(own.filter((s) => !s.gear && !s.bone.endsWith(".R")));
    const plain = (["head", "chest", "shoulder.L", "foreArm.L", "lowerLeg.L", "foot.L"] as Bone[]).filter(
      (b) => body.filter((s) => s.bone === b && !s.mirrored).length === 1 && body.find((s) => s.bone === b)!.part.shape !== "free",
    );
    if (flat < 45)
      hints.push(
        `The armour still reads as a sketch.${plain.length ? ` Still one plain block: ${plain.join(", ")}.` : ""} Go back to pass 2: change the big shapes until the concept is clear, and make the one or two that carry it "free" shapes. Then the face, then detail. Rivets do not help.`,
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
const HOVER = new Set(["jump", "dodge-left", "dodge-right"]); // the shared clips that leave the floor on purpose, apart from modes

/** Two solids that meet in some shared clip, and the smallest move that really ends it. */
interface Clash {
  clip: string;
  time: number;
  a: Measured;
  b: Measured | null; // null is the floor
  depth: number;
  fix?: string;
  /** Or let the plate swing less. */
  calm?: string;
  /** How many other clashes of that module the same change ends, and how many it leaves. */
  more?: number;
  left?: number;
  /** Where they meet, in the numbers the two parts are written in. */
  spots?: [Vec3, Vec3];
}
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const plainId = (s: Placed) => s.id.replace(/[#'].*/, "");
/** How often in a second a move is looked at. A heavy blade falls in a tenth of a second: 8 looks at a whole move missed clashes of 8u. */
const LOOKS = 20;
/** Samples every shared clip this robot has. A refit may move its modules, but not the armour: that belongs to another file. Modes are judged by checkMode. */
function clashIn(
  solids: Measured[],
  { holds, guns, chunks, body, loose }: Pick<Assembly, "holds" | "guns" | "chunks" | "body" | "loose">,
  refit: boolean,
  probe = false,
): Clash[] {
  const worst = new Map<string, Clash>(),
    groups: Record<string, Measured[]> = {};
  for (const s of solids) {
    const g = GROUP(s.bone);
    if (g && !s.frame) (groups[g] ??= []).push(s);
  }
  const note = (c: Clash) => {
    const k = [c.a, c.b].map((s) => s && plainId(s)).join("|"); // one line per thing in the way, not one per copy
    if (c.depth > (worst.get(k)?.depth ?? 0)) worst.set(k, c);
  };
  const place = (s: Measured, M: THREE.Matrix4): Posed => {
    const pts = s.pts.map((p) => p.clone().applyMatrix4(M));
    return { pts, box: boxOf(pts), axes: axesOf(M) };
  };
  // What already overlaps at rest is built that way (a strap in a gauntlet, a collar under a chin).
  const atRest = new Map<string, number>(),
    M0 = worldMatrices({ q: Object.fromEntries(BONES.map((b) => [b.name, new THREE.Quaternion()])) as Sample["q"], at: {} }),
    restDepth = (a: Measured, b: Measured): number => {
      const k = a.id + "|" + b.id;
      if (!atRest.has(k)) atRest.set(k, overlap(place(a, M0[a.bone]), place(b, M0[b.bone])).depth);
      return atRest.get(k)!;
    };
  const frames = Object.entries(clipsOf({ holds, guns, body, loose })).flatMap(([clip, c]) => {
    const steps = Math.round(c.time * LOOKS);
    return Array.from({ length: steps + 1 }, (_, i) => {
      const time = (c.time * i) / steps;
      return {
        clip,
        time,
        hovers: HOVER.has(clip) && time >= c.time * 0.25 && time <= c.time * 0.75,
        m: worldMatrices(sample(c, time)),
        live: new Map<Measured, Posed>(),
      };
    });
  });
  type Frame = (typeof frames)[number];
  const get = (f: Frame, s: Measured): Posed => {
    let w = f.live.get(s);
    if (!w) f.live.set(s, (w = place(s, f.m[s.bone])));
    return w;
  };
  /** The same solid, moved by `d` in the space of its bone. */
  const shifted = (P: Posed, M: THREE.Matrix4, d?: V | null): Posed => {
    if (!d) return P;
    const w = d.clone().transformDirection(M).multiplyScalar(d.length());
    return { pts: P.pts.map((p) => p.clone().add(w)), box: P.box.clone().translate(w), axes: P.axes };
  };
  /** How deep a pair meets in a frame when `by` moves some of the solids; 0 if it is let pass. */
  const depthAt = (f: Frame, a: Measured, b: Measured, pass: number, by?: (s: Measured) => V | null): number => {
    const [A, B] = [a, b].map((s) => {
      const d = by?.(s),
        P = get(f, s);
      if (!d) return { P, M: f.m[s.bone] };
      return { P: shifted(P, f.m[s.bone], d), M: f.m[s.bone].clone().multiply(new THREE.Matrix4().makeTranslation(d)) };
    }) as [{ P: Posed; M: THREE.Matrix4 }, { P: Posed; M: THREE.Matrix4 }];
    if (!A.P.box.intersectsBox(B.P.box)) return 0;
    const { depth } = overlap(A.P, B.P);
    if (depth <= pass) return 0;
    // What moves has moved at rest too.
    const [ma, mb] = [a, b].map((s) => by?.(s)),
      rest = ma || mb ? overlap(shifted(place(a, M0[a.bone]), M0[a.bone], ma), shifted(place(b, M0[b.bone]), M0[b.bone], mb)).depth : restDepth(a, b);
    return depth - rest <= pass * 0.7 || !meet(a, A.P, A.M, b, B.P, B.M) ? 0 : depth;
  };
  const pairs = PAIRS.flatMap(([ga, gb]) => (groups[ga] ?? []).flatMap((a) => (groups[gb] ?? []).map((b): [Measured, Measured] => [a, b])));
  for (const f of frames) {
    for (const [a, b] of pairs) {
      const depth = depthAt(f, a, b, LIMITS.clip);
      if (depth) note({ clip: f.clip, time: f.time, a, b, depth });
    }
    if (!f.hovers)
      for (const s of solids)
        if (!s.frame && !/Leg|foot|skirt|hips/.test(s.bone)) {
          const y = get(f, s).box.min.y;
          if (y < -4) note({ clip: f.clip, time: f.time, a: s, b: null, depth: -y });
        }
  }
  const found = [...worst.values()].sort((a, b) => b.depth - a.depth);
  if (probe) return found;
  const meeting = ({ clip, time, a }: Clash, b: Measured): [Vec3, Vec3] => {
    const { m } = frames.find((f) => f.clip === clip && f.time === time)!,
      bits = (s: Measured) => piecesOf(s).map((q) => boxOf(q.map((v) => v.clone().applyMatrix4(m[s.bone])))),
      other = bits(b),
      room = new THREE.Box3();
    for (const x of bits(a)) for (const y of other) if (x.intersectsBox(y)) room.union(x.clone().intersect(y));
    return [a, b].map((s) => {
      const at = room.getCenter(new THREE.Vector3()).applyMatrix4(m[s.bone].clone().invert());
      if (s.gear)
        at.applyMatrix4(
          chunks
            .find((c) => c.slot === s.slot)!
            .at!.clone()
            .invert(),
        );
      return [s.mirrored ? -at.x : at.x, at.y, at.z].map(Math.round);
    }) as unknown as [Vec3, Vec3];
  };

  // An agent does what a message says, so try it first: the smallest move that ends this clash and starts no other.
  const strap = (slot: string) => chunks.find((c) => c.slot === slot);
  /** Do the solids on the bone of `s` still hang on something when some have moved? What floated before is told elsewhere. */
  const stillHeld = (s: Measured, by: (o: Measured) => V | null) => {
    const frame = solids.filter((o) => o.bone === s.bone && o.frame),
      here = solids.filter((o) => o.bone === s.bone && o.slot === s.slot && !o.frame),
      loose = (list: Measured[]) =>
        floating([...frame, ...list], frame.length ? frame : list.slice(0, 1), (o) => boxOf(o.pts)).flatMap((f) => f.all.map((o) => o.id)),
      before = loose(here),
      moved = here.map((o) => {
        const d = by(o);
        return d ? { ...o, matrix: new THREE.Matrix4().makeTranslation(d).multiply(o.matrix), pts: o.pts.map((p) => p.clone().add(d)) } : o;
      });
    return loose(moved).every((id) => before.includes(id) && !here.some((o) => o.id === id && by(o)));
  };
  /** What a person can move: a part by its "pos" (copies and the mirrored one follow), a shield by its mount. Never a thing in a hand. */
  const lever = (s: Measured) => {
    const shield = s.gear && SLOTS[s.slot as SlotName]?.type === "arm";
    if (s.hold || (refit && !s.gear) || (s.part.copies?.orbit && !shield)) return null;
    const held = shield ? new THREE.Matrix4().extractRotation(seatOf({ slot: s.slot as SlotName })) : null,
      // Free parts put in the same place, such as a cloth and its inlay, are one thing: they go together.
      kin = (o: Measured) =>
        o.part === s.part ||
        (!!s.part.pos &&
          o.bone === s.bone &&
          [o, s].every((x) => x.part.shape === "free" && !x.part.weld) &&
          [o, s].map((x) => JSON.stringify([x.part.pos, x.part.rot])).every((x, _, all) => x === all[0])),
      names = [...new Set(solids.filter((o) => o.gear === s.gear && !o.frame && kin(o)).map((o) => o.part.name))],
      moves = (o: Measured) => (shield ? o.slot === s.slot : o.gear === s.gear && names.includes(o.part.name)),
      // A module's parts are written in the module's own directions, and a pair sits mirrored on the two sides.
      turned = (o: Measured, v: V) => (o.gear && !shield ? v.applyMatrix4(new THREE.Matrix4().extractRotation(strap(o.slot)!.at!)) : v);
    return {
      moves,
      by: (v: Vec3) => (o: Measured) =>
        !moves(o) ? null : held ? new THREE.Vector3(...v).applyMatrix4(held) : turned(o, new THREE.Vector3(o.mirrored ? -v[0] : v[0], v[1], v[2])),
      holds: (v: Vec3) =>
        shield
          ? strapped(
              solids.map((o) => ({ s: o, pts: o.pts, by: moves(o) ? new THREE.Vector3(...v).applyMatrix4(held!) : null })),
              s.slot,
            )
          : (!v[1] || !s.bone.startsWith("foot")) && // the sole stays on the ground
            stillHeld(s, (o) => (moves(o) ? turned(o, new THREE.Vector3(o.mirrored ? -v[0] : v[0], v[1], v[2])) : null)),
      say: (v: Vec3) => {
        if (!shield)
          return `Add [${v.join(", ")}] to the "pos" of ${names.map((n) => `"${n}"`).join(" and ")}${s.gear ? ` in modules/${s.gear}.ts` : ""}`;
        const mount = strap(s.slot)?.mount || undefined,
          p = (mount?.pos ?? [0, 0, 0]).map((n, i) => +(n + v[i]!).toFixed(1));
        return `Set mounts: { "${s.slot}": { pos: [${p.join(", ")}]${mount?.rot ? `, rot: [${mount.rot.join(", ")}]` : ""} } }`;
      },
    };
  };
  /** Or the whole module, by its hardpoint, both sides at once. It must keep hold of the armour under it. */
  const rail = (s: Measured) => {
    const type = SLOTS[s.slot as SlotName]?.type,
      at = strap(s.slot)?.at,
      mount = strap(s.slot)?.mount || undefined;
    if (!s.gear || s.hold || !type || type === "arm" || type === "drone" || !at) return null;
    const moves = (o: Measured) => o.gear === s.gear && SLOTS[o.slot as SlotName]?.type === type,
      by = (v: Vec3) => (o: Measured) => (moves(o) ? new THREE.Vector3(o.slot.endsWith(".R") ? -v[0] : v[0], v[1], v[2]) : null),
      mine = solids.filter((o) => o.slot === s.slot),
      home = solids.filter((o) => !o.gear && o.bone === s.bone),
      p = new THREE.Vector3().setFromMatrixPosition(at);
    if (s.slot.endsWith(".R")) p.x *= -1;
    const held = (v: Vec3) =>
        mine.some((o) => {
          const d = by(v)(o)!,
            { box, axes, pts } = place(o, M0[o.bone]),
            moved = { pts: pts.map((q) => q.clone().add(d)), box: box.clone().translate(d), axes };
          return home.some((h) => overlap(moved, place(h, M0[h.bone])).depth > 0.3);
        }),
      adrift = !held([0, 0, 0]);
    return {
      moves,
      by,
      holds: (v: Vec3) => (adrift || held(v)) && (!v[0] || !!SLOTS[s.slot as SlotName].side), // a pack stays in the middle
      say: (v: Vec3) => {
        const pos = p.toArray().map((n, i) => +(n + v[i]!).toFixed(1));
        return `Set mounts: { ${type}: { pos: [${pos.join(", ")}]${mount?.rot ? `, rot: [${mount.rot.join(", ")}]` : ""} } }, which moves the whole "${s.gear}"`;
      },
    };
  };
  const along = (sizes: number[]) =>
      sizes.flatMap((n) => [0, 1, 2].flatMap((k) => [n, -n].map((d) => [0, 1, 2].map((i) => (i === k ? d : 0)) as unknown as Vec3))),
    steps = along([1, 1.5, 2, 3, 4]),
    slides = [
      ...along([1, 2, 3, 4, 6, 8]),
      ...[-4, 4].flatMap((a) =>
        [-4, 4].flatMap((b): Vec3[] => [
          [a, b, 0],
          [a, 0, b],
          [0, a, b],
        ]),
      ),
    ];
  const same = (p: [Measured, Measured | null], c: Clash) => plainId(p[0]) === plainId(c.a) && (p[1] && plainId(p[1])) === (c.b && plainId(c.b));
  // A weapon in both hands leads the arms. If it cuts an arm, the other fist may sit in the wrong place on the bar.
  const led = Object.entries(holds).find(([, h]) => h.second),
    cutsArm = (c: Clash) => !!c.b && [c.a, c.b].some((s) => s.hold) && [c.a, c.b].some((s) => /^(foreArm|hand|upperArm)/.test(s.bone));
  if (led && found.some(cutsArm)) {
    const [slot, h] = led,
      [x, y, z] = h.second!.at;
    for (const d of [-1.5, 1.5, -3, 3]) {
      const at: Vec3 = [x, y, +(z + d).toFixed(1)];
      if (Math.abs(at[2]) < 7 || Math.abs(at[2]) > 20) continue;
      const left = clashIn(solids, { chunks, guns, body, loose, holds: { ...holds, [slot]: { ...h, second: { ...h.second!, at } } } }, refit, true);
      if (left.some(cutsArm) || left.length >= found.length) continue;
      const mine = found.filter(cutsArm);
      Object.assign(mine[0]!, { fix: `Set second: { at: [${at.join(", ")}] } in modules/${strap(slot)!.from}.ts`, more: mine.length - 1 });
      return found.filter((c) => !cutsArm(c) || c === mine[0]); // the arms move, so the other lines wait for the next look
    }
  }
  // A module that meets things is in the wrong place, so first try to move all of it: the smallest move that ends most.
  const settled = new Set<Clash>();
  for (const gear of new Set(found.flatMap((c) => [c.a.gear, c.b?.gear]).filter((g) => g))) {
    const its = found.filter((c) => c.b && !settled.has(c) && (c.a.gear === gear || c.b.gear === gear)),
      first = its.flatMap((c) => [c.a, c.b!]).find((s) => s.gear === gear),
      l = first && (rail(first) ?? (SLOTS[first.slot as SlotName]?.type === "arm" ? lever(first) : null));
    if (!l) continue;
    const mine = pairs.filter((p) => l.moves(p[0]) || l.moves(p[1])),
      known = mine.filter((p) => found.some((o) => o.b && same(p, o))),
      rest = mine.filter((p) => !known.includes(p));
    let best = { v: null as Vec3 | null, ends: [] as Clash[] };
    for (const v of slides) {
      if (best.ends.length === its.length) break;
      if (!l.holds(v)) continue;
      const by = l.by(v),
        free = (list: typeof pairs) => frames.every((f) => list.every(([a, b]) => !depthAt(f, a, b, LIMITS.clip - 0.3, by))),
        ends = its.filter((c) => free(known.filter((p) => same(p, c))));
      if (ends.length > best.ends.length && ends.length >= its.length / 2 && free(rest)) best = { v, ends };
    }
    if (!best.v) continue;
    best.ends[0]!.fix = l.say(best.v);
    best.ends[0]!.more = best.ends.length - 1;
    best.ends[0]!.left = its.length - best.ends.length;
    for (const c of its) settled.add(c);
  }
  const told = found.filter((c) => c.fix || !settled.has(c));
  for (const c of told.slice(0, 8)) {
    if (!c.b || c.fix) continue;
    const both = [c.a, c.b] as const,
      mine = pairs.filter((p) => same(p, c)),
      tries = [
        ...steps.flatMap((v) => both.map(lever).flatMap((l) => (l ? [{ v, l }] : []))),
        ...slides.flatMap((v) => both.map(rail).flatMap((l) => (l ? [{ v, l }] : []))),
      ];
    for (const { v, l } of tries) {
      const by = l.by(v),
        clear = (list: [Measured, Measured][], move = by) => frames.every((f) => list.every(([a, b]) => !depthAt(f, a, b, LIMITS.clip - 0.3, move)));
      if (!clear(mine) || !l.holds(v)) continue;
      // A welded part does not only move: its back stays on the body, so it gets longer or shorter. Look at the real one.
      const real = new Map<Measured, Measured>();
      const alone = (s: Measured) => !solids.some((o) => o.part.name === s.part.weld && o.gear === s.gear && by(o));
      for (const s of mine.flat()) if (s.remade && by(s) && alone(s) && !real.has(s)) real.set(s, measured(s.remade(by(s)!)));
      const made = new Set(real.values()),
        now = (list: [Measured, Measured][]) => list.map(([a, b]): [Measured, Measured] => [real.get(a) ?? a, real.get(b) ?? b]),
        move = (s: Measured) => (made.has(s) ? new THREE.Vector3() : by(s));
      if (real.size && !clear(now(mine), move)) continue;
      const others = pairs.filter((p) => !same(p, c) && (l.moves(p[0]) || l.moves(p[1])) && !found.some((o) => o.b && same(p, o)));
      if (!clear(now(others), move)) continue;
      c.fix = l.say(v);
      break;
    }
  }
  // A plate that swings less may end it too. Often one plate meets many things, so each try is kept.
  const calmed = new Map<string, Clash[]>();
  for (const c of told.slice(0, 8)) {
    const plate = [c.a, c.b].find((s) => s && !s.gear && plateOf(s.bone) in LOOSE),
      now = plate ? (loose[plate.bone] ?? 1) : 0;
    if (!plate || !now) continue;
    const name = plateOf(plate.bone);
    for (const share of [0.6, 0.3, 0].map((x) => +(x * now).toFixed(2))) {
      const key = `${name} ${share}`,
        sides = Object.fromEntries(BONES.filter((b) => plateOf(b.name) === name && loose[b.name] !== 0).map((b) => [b.name, share])),
        left = calmed.get(key) ?? clashIn(solids, { chunks, guns, holds, body, loose: { ...loose, ...sides } }, refit, true);
      calmed.set(key, left);
      if (left.length >= found.length || left.some((o) => same([o.a, o.b], c))) continue;
      c.calm = `set loose: { ${name}: ${share} } in mechs/${chunks.find((k) => k.slot === plate.slot)!.from}.ts, so that it swings less`;
      break;
    }
  }
  for (const c of told.slice(0, 8)) if (c.b && !c.fix && !c.calm) c.spots = meeting(c, c.b);
  return told;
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
function piecesOf(s: Shaped): V[][] {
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
function meet(a: Measured, A: Posed, Ma: THREE.Matrix4, b: Measured, B: Posed, Mb: THREE.Matrix4): boolean {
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
function bvhOf(s: Placed): MeshBVH {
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
function sunk(a: Measured, Ma: THREE.Matrix4, b: Measured, Mb: THREE.Matrix4): number {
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
/** What he carries goes away in a fold. */
const hides = (s: Placed) => /^(grip|shield)/.test(s.bone) && !!s.gear;
/** Does the folded mech read as the other thing? */
function checkMode(form: FormName, mode: Mode, solids: Measured[], body: Lump[], warn: Say) {
  const m = worldMatrices(modeAt(form, mode)),
    say: Say = (t) => warn(`Mode "${form}": ${t}`);
  const put = solids
    .filter((s) => !hides(s))
    .map((s) => {
      const pts = s.pts.map((p) => p.clone().applyMatrix4(m[s.bone]));
      return { s, pts, box: boxOf(pts), axes: axesOf(m[s.bone]) };
    });
  const armour = put.filter((p) => !p.s.gear),
    all = put.reduce((b, p) => b.union(p.box), new THREE.Box3()),
    z = all.getSize(new THREE.Vector3());
  const [wide, tall, long] = z.toArray().map(Math.round) as [number, number, number];
  let drags = false;
  if (form === "ship") {
    if (long < tall * 1.6)
      say(
        `it is ${long}u long but ${tall}u tall, so it still reads as a robot lying down. Flatten it: length should be 1.6 times the height or more.`,
      );
  } else {
    // The top gun and a horn may stick out; the body has to lie low and wide.
    const hull = armour.reduce((b, p) => b.union(p.box), new THREE.Box3()),
      lowest = armour.reduce((a, b) => (b.box.min.y < a.box.min.y ? b : a)).s,
      low = hull.min.y,
      { pos } = modeBones(form, mode).hips!;
    drags = low < 1;
    if (drags)
      say(
        `the body drags on the ground: "${plainId(lowest)}" on ${lowest.bone} is at y = ${low.toFixed(1)}. If only this part hangs low, fold ${lowest.bone} up. If the whole body does, raise it: hips: { pos: [${pos[0]}, ${Math.ceil(pos[1] + 3 - low)}, ${pos[2]}] }.`,
      );
    if (hull.max.y > Math.max(wide, long))
      say(
        `the body is ${Math.round(hull.max.y)}u high, and the tank only ${wide}u wide and ${long}u long, so it reads as a robot that sits. Fold down what stands up.`,
      );
  }

  // Look from dead ahead: what does the eye meet? A face there gives the trick away.
  const seen: Record<string, number> = {},
    a = new THREE.Vector3(),
    dir = new THREE.Vector3(0, 0, -1),
    hit = new THREE.Vector3(),
    N = 15;
  let hits = 0;
  const front = armour.reduce((b, p) => b.union(p.box), new THREE.Box3());
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      a.set(-16 + (32 * (i + 0.5)) / N, front.min.y + ((front.max.y - front.min.y) * (j + 0.5)) / N, 300);
      const ray = new THREE.Ray(a, dir);
      let best = -Infinity,
        who: Measured | null = null;
      for (const p of armour) {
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
  if (form === "ship" && !want && (seen.head ?? 0) / hits > 0.35)
    say(
      `the robot's head is ${Math.round((seen.head / hits) * 100)}% of the view from ahead. Slide a cowl over it (often "back" or "chest"), tuck it in, or say "nose": "head" if it is meant to be the figurehead.`,
    );

  // Its own moves must not go through the ground.
  let sunk: { by: number; s?: Measured; clip: string } = { by: 0, clip: "" };
  for (const [clip, c] of Object.entries(modeClips({ modes: { [form]: mode }, body: () => body })).filter(([k]) => !/^(to|from)-/.test(k)))
    for (let i = 0; i <= 12; i++) {
      const M = worldMatrices(sample(c, (c.time * i) / 12));
      for (const { s } of put) {
        const low = Math.min(...s.pts.map((p) => p.clone().applyMatrix4(M[s.bone]).y));
        if (-low > sunk.by) sunk = { by: -low, s, clip };
      }
    }
  if (sunk.s && sunk.by > 1 && !drags)
    say(
      `in "${sunk.clip}", "${plainId(sunk.s)}" on ${sunk.s.bone} goes ${sunk.by.toFixed(1)}u through the ground. ${
        form === "ship"
          ? `Let him fly higher: hips: { pos: [${modeBones(form, mode)
              .hips!.pos.map((v, i) => (i === 1 ? Math.ceil(v + sunk.by) : v))
              .join(", ")}] }${sunk.s.gear ? ", or give him a smaller part" : ""}.`
          : sunk.s.gear
            ? "Give him a smaller part, or move its place with mounts."
            : `Fold ${sunk.s.bone} higher.`
      }`,
    );

  const told = new Set<Chunk>();
  for (const p of put)
    if (isFormBone(p.s.bone) && p.s.chunk.module?.muzzles?.length && p.s.chunk.at && !told.has(p.s.chunk)) {
      told.add(p.s.chunk);
      const d = new THREE.Vector3(0, 0, 1).transformDirection(m[p.s.bone].clone().multiply(p.s.chunk.at));
      if (d.z < 0.7)
        say(
          `"${p.s.gear}" on ${p.s.slot} points ${Math.abs(d.y) > 0.7 ? (d.y > 0 ? "up" : "down") : d.z < -0.7 ? "backward" : "sideways"}; guns should face forward. Turn it: mounts: { "${p.s.slot}": { rot: [...] } }, degrees.`,
        );
    }

  // Pieces may nest, but limbs must not end up inside each other.
  const by: Record<string, typeof put> = {};
  for (const p of put) {
    const g = GROUP(p.s.bone);
    if (g && !p.s.frame) (by[g] ??= []).push(p);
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
  // What the form adds: it has to sit on the body, and it has to show.
  const added = Map.groupBy(
      put.filter((p) => isFormBone(p.s.bone)),
      (p) => p.s.slot,
    ),
    skin = armour.map(({ s }) => solidGeometry(s).flatMap(({ geometry }) => [...floats(geometry.applyMatrix4(m[s.bone]))]));
  for (const [slot, parts] of added) {
    if (slot.startsWith("tank-wheel") && Math.abs(parts[0]!.s.chunk.at!.elements[12]!) < 1) {
      say(
        `"${parts[0]!.s.gear}" on ${slot} found no hull at its side, so it stands under the middle. Lower the body (hips pos y), or hang armour beside the hips.`,
      );
      continue;
    }
    const gap = Math.min(...parts.flatMap((p) => armour.map((b) => apart(p, b)))),
      name = `"${parts[0]!.s.gear}" on ${slot}`;
    if (gap > LIMITS.loose) say(`${name} hangs in the air, ${gap.toFixed(1)}u from the body. Give it a longer foot, or put armour under it.`);
    const home = m[parts[0]!.s.bone].clone().invert(),
      hull = skin.map((t) => {
        const pts = Array.from({ length: t.length / 3 }, (_, i) => new THREE.Vector3().fromArray(t, i * 3).applyMatrix4(home));
        return { tris: pts.flatMap((p) => p.toArray()), box: boxOf(pts) };
      }),
      open = parts.reduce((sum, p) => sum + shown(p.s, hull), 0) / parts.length;
    if (open < LIMITS.sunk)
      say(
        `${name} is ${Math.round((1 - open) * 100)}% inside the body, so it hardly shows. Make it bigger or taller, or slide it along the hull to a place with less armour: mounts: { "${slot}": { pos: [...] } }.`,
      );
  }
  checkChange(form, mode, solids, body, say);
  // Where the big parts are now, so that shapes on different bones can be made to meet without sums by hand.
  const at: Record<string, string> = {};
  for (const p of put
    .filter((p) => !p.s.frame && !p.s.mirrored)
    .toSorted((a, b) => b.box.getSize(new THREE.Vector3()).length() - a.box.getSize(new THREE.Vector3()).length())
    .slice(0, 8))
    at[p.s.id] = (["x", "y", "z"] as const).map((k) => `${k} ${p.box.min[k].toFixed(0)}..${p.box.max[k].toFixed(0)}`).join(" ");
  return { size: z.toArray().map(Math.round), nose: want ?? lead, at };
}

/** Would the change work as a machine? Films it from the leap to the landing and looks for parts that pass through each other. */
type Through = { key: string; a: Measured; b: Measured; depth: number; at: number };
/** `start` is how far off it is already when he stands. */
type Thrown = { bone: Bone; gap: number; at: number; start: number };
/** Films the fold: which parts pass through each other on the way, and which leave the machine. */
function filmOf(form: FormName, mode: Mode, solids: Measured[], body: Lump[]): { through: Through[]; thrown: Thrown[] } {
  const N = 14,
    { leap, land, sample } = toForm(form, mode, {}, body);
  const by: Record<string, Measured[]> = {};
  for (const s of solids) {
    const g = s.frame || hides(s) ? null : GROUP(s.bone);
    if (g) (by[g] ??= []).push(s);
  }
  const look = (time: number) => {
    const m = worldMatrices(sample(time)),
      live = new Map<Measured, Posed>();
    return {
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
  };
  const film = Array.from({ length: N + 1 }, (_, i) => look(leap + ((land - leap) * i) / N));
  const worst = new Map<string, Through>();
  for (const [ga, gb] of PAIRS)
    for (const a of by[ga] ?? [])
      for (const b of by[gb] ?? []) {
        const deep = film.map(({ m, get }, i) => {
          const A = get(a),
            B = get(b);
          if (!A.box.intersectsBox(B.box)) return 0;
          const d = overlap(A, B).depth;
          if ((d <= LIMITS.pass && i % N) || !meet(a, A, m[a.bone], b, B, m[b.bone])) return 0;
          // The hull of a curved shell also fills its hollow, so a free shape is measured on its skin.
          if (a.part.shape !== "free" && b.part.shape !== "free") return d;
          const real = sunk(a, m[a.bone], b, m[b.bone]);
          return real > LIMITS.clip ? real : 0;
        });
        // Nesting at either end is the design, also if it is only just let pass; only what happens on the way counts.
        const top = Math.max(...deep),
          over = top - Math.max(deep[0]!, deep[N]!);
        if (top <= LIMITS.pass || over < 2.5) continue; // a little deeper than it ends is no fault
        const key = `${a.bone.slice(0, -2)}|${b.bone.slice(0, -2)}`;
        if (!worst.has(key) || worst.get(key)!.depth < top) {
          worst.set(key, { key, a, b, depth: top, at: deep.indexOf(top) / N });
        }
      }
  // Nothing may leave the machine: each moving bone's armour has to stay close to the rest of it all the way.
  const far = new Map<Bone, Thrown>();
  for (const bone of ["head", "back", "wing.L", "wing.R", "skirtB", "shoulder.L", "foreArm.L", "lowerLeg.L", "foot.L"] as Bone[]) {
    const own = solids.filter((s) => s.bone === bone && !s.gear),
      rest = solids.filter((s) => s.bone !== bone && !hides(s) && !s.bone.startsWith("drone"));
    if (!own.length) continue;
    const gapIn = ({ get, m }: ReturnType<typeof look>): number => {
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
      let gap = Infinity;
      search: for (const s of own)
        for (const o of rest) {
          if (gapOf(get(s).box, get(o).box) >= gap) continue;
          const d = Math.min(...split(s).flatMap((x) => split(o).map((y) => (gapOf(x.box, y.box) >= gap ? Infinity : apart(x, y)))));
          gap = Math.min(gap, d);
          if (gap <= LIMITS.loose) break search;
        }
      return gap;
    };
    for (const [i, view] of film.entries()) {
      const gap = gapIn(view);
      if (gap > LIMITS.loose && gap > (far.get(bone)?.gap ?? 0)) far.set(bone, { bone, gap, at: i / N, start: 0 });
    }
    if (far.has(bone)) far.get(bone)!.start = gapIn(look(0));
  }
  if (far.has("wing.L")) far.delete("wing.R");
  return { through: [...worst.values()].sort((x, y) => y.depth - x.depth), thrown: [...far.values()] };
}
function checkChange(form: FormName, mode: Mode, solids: Measured[], body: Lump[], say: Say) {
  const { through, thrown } = filmOf(form, mode, solids, body),
    before = through.length + thrown.length,
    all = modeBones(form, mode),
    latest = latestStart(form, mode, body);
  for (const [bone, { when }] of Object.entries(mode.bones ?? {}) as [Bone, Fold][])
    if (when !== undefined && when > latest(bone) + 0.02)
      say(
        `${bone} cannot start at ${when}: it is so heavy, or goes so far, that it would not be home when he lands. It starts at ${latest(bone)}, so write when: ${latest(bone)}, or start other parts earlier.`,
      );
  /** Tries one change on one of the bones, before anybody is told to make it. `good` looks at the new film. */
  const mend = (bones: Bone[], good: (now: ReturnType<typeof filmOf>) => boolean): string => {
    for (const [what, value] of TRIES)
      for (const bone of bones) {
        const own = all[bone];
        if (!own) continue;
        const edit: Partial<Fold> =
          typeof value !== "number"
            ? { via: { ...own.via, pos: value } }
            : { when: Math.min(latest(bone), +((what === "later" ? (own.when ?? NaN) : 0) + value).toFixed(2)) };
        if (edit.when !== undefined && (bone === "hips" || !(edit.when >= 0 && edit.when <= 1))) continue;
        const now = filmOf(form, { ...mode, bones: { ...mode.bones, [bone]: { ...mode.bones?.[bone as ArmourBone], ...edit } } }, solids, body);
        if (now.through.length + now.thrown.length < before && good(now))
          return `Give "${bone}" ${edit.via ? `via: { pos: [${edit.via.pos!.join(", ")}] }` : `when: ${edit.when}`}: tried, and it clears this.${what === "when" ? " It then moves alone, so look at the film. If that looks odd, change where it ends (pos) instead." : ""}`;
      }
    return "";
  };
  for (const [i, w] of through.slice(0, 4).entries()) {
    const bones = [...new Set([w.a, w.b].filter((s) => !s.gear).map((s) => s.bone.replace(/R$/, "L") as Bone))],
      fix = i < 2 && mend(bones, (now) => now.through.every((t) => t.key !== w.key && through.some((o) => o.key === t.key)));
    say(
      `on the way (${w.at.toFixed(2)} of the fold), "${w.a.id}" passes ${w.depth.toFixed(1)}u through "${w.b.id}". ${fix || (i < 2 ? `No other "via" or "when" on ${bones.join(" or ")} clears it, so the shapes are in each other's way: make one smaller where they meet, or end it in another place.` : "Settle the lines above first.")}`,
    );
  }
  // A part on a wrong route is often far out too. One fault, one line: first the route.
  let tried = 0;
  for (const w of through.length ? [] : thrown) {
    const off = w.start > LIMITS.loose,
      more = !off && w.at < 1 && ++tried <= 2,
      fix = more && mend([w.bone], (now) => !now.through.length && now.thrown.every((t) => t.bone !== w.bone));
    say(
      `on the way (${w.at.toFixed(2)} of the fold), the armour on ${w.bone} hangs ${w.gap.toFixed(1)}u from anything else, so it looks thrown, not hinged. ${
        off
          ? `It is ${w.start.toFixed(1)}u off when he stands, so no route can help: change the "pos" of its parts, or add one that reaches the body.`
          : w.at === 1
            ? "It ends there: change where it ends (pos)."
            : !more
              ? "Settle the lines above first."
              : fix || `No other "via" or "when" clears it: make its armour reach closer to the body, or end it in another place (pos).`
      }`,
    );
  }
}
const TRIES: ["via" | "when" | "later", Vec3 | number][] = [
  ...[-0.08, 0.08, -0.16, 0.16].map((d): ["later", number] => ["later", d]),
  ...[8, 18].flatMap((n) =>
    [
      [0, 0, -n],
      [0, n / 4, -n],
      [0, n, 0],
      [0, 0, n],
      [0, -n, 0],
      [0, n / 2, -n],
      [0, -n / 2, -n],
      [n, 0, 0],
      [-n, 0, 0],
    ].map((v): ["via", Vec3] => ["via", v as unknown as Vec3]),
  ),
  ["when", 0], // or out of the way before anything else moves, or after all of it
  ["when", 1],
];
