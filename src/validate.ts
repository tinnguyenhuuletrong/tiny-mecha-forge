// Everything a blueprint can get wrong, said in words an LLM can act on.
// Each check returns {errors, warnings, report}. Errors stop the build; warnings are advice.
//   validate(mech, {loadout, library, motion})   a mech as worn, with its modules and modes
//   validateModule(module)                       an add-on by itself: does it fit the slots it claims?
import * as THREE from "three";
import { type Kind, SHAPES, floats } from "./shapes.ts";
import type { Bone, FormName, Library, Loadout, Mech, MeshPiece, Mode, Module, Paint, Part, RegionName, SlotName, SlotType, Vec3 } from "./types.ts";
import { BONES, BONE, HOLD_NAMES, isFormBone } from "./skeleton.ts";
import { type Assembly, FINISHES, type Placed, assemble, expand, isSkull, paletteOf, solidGeometry, placesOf, solidsOf } from "./build.ts";
import { SPAN, type Second } from "./both.ts";
import { type Box, boxOf, bvhOf, facets, type Measured, measured, plainId, pointsOf, type Say, type Shaped, type V } from "./measure.ts";
import { CHECKS, type Result, builtOf, eyesOn, flicker, floating, hanging, seams, strapped } from "./checks.ts";
import { LOOKS, robotStage, search, tell } from "./clash.ts";
import { ROBOT, clashesOf } from "./clash-ways.ts";
import { checkMode } from "./form-checks.ts";
import { CLIPS } from "./clips.ts";
import { LIMITS } from "./limits.ts";
import { FORMS, type Holds, bothOf, posed, worldMatrices } from "./modes.ts";
import { LOOSE } from "./loose.ts";
import { type Mover, clipsOf, sample, suits } from "./moves.ts";
export { worldMatrices } from "./modes.ts";
import { cueFaults } from "./effects.ts";
import { FRAME } from "./frame.ts";
import { LEAK, leaks } from "./leaks.ts";
import { inside, skinOf } from "./seam.ts";
import { READY } from "./pose.ts";
import {
  isGun,
  REGIONS,
  REGION_OF,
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
const TOP = new Set([
  "name",
  "title",
  "concept",
  "palette",
  "omitFrame",
  "theme",
  "slots",
  "mounts",
  "modes",
  "loose",
  "hp",
  "skill",
  "effects",
  "parts",
]);
const MODULE = new Set(["name", "title", "concept", "fits", "size", "hold", "second", "hp", "muzzles", "effects", "palette", "parts"]);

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
  for (const [k, v] of Object.entries(bp.mounts ?? {}))
    if (k.startsWith("tank-wheel") && v && v.pos && (v.pos[0] || v.pos[1]))
      err(
        `mounts.${k}: only z moves a wheel. It stands on the ground, and how far out it sits comes from the armour of the hips beside it. Write pos: [0, 0, ${v.pos[2]}]. To bring it further out, draw a part on the hips there, such as an axle.`,
      );
  for (const [k, v] of Object.entries(bp.theme ?? {}))
    if (!["main", "second", "accent"].includes(k) || !paletteOf(bp)[v]) err(`theme.${k}: use main, second and accent, each naming a palette colour.`);
  for (const [k, v] of Object.entries(bp.loose ?? {}))
    if (!(k in LOOSE)) err(`loose: there is no plate "${k}".${near(k, new Set(Object.keys(LOOSE)))}`);
    else if (!isNum(v) || v < 0 || v > 1.5) err(`loose.${k} must be a number from 0 (bolted on) to 1.5; 1 is normal.`);
  if (bp.skill) {
    const { move, title } = bp.skill,
      able = Object.keys(CLIPS).filter((n) => CLIPS[n]!.group === "Skill");
    if (!able.includes(move)) err(`skill.move: there is no great move "${move}". Use ${able.join(", ")}.`);
    else if (!bp.effects?.some((c) => Array.isArray(c.on) && c.on.some((n: string) => n.split("@")[0] === move)))
      err(`skill: nothing is seen in "${move}". Give him an effect there: effects: [{ play: "...", on: ["${move}@hit"] }].`);
    if (!title) err(`skill.title: write what people call it, such as "White-out".`);
  }
  const bones: string[] = BONES.map((b) => b.name).filter((b) => !b.startsWith("grip") && !isFormBone(b)); // these hide and come out by themselves
  for (const [name, m] of Object.entries(bp.modes ?? {})) {
    if (!(name in FORMS)) {
      err(`modes: there is no form "${name}". Use ${Object.keys(FORMS).join(" or ")}.`);
      continue;
    }
    for (const k of Object.keys(m)) if (!["nose", "bones", "turret"].includes(k)) err(`modes.${name}: unknown key "${k}". Use nose, bones, turret.`);
    if (m.turret !== undefined && (m.turret !== "gun" || name !== "tank"))
      err(
        `modes.${name}.turret: only a tank has one, and the only word is "gun": then just the main gun turns. Leave it out, and the head turns with the pack.`,
      );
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
const PLACES = 14; // each one takes a look at every move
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
    if (++tries > PLACES) break;
    const solids = expand(now).map(measured);
    if (
      !strapped(
        solids.map((s) => ({ s, pts: s.pts })),
        slot,
      )
    )
      continue;
    if (search(solids, robotStage(solids, now)).found((s) => s.slot === slot).length) continue;
    return `Set mounts: { "${slot}": { pos: [${at.join(", ")}]${rest.rot ? `, rot: [${rest.rot.join(", ")}]` : ""} } }: tried, and it stands free and stays clear in every clip.`;
  }
  return "";
}
/** The poses a mech is seen in: a few moments of each of its clips. */
const moments = (mover: Mover, n = 5) =>
  Object.values(clipsOf(mover)).flatMap((c) => Array.from({ length: n }, (_, i) => worldMatrices(sample(c, (c.time * i) / (c.loop ? n : n - 1)))));

/**
 * Upper arm armour that comes through a thin shoulder plate: a stray corner in the middle of a smooth face. They share a joint,
 * so the clash test lets them overlap. Asked with what he carries: two hands on a weapon pull the arms in. The dark joint
 * of the frame may show: it looks like a joint.
 */
function throughShoulder(solids: Measured[], robot: Assembly, refit: boolean, warn: Say) {
  const clips = clipsOf(robot),
    poses = ["idle", "guard"].map((name) => worldMatrices(sample(clips[name]!, 0))),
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
        down = refit ? undefined : [1, 2, 3, 4].find((d) => showing(new THREE.Vector3(0, -d, 0)).size < 2);
      if (arm.mirrored) at.x *= -1;
      warn(
        `"${plainId(arm)}" comes out through "${plainId(plate)}" near [${at.toArray().map(Math.round).join(", ")}] in some moves, and shows there as a stray corner. ${
          refit
            ? "A refit cannot move armour: give it a weapon for one hand, or the shoulders of another mech."
            : down
              ? `Add [0, -${down}, 0] to the "pos" of "${plainId(arm)}": tried, and it stays under the plate.`
              : `Make "${plainId(arm)}" smaller there, or move "${plainId(plate)}" out.`
        }`,
      );
    }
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
    if (!isGun(m)) return;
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
      if (!HOLD_NAMES.some((h) => h === m.hold))
        err(
          'A hand module needs "hold": "gun" (barrel along the forearm), "blade" (across the fist), "staff" (across the fist, always upright) or "palm" (worn on the open hand, it shoots out of the palm).',
        );
      if (m.fits.some((f) => !inHand(f)))
        err('A hand module fits "hand", and the two main guns, "ship-gun" and "tank-gun". The space of the other slots is turned differently.');
    }
    if (m.hold === "palm" && (m.fits.length > 1 || m.second))
      err('A "palm" is worn on a hand, so it fits only "hand", and has no "second". For two, fill both hands.');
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
    hints: string[] = [],
    err: Say = (m) => errors.push(m),
    warn: Say = (m) => warnings.push(m);
  mechSchema(bp, err);
  if (!errors.length) fitSchema(bp, loadout, library, err);
  for (const f of cueFaults(bp?.effects, null, library.effects)) err(f);
  if (errors.length) return { errors, warnings, report: null };

  const assembly = assemble(bp, loadout, library);
  let blind = false; // something cannot be built, so nothing can be measured. A part that is only too big can.
  for (const [from, module] of new Map(assembly.chunks.flatMap((c) => (c.module ? [[c.from, c.module] as const] : [])))) {
    const r = validateModule(module, library.effects);
    blind ||= !r.report;
    for (const e of r.errors) err(`modules/${from}.ts: ${e}`);
    for (const w of r.warnings) warn(`modules/${from}.ts: ${w}`);
  }
  const built = builtOf(
      assembly,
      (bone) => new THREE.Vector3(...BONE[bone].world),
      (t) => {
        blind = true;
        err(t);
      },
    ),
    { solids, extras, triangles } = built;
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
  for (const check of CHECKS)
    check(built, { warn, hint: (t) => hints.push(t), seen: visible, feet: ["foot.L", "foot.R"], motion, worn: !!loadout.base });

  for (const s of own) {
    const far = Math.max(Math.abs(s.rest.min.x), Math.abs(s.rest.max.x), Math.abs(s.rest.min.z), Math.abs(s.rest.max.z));
    if (far > LIMITS.reach && !s.gear)
      warn(`"${s.id}" reaches ${far.toFixed(0)}u from the middle; past ${LIMITS.reach}u it will not fit the camera or a game's hitbox.`);
  }
  const missing = (["head", "chest", "shoulder.L", "foreArm.L", "upperLeg.L", "lowerLeg.L", "foot.L", "skirtF.L", "back"] as Bone[]).filter(
    (b) => !body.some((s) => s.bone === b) && spread<RegionName, string>(loadout.regions, REGIONS)[REGION_OF[b]!] !== "none",
  );
  if (missing.length) warn(`Bare frame shows at: ${missing.join(", ")}.`);
  if (motion)
    for (const [slot, cut] of standing(assembly)) {
      if (cut.share < LIMITS.stuck) continue;
      const by = [...cut.by].sort((a, b) => b[1] - a[1])[0]![0];
      warn(
        `As it stands, ${Math.round(cut.share * 100)}% of "${assembly.chunks.find((c) => c.slot === slot)!.from}" is inside other parts, most of it in "${by}", so it looks cut off. ${unstick(bp, loadout, library, slot) || `None of the ${PLACES} nearest places on its strap clears it: make "${by}" or the shield smaller where they meet, or give the shield a longer strap and move it out.`}`,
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

  if (motion) throughShoulder(solids, assembly, !!loadout.base, warn);
  if (motion) tell(clashesOf(solids, assembly, !!loadout.base, robotStage, ROBOT), assembly, !!loadout.base, warn);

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
    modes[form] = checkMode(
      form,
      assembly.modes?.[form] ?? mode,
      [...solids, ...extras.filter((s) => s.bone.startsWith(`${form}-`))],
      assembly.body(form),
      warn,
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
