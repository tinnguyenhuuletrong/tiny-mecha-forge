// Blueprint -> solid parts on bones -> one skinned mesh on the shared skeleton.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildShape, floats } from "./shapes.ts";
import { BONES, HOLDS, U, hideForms, muzzleName, runtimeName } from "./skeleton.ts";
import { type Looseness, plateOf } from "./loose.ts";
import { type Lump, lumpsOf } from "./mass.ts";
import { type Rig, bonesOf, rigOf } from "./rig.ts";
import { type Held, type Holds, type Modes, modeAt, worldMatrices } from "./modes.ts";
import type { Clip, Guns, Mover } from "./moves.ts";
import { gatherOf } from "../fx/format.ts";
import { inside, pullOnto, skinOf } from "./seam.ts";
import { HP, REGIONS, REGION_OF, SLOTS, SLOT_TYPES, mountOf, regionNames, regionUnder, slotNames, slotsOf, spread } from "./slots.ts";
import { FRAME } from "./frame.ts";
import type {
  Bone,
  Cue,
  Finish,
  FormName,
  FramePart,
  Hold,
  Library,
  Loadout,
  Mech,
  Mode,
  Module,
  Mount,
  Paint,
  Palette,
  Part,
  Recipe,
  RegionName,
  SlotName,
  Solid,
  Vec3,
} from "./types.ts";

const DEG = Math.PI / 180;
export type FullPaint = { color: string; finish: Finish };
export type Colors = Record<string, FullPaint>;
export interface Chunk {
  slot: "frame" | RegionName | SlotName;
  kind: "frame" | "region" | "module";
  /** The mech or module it comes from. */
  from: string;
  palette: Colors;
  parts: readonly (Part | Solid)[];
  /** The bones of this piece of armour. Of a list of parts, only those on them are in it. */
  bones?: readonly Bone[];
  /** What falls off with it. */
  carries?: readonly Chunk["slot"][];
  hp?: number;
  module?: Module;
  mount?: Mount;
  /** For the part of a form: how this mech takes that form. */
  mode?: Mode;
  /** Where a module's space sits on its bone; filled in by expand. */
  at?: THREE.Matrix4;
}
export interface Assembly {
  name: string;
  title: string;
  concept: string;
  /** A creature has none. Only what a robot alone has asks for it: sockets, slots, forms. */
  mech?: Mech;
  /** Who plays the effects of the body, if it is no robot: its paint, and its cues. */
  creature?: Pick<Mech, "palette" | "theme"> & { effects?: readonly (Cue & { bone?: string })[]; size?: number };
  chunks: Chunk[];
  holds: Holds;
  /** How many barrels the gun in each slot has. A gun that a ship uses and a hand holds as a sword is no gun in the hand. */
  guns: Guns;
  /** How long each gun gathers before its ray goes. */
  gathers?: Mover["gathers"];
  /** His great move. */
  skill?: string;
  /** The forms it can take: those its design has, if every slot that such a form needs is filled. */
  modes?: Modes;
  /** What each bone carries, on the robot or in a form. Worked out once, when a move needs it. */
  body: (form?: FormName) => Lump[];
  /** Every effect that a cue can name. */
  effects: Record<string, Recipe>;
  /** How loose his plates hang, each as the design it comes from says. */
  loose: Looseness;
  /** Its joints and its moves, if it is no robot: see body.ts. */
  rig?: Rig;
  moves?: () => Record<string, Clip>;
}
export interface Placed {
  id: string;
  bone: Bone;
  part: Solid;
  matrix: THREE.Matrix4;
  mirrored: boolean;
  slot: Chunk["slot"];
  chunk: Chunk;
  frame: boolean;
  gear?: string;
  hold?: Hold;
  /** A welded part, made again as if it was drawn this much further along. */
  remade?: (by: THREE.Vector3) => Placed;
}
export interface Piece {
  mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material[]>;
  from: string;
  kind: Chunk["kind"];
  hp: number;
  maxHp: number;
  lines?: THREE.LineSegments[];
}
type Loose = THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>;
const EMPTY: Library = { mechs: {}, modules: {} };

export const FINISHES: Record<Finish, THREE.MeshPhysicalMaterialParameters & { glow?: number }> = {
  gloss: { roughness: 0.16, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 },
  armor: { roughness: 0.36, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.35 },
  matte: { roughness: 0.75, metalness: 0 },
  frame: { roughness: 0.55, metalness: 0.35 },
  metal: { roughness: 0.32, metalness: 0.6 }, // a true 1 mirrors the dark room, and gold turns brown
  glow: { roughness: 0.3, metalness: 0, glow: 0.7 },
};
const DEFAULT_PALETTE: Palette = { frame: { color: "#4a4f59", finish: "frame" }, spark: { color: "#ffc861", finish: "glow" } };
const full = (v: Paint): FullPaint => (typeof v === "string" ? { color: v, finish: "armor" } : { finish: "armor", ...v });

/** A palette key, or a free shape's own "#d4af37" or "#d4af37/metal". */
export const paintFor = (palette: Colors, color: string): FullPaint =>
  color[0] === "#" ? { color: color.slice(0, 7), finish: (color.slice(8) || "armor") as Finish } : palette[color]!;

export const paletteOf = (bp: { palette?: Palette }): Colors =>
  Object.fromEntries(Object.entries({ ...DEFAULT_PALETTE, ...bp.palette }).map(([k, v]) => [k, full(v)]));

const flipX = () => new THREE.Matrix4().makeScale(-1, 1, 1);

/**
 * Turns a mech plus an optional loadout into chunks, one per breakable piece:
 *   {slot, kind: "frame"|"region"|"module", from, module?, parts, palette, hp}
 * loadout: {regions: {head: "rampart" | "none"}, slots: {shoulder: "rocket-pod" | "none"}}
 * library: {mechs, modules}, both by name.
 */
export function assemble(mech: Mech, loadout: Partial<Loadout> = {}, library: Library = EMPTY): Assembly {
  const omit = new Set<string>(mech.omitFrame ?? []),
    chunks: Chunk[] = [];
  chunks.push({
    slot: "frame",
    kind: "frame",
    from: mech.name,
    palette: paletteOf(mech),
    parts: FRAME.filter((p) => !omit.has(p.name as FramePart)),
  });
  const regions = spread<RegionName, string>(loadout.regions, REGIONS);
  for (const slot of regionNames) {
    const from = regions[slot] ?? mech.name;
    if (from === "none") continue;
    const src = from === mech.name ? mech : library.mechs[from];
    if (!src) throw new Error(`Region ${slot}: there is no mech "${from}".`);
    chunks.push({
      slot,
      kind: "region",
      from,
      palette: paletteOf(src),
      hp: src.hp?.[slot] ?? REGIONS[slot].hp,
      parts: src.parts ?? [],
      bones: REGIONS[slot].bones,
      carries: REGIONS[slot].carries,
    });
  }
  for (const [slot, name] of Object.entries({ ...spread(mech.slots, SLOTS), ...spread(loadout.slots, SLOTS) }) as [SlotName, string][]) {
    if (!name || name === "none") continue;
    const module = library.modules[name];
    if (!module) throw new Error(`Slot ${slot}: there is no module "${name}".`);
    // The armour under the socket may come from another mech, and then so does its mount.
    const under = regionUnder(slot),
      lender = under && regions[under],
      owner = lender && lender !== "none" ? (library.mechs[lender] ?? mech) : mech;
    chunks.push({
      slot,
      kind: "module",
      from: name,
      module,
      mount: mountOf(owner, slot, loadout.mounts),
      mode: modeOf(mech, slot),
      palette: modulePalette(module, mech),
      hp: module.hp ?? HP[module.size],
      parts: module.parts,
    });
  }
  const holds: Holds = Object.fromEntries(
    chunks.flatMap((c): [string, Held][] => (SLOTS[c.slot as SlotName]?.type === "hand" ? [[c.slot, heldOf(c.module!, free(c.slot, chunks))]] : [])),
  );
  const guns: Guns = Object.fromEntries(chunks.map((c) => [c.slot, muzzlesOf(c).length]).filter(([, n]) => n));
  const able = (Object.entries(mech.modes ?? {}) as [FormName, Mode][]).filter(([form]) =>
    slotsOf(form, true).every((slot) => chunks.some((c) => c.slot === slot)),
  );
  const assembly: Assembly = {
    name: loadout.name ?? mech.name,
    title: loadout.title ?? mech.title,
    concept: loadout.concept ?? mech.concept,
    mech,
    chunks,
    holds,
    guns,
    gathers: Object.fromEntries(
      chunks.flatMap(({ slot, module: m }) => {
        const all = (m?.effects ?? []).flatMap((c) => (c.on === "shot" && library.effects?.[c.play] ? [gatherOf(library.effects[c.play]!)] : []));
        return all.some(Boolean) ? [[slot, Math.max(...all)]] : [];
      }),
    ),
    skill: mech.skill?.move,
    ...(able.length && {
      modes: Object.fromEntries(able.map(([form, mode]) => [form, mode.turret === "gun" ? { ...mode, pivot: footOf(chunks) } : mode])),
    }),
    effects: library.effects ?? {},
    body: perForm((form) => lumpsOf(expand(assembly), form)),
    loose: Object.fromEntries(
      BONES.flatMap(({ name }) => {
        const from = regions[REGION_OF[name]!] ?? mech.name,
          armed = (Object.keys(guns) as SlotName[]).some((slot) => SLOTS[slot].bone === name), // a gun must point where he aims
          share = armed ? 0 : (from === mech.name ? mech : (library.mechs[from] ?? mech)).loose?.[plateOf(name)];
        return share === undefined ? [] : [[name, share]];
      }),
    ),
  };
  return assembly;
}
/** Where the main gun of a tank stands, seen from the head. */
const footOf = (chunks: Chunk[]): Vec3 => (chunks.find((c) => c.slot === "tank-gun")?.mount || undefined)?.pos ?? SLOT_TYPES["tank-gun"].line;
const perForm = <T>(make: (form?: FormName) => T) => {
  const made: Partial<Record<FormName | "robot", T>> = {};
  return (form?: FormName) => (made[form ?? "robot"] ??= make(form));
};
/** Where the shots of a chunk start. */
const muzzlesOf = ({ slot, module: m }: Chunk) =>
  SLOTS[slot as SlotName]?.type === "hand" && m?.hold !== "gun" && m?.hold !== "palm" ? [] : (m?.muzzles ?? []);
const modeOf = (mech: Mech, slot: SlotName) => {
  const { form } = SLOT_TYPES[SLOTS[slot].type];
  return form && mech.modes?.[form];
};

/** Is the hand across from this one free to help? Not if it holds something, or a shield is strapped to its arm. */
const free = (slot: string, chunks: Chunk[]) => {
  const S = slot.endsWith("L") ? "R" : "L";
  return !chunks.some((c) => c.slot === `hand.${S}` || c.slot === `arm.${S}`);
};
const heldOf = (module: Module, second: boolean): Held => ({ hold: module.hold ?? "gun", ...(second && module.second && { second: module.second }) });
/** A module may paint itself in the mech's own colours: "@main", "@second", "@accent". */
export function modulePalette(module: Pick<Module, "palette">, mech: Pick<Mech, "palette" | "theme">): Colors {
  const own = paletteOf(mech),
    keys = Object.keys(mech.palette ?? {}),
    first = keys[0] ?? "frame",
    theme: Record<string, string> = { main: first, second: keys[1] ?? first, accent: keys[2] ?? first, ...mech.theme };
  const out: Colors = { frame: own.frame! };
  for (const [k, v] of Object.entries(module.palette ?? {})) {
    const c = typeof v === "string" ? v : v.color;
    out[k] = c[0] === "@" ? { ...own[theme[c.slice(1)]!]!, ...(typeof v === "object" && v.finish && { finish: v.finish }) } : full(v);
  }
  return out;
}

/** The build, the mass and the facts all ask for them, and they take a while. */
const SOLIDS = new WeakMap<Pick<Assembly, "chunks">, Placed[]>();
/** Every solid after mirroring and copying: {id, name, bone, part, matrix, slot, frame, gear, hold, chunk}. Matrices are in the bone's space, in u. */
export function expand(assembly: Pick<Assembly, "chunks">): Placed[] {
  const known = SOLIDS.get(assembly);
  if (known) return known;
  const out: Placed[] = [];
  for (const c of assembly.chunks) if (c.kind !== "module") out.push(...solidsOf(c));
  fitSkull(out);
  const armour = [...out];
  for (const c of assembly.chunks)
    if (c.kind === "module") {
      c.at = seat({ ...c, slot: c.slot as SlotName }, armour);
      out.push(...solidsOf(c));
    }
  SOLIDS.set(assembly, out);
  return out;
}

/**
 * Every robot has a head under its helmet. The skull goes in at the largest size, and with the smallest shift, that keeps all of
 * it inside the armour: then it cannot come out in a move or a fold either, for both ride on the same bone.
 */
function fitSkull(solids: Placed[]) {
  const skull = solids.filter((s) => s.frame && isSkull(s)),
    helmet = solids
      .filter((s) => s.bone === "head" && !s.frame)
      .map((s) => skinOf(solidGeometry(s).flatMap(({ geometry }) => [...floats(geometry)])));
  if (!skull.length || !helmet.length) return;
  const spots = skull.flatMap((s) => solidGeometry(s).flatMap(({ geometry }) => spotsOf(floats(geometry))));
  for (const size of [1, 0.9, 0.8, 0.7, 0.6])
    for (const at of SHIFTS) {
      const place = (k: number) =>
          matrix(add(MIDDLE, at))
            .scale(new THREE.Vector3(k, k, k))
            .multiply(matrix(sub(ZERO, MIDDLE))),
        a_little_more = place(size * 1.03);
      if (!spots.every((p) => helmet.some((h) => inside(p.clone().applyMatrix4(a_little_more), h)))) continue;
      for (const s of skull) s.matrix = place(size).multiply(s.matrix);
      return;
    }
}
export const isSkull = (s: Placed) => s.part.name.startsWith("skull");
const MIDDLE: Vec3 = [0, 14, 0];
const SHIFTS = [0, -2, 2, -4].flatMap((y) => [0, -2, 2, -4].map((z): Vec3 => [0, y, z])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
/** Points all over the triangles, 2.5u apart or closer. */
const spotsOf = (t: ArrayLike<number>) =>
  Array.from({ length: t.length / 9 }, (_, i) => {
    const [a, b, c] = [0, 3, 6].map((k) => new THREE.Vector3().fromArray(t, i * 9 + k)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3],
      n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 2.5);
    return Array.from({ length: n + 1 }, (_, u) =>
      Array.from({ length: n + 1 - u }, (_, v) =>
        a
          .clone()
          .lerp(b, u / n)
          .addScaledVector(c.clone().sub(a), v / n),
      ),
    ).flat();
  }).flat();

export function solidsOf(chunk: Chunk): Placed[] {
  const out: Placed[] = [],
    isModule = chunk.kind === "module",
    home = isModule ? SLOTS[chunk.slot as SlotName].bone : null;
  const mine = (bone: Bone) => !chunk.bones || chunk.bones.includes(bone);
  const tag = { slot: chunk.slot, chunk, frame: chunk.kind === "frame", gear: isModule ? chunk.from : undefined, hold: chunk.module?.hold };
  const base = isModule && chunk.at ? chunk.at : new THREE.Matrix4();
  chunk.parts.forEach((part) => {
    const bone = home ?? (part as Part).bone,
      n = part.copies?.n ?? 1,
      c: Partial<NonNullable<Solid["copies"]>> = part.copies ?? {},
      hub = c.orbitAt ?? ZERO;
    for (let i = 0; i < n; i++) {
      const s = Math.pow(c.scale ?? 1, i);
      // orbit goes round orbitAt (the joint if not given); step, turn and scale go from copy to copy
      const own = matrix(hub, times(c.orbit, i))
        .multiply(matrix(sub(part.pos ?? ZERO, hub)))
        .multiply(matrix(times(c.step, i), times(c.turn, i)))
        .multiply(matrix([0, 0, 0], part.rot))
        .scale(new THREE.Vector3(s, s, s));
      const id = `${isModule ? `${chunk.from}/` : ""}${part.name}${n > 1 ? `#${i}` : ""}`;
      const add = (on: Bone, m: THREE.Matrix4, tail: string) => {
        if (mine(on)) out.push({ id: id + tail, bone: on, part, matrix: m, mirrored: !!tail, ...tag });
      };
      add(bone, own, "");
      if (part.mirror) add(bone, flipX().multiply(own), "''");
      if (!isModule && bone.endsWith(".L") && part.side !== "only") {
        const other = `${bone.slice(0, -2)}.R` as Bone;
        add(other, flipX().multiply(own), "'");
        if (part.mirror) add(other, own, "'''");
      }
    }
  });
  const drawn = out.map((s) => (s.part.weld ? welded(s, out) : s));
  if (base.equals(new THREE.Matrix4())) return drawn;
  const turnBack = new THREE.Matrix4().extractRotation(base).invert(),
    seated = (s: Placed): Placed => ({
      ...s,
      matrix: base.clone().multiply(s.matrix),
      ...(s.remade && { remade: (by) => seated(s.remade!(by.clone().applyMatrix4(turnBack))) }),
    });
  return drawn.map(seated);
}
const ORIGIN = new THREE.Vector3();
const seams = new WeakMap<Solid, Map<string, Placed>>();
/** A part with "weld", its near side pulled onto the part it names. It becomes a free shape with that edge in it. */
function welded(s: Placed, all: Placed[]): Placed {
  const known = seams.get(s.part) ?? new Map<string, Placed>(),
    key = `${s.id}@${s.bone}`;
  seams.set(s.part, known);
  const have = known.get(key);
  if (have) return { ...s, part: have.part, matrix: have.matrix, remade: have.remade };
  const body = all.filter((o) => o.bone === s.bone && o.part.name === s.part.weld && o.part !== s.part);
  if (!body.length) return s; // the checker says so
  const onto = skinOf(body.flatMap((o) => solidGeometry(o).flatMap(({ geometry }) => floats(geometry)))),
    { name, note, color, weld } = s.part,
    pulled = (by: THREE.Vector3): Placed => {
      const mesh = solidGeometry(s).map(({ geometry, color }) => {
        const at = pullOnto(floats(geometry.translate(by.x, by.y, by.z)), onto);
        return { color, at, tri: Array.from({ length: at.length / 3 }, (_, i) => i) };
      });
      return { ...s, part: { name, color, weld, ...(note && { note }), shape: "free", mesh } as Solid, matrix: new THREE.Matrix4() };
    },
    done = { ...pulled(ORIGIN), remade: pulled };
  known.set(key, done);
  return done;
}

/** The armour as it lies in a finished form. Each part of the form feels for it, so it is worked out once. */
interface Lying {
  world: ReturnType<typeof worldMatrices>;
  hull: THREE.BufferGeometry[];
}
const LYING = new WeakMap<Placed[], Partial<Record<FormName, Lying>>>();
function lying(form: FormName, mode: Mode, solids: Placed[]): Lying {
  if (!LYING.has(solids)) LYING.set(solids, {});
  return (LYING.get(solids)![form] ??= (() => {
    const world = worldMatrices(modeAt(form, mode)),
      hull = solids
        .filter((s) => !/^(hand|shield|drone)/.test(s.bone))
        .flatMap((s) => solidGeometry(s).map(({ geometry }) => geometry.applyMatrix4(world[s.bone])));
    return { world, hull };
  })());
}
/**
 * Where a module's space sits on its bone. A hand holds, an arm carries at a fixed strap; the rest come to rest on the armour.
 * The part of a form comes to rest on the armour as it lies in that form.
 */
export function seat(
  { slot, mount, module, mode }: { slot: SlotName; mount?: Mount; module?: Module; mode?: Mode },
  solids: Placed[] = [],
): THREE.Matrix4 {
  const { type, side, bone } = SLOTS[slot],
    t = SLOT_TYPES[type],
    right = side === "R";
  if (type === "hand") {
    const h = HOLDS[module?.hold ?? "gun"];
    return matrix(h.at, h[side!]);
  }
  if (type === "arm") {
    const h = HOLDS.shield,
      own = mount || undefined,
      m = matrix(h.at, h.L).multiply(matrix(own?.pos, own?.rot)); // moved and turned in the shield's own directions
    return right ? flipX().multiply(m) : m;
  }
  if (t.fixed) return right ? flipX() : new THREE.Matrix4();
  const own = mount || undefined,
    // A hand weapon in the slot of a gun keeps its top up, whichever side of the hull that is.
    rot = own?.rot ?? (module?.hold ? ZERO : t.rot),
    line = new THREE.Vector3(...(own?.pos ?? t.line)),
    on = matrix(ZERO, t.rot),
    way = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).transformDirection(on);
  if (!own?.pos || t.form) {
    const [out, ax, az] = t.ground ? [way(1, 0, 0), way(0, 1, 0), way(0, 0, 1)] : [way(0, 1, 0), way(1, 0, 0), way(0, 0, 1)],
      tris: number[][] = [];
    // The armour says how far out a part of a form sits. What its mount says in that direction is added to it.
    const off = t.form ? line.dot(out) : 0;
    if (t.form) line.addScaledVector(out, -line.dot(out));
    if (t.ground) line.y = t.ground;
    if (t.form && mode) {
      const { hull, world } = lying(t.form, mode, solids),
        home = world[bone].clone().invert();
      for (const g of hull) tris.push(floats(g.clone().applyMatrix4(home)));
    } else for (const s of solids) if (s.bone === bone) for (const { geometry } of solidGeometry(s)) tris.push(floats(geometry));
    // Feel for the surface at the socket and round it; the lowest touch wins, so the plug is never in the air.
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3(),
      hit = new THREE.Vector3(),
      FAR = 100;
    const touch = (x: number, z: number) => {
      const from = line.clone().addScaledVector(ax, x).addScaledVector(az, z).addScaledVector(out, FAR),
        dir = out.clone().negate();
      if (right) {
        from.x *= -1;
        dir.x *= -1;
      }
      const ray = new THREE.Ray(from, dir);
      let best: number | null = null;
      for (const p of tris)
        for (let i = 0; i < p.length; i += 9)
          if (ray.intersectTriangle(a.fromArray(p, i), b.fromArray(p, i + 3), c.fromArray(p, i + 6), false, hit)) {
            const d = FAR - hit.distanceTo(from);
            if (best === null || d > best) best = d;
          }
      return best;
    };
    const feel = () =>
      (
        [
          [0, 0],
          [2.2, 0],
          [-2.2, 0],
          [0, 2.2],
          [0, -2.2],
        ] as const
      )
        .map(([x, z]) => touch(x, z))
        .filter((v) => v !== null && (t.form || v > -12)) as number[];
    let hits = feel();
    // The hull may hang high between the wheels: feel further up, as high as the wheel goes.
    if (t.ground) for (const top = t.box[module?.size ?? "M"][1][1]; !hits.length && line.y + 2 < top; hits = feel()) line.y += 2;
    if (hits.length) line.addScaledVector(out, Math.min(...hits) - 0.8);
    line.addScaledVector(out, off);
    if (t.ground) line.y = 0;
  }
  const m = matrix([line.x, line.y, line.z], rot);
  return right ? flipX().multiply(m) : m;
}

const ZERO: Vec3 = [0, 0, 0];
const times = (v: Vec3 = ZERO, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
function matrix(pos: Vec3 = ZERO, rot: Vec3 = ZERO): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG, "XYZ")),
    new THREE.Vector3(1, 1, 1),
  );
}

/** The pieces of one solid, in the bone's space, winding fixed for mirrored copies. */
export function solidGeometry(solid: Pick<Placed, "part" | "matrix">) {
  return buildShape(solid.part).map(({ geometry, color }) => {
    geometry.applyMatrix4(solid.matrix);
    if (solid.matrix.determinant() < 0) flip(geometry);
    return { geometry, color };
  });
}
function flip(g: THREE.BufferGeometry) {
  for (const k of ["position", "normal"]) {
    const a = g.getAttribute(k).array;
    for (let i = 0; i < a.length; i += 9)
      for (let j = 0; j < 3; j++) {
        const t = a[i + 3 + j]!;
        a[i + 3 + j] = a[i + 6 + j]!;
        a[i + 6 + j] = t;
      }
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
export type BuiltMech = ReturnType<typeof buildMech>;
export function buildMech(assembly: Assembly, { onlyFrame = false } = {}) {
  // Another body brings its own joints. It has no sockets and no forms.
  const { rig } = assembly,
    { joints, u } = rigOf(assembly),
    { list, map, root } = bonesOf(rigOf(assembly)),
    restAt = Object.fromEntries(joints.map((b) => [b.name, b.world])) as Record<Bone, [number, number, number]>,
    boneIndex = Object.fromEntries(joints.map((b, i) => [b.name, i])) as Record<Bone, number>;
  const object = new THREE.Group();
  object.name = assembly.name;
  object.add(root);
  object.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list),
    paints = new Map<string, THREE.MeshPhysicalMaterial>(),
    pieces: Partial<Record<Chunk["slot"], Piece>> = {},
    buckets: Partial<Record<Chunk["slot"], Map<string, THREE.BufferGeometry[]>>> = {};
  let triangles = 0;
  // By itself the frame is shown whole: what a mech leaves out is only in the way of its own armour.
  const drawn = onlyFrame && !rig ? { chunks: assembly.chunks.map((c) => (c.kind === "frame" ? { ...c, parts: FRAME } : c)) } : assembly;
  for (const solid of expand(drawn)) {
    if (onlyFrame && !solid.frame) continue;
    for (const { geometry, color } of solidGeometry(solid)) {
      const n = geometry.getAttribute("position").count,
        paint = paintFor(solid.chunk.palette, color),
        key = `${paint.color}|${paint.finish}`;
      if (!paints.has(key)) paints.set(key, material(color, paint));
      triangles += n / 3;
      geometry.translate(...restAt[solid.bone]).scale(u, u, u);
      const idx = new Uint16Array(n * 4),
        w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        idx[i * 4] = boneIndex[solid.bone];
        w[i * 4] = 1;
      }
      geometry.setAttribute("skinIndex", new THREE.BufferAttribute(idx, 4));
      geometry.setAttribute("skinWeight", new THREE.BufferAttribute(w, 4));
      const b = (buckets[solid.slot] ??= new Map());
      if (!b.has(key)) b.set(key, []);
      b.get(key)!.push(geometry);
    }
  }
  for (const chunk of assembly.chunks) {
    const b = buckets[chunk.slot];
    if (!b) continue;
    const mesh: Piece["mesh"] = new THREE.SkinnedMesh(
      mergeGeometries(
        [...b.values()].map((g) => mergeGeometries(g)),
        true,
      ),
      [...b.keys()].map((k): THREE.Material => paints.get(k)!),
    );
    const hp = chunk.hp ?? 0;
    mesh.name = `piece_${runtimeName(chunk.slot)}`;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.userData = pieceTag(chunk);
    object.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    pieces[chunk.slot] = { mesh, from: chunk.from, kind: chunk.kind, hp, maxHp: hp };
  }
  if (!rig) {
    addSockets(assembly, map);
    hideForms(map);
  }
  addEffects(assembly, map);

  type Slot = Chunk["slot"];
  const show = (p: Piece, on: boolean) => {
    p.mesh.visible = on;
    p.lines?.forEach((l) => {
      l.visible = on;
    });
  };
  const detach = (slot: Slot): Loose[] => {
    const p = pieces[slot],
      loose: Loose[] = [];
    if (p && p.kind !== "frame" && p.mesh.visible) {
      loose.push(...debris(p.mesh, slot));
      show(p, false);
      p.hp = 0;
    }
    for (const s of (assembly.chunks.find((c) => c.slot === slot) ?? REGIONS[slot as RegionName])?.carries ?? []) loose.push(...detach(s));
    return loose;
  };
  const attach = (slot: Slot): void => {
    const p = pieces[slot];
    if (p) {
      show(p, true);
      p.hp = p.maxHp;
    }
  };
  const damage = (slot: Slot, n: number): Loose[] => {
    const p = pieces[slot];
    if (!p?.mesh.visible || p.kind === "frame") return [];
    p.hp -= n;
    return p.hp > 0 ? [] : detach(slot);
  };
  return { object, skeleton, bones: map, pieces, detach, attach, damage, stats: { triangles, materials: paints.size } };
}

/** What a game wants to know about a piece; it ends up in the GLB. */
export const pieceTag = ({ slot, kind, from, hp, carries }: Chunk) => ({
  slot,
  kind,
  from,
  ...(hp && { hp }),
  ...(carries && { carries }),
});
/** Empty nodes an engine can parent things to: socket_<slot> for every hardpoint, muzzle_<slot>_<n> for every barrel fitted. */
export function addSockets(assembly: Assembly, bones: Record<Bone, THREE.Bone>) {
  if (!assembly.mech) return; // nothing of a creature can be swapped
  const armour = assembly.chunks.filter((c) => c.kind !== "module").flatMap(solidsOf);
  for (const slot of slotNames) {
    const { bone } = SLOTS[slot],
      c = assembly.chunks.find((x) => x.slot === slot),
      mount = mountOf(assembly.mech, slot);
    if ((mount === false && !c) || (SLOT_TYPES[SLOTS[slot].type].form && !c)) continue;
    const socket = new THREE.Object3D();
    socket.name = `socket_${runtimeName(slot)}`;
    (c?.at ?? seat({ slot, mount }, armour)).decompose(socket.position, socket.quaternion, socket.scale);
    socket.position.multiplyScalar(U);
    bones[bone].add(socket);
    (c ? muzzlesOf(c) : []).forEach((at, i) => {
      const o = new THREE.Object3D();
      o.name = muzzleName(slot, i);
      o.position.set(...at).multiplyScalar(U);
      socket.add(o);
    });
    placesOf(c?.module?.effects).forEach((p, i) => socket.add(point(effectName(slot, i), p)));
  }
}
/** The empty nodes where the effects of the body play. Without a bone: on the ground under him. */
export function addEffects(assembly: Assembly, bones: Record<Bone, THREE.Bone>) {
  const { u } = rigOf(assembly);
  placesOf<Cue & { bone?: string }>((assembly.mech ?? assembly.creature)?.effects).forEach((p, i) =>
    bones[(p.bone ?? "root") as Bone].add(point(effectName("body", i), p, u)),
  );
}
/** The empty node of an effect: fx_back_0. */
export const effectName = (slot: string, n: number) => `fx_${runtimeName(slot)}_${n}`;
/** Where the effects of a list play: a cue for each place, two for a mirrored one. Those without a place are not in it. */
export const placesOf = <C extends Cue>(cues: readonly C[] = []): (C & { at: Vec3; toward: Vec3 })[] =>
  cues.flatMap((c) => {
    if (c.on === "hit" || c.on === "break" || (c.on === "shot" && !c.at)) return [];
    const { at = [0, 0, 0], toward = c.on === "land" ? ([0, 1, 0] as const) : ([0, 0, 1] as const) } = c,
      one = { ...c, at, toward };
    if (!c.mirror) return [one];
    const bone = "bone" in c && c.bone !== undefined && { bone: String(c.bone).replace(/[LR]$/, (side) => (side === "L" ? "R" : "L")) }; // from foot to foot
    return [one, { ...one, ...bone, at: [-at[0], at[1], at[2]] as const, toward: [-toward[0], toward[1], toward[2]] as const }];
  });
function point(name: string, { at, toward }: { at: Vec3; toward: Vec3 }, u = U) {
  const o = new THREE.Object3D();
  o.name = name;
  o.position.set(...at).multiplyScalar(u);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...toward).normalize());
  return o;
}

/** The piece as loose rigid meshes, one per bone, where it is right now. Each turns about its own middle. */
function debris(mesh: Piece["mesh"], slot: string): Loose[] {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry,
    pos = g.getAttribute("position"),
    nor = g.getAttribute("normal"),
    skin = g.getAttribute("skinIndex"),
    by = new Map<number, Map<number, [number[], number[]]>>();
  for (const { start, count, materialIndex = 0 } of g.groups)
    for (let i = start; i < start + count; i++) {
      const b = skin.getX(i);
      if (!by.has(b)) by.set(b, new Map());
      const m = by.get(b)!;
      if (!m.has(materialIndex)) m.set(materialIndex, [[], []]);
      const [p, n] = m.get(materialIndex)!;
      p.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      n.push(nor.getX(i), nor.getY(i), nor.getZ(i));
    }
  return [...by].flatMap(([b, parts]): Loose[] => {
    if (mesh.skeleton.bones[b]!.scale.length() < 0.1) return []; // it is hidden: nothing falls
    const merged = mergeGeometries(
      [...parts.values()].map(([p, n]) => {
        const q = new THREE.BufferGeometry();
        q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
        q.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
        return q;
      }),
      true,
    );
    const bone = mesh.skeleton.bones[b]!;
    bone.updateWorldMatrix(true, false);
    merged.applyMatrix4(new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[b]!));
    merged.computeBoundingBox();
    const c = merged.boundingBox!.getCenter(new THREE.Vector3());
    merged.translate(-c.x, -c.y, -c.z);
    const loose: Loose = new THREE.Mesh(
      merged,
      [...parts.keys()].map((k) => mesh.material[k]!),
    );
    loose.position.copy(c);
    loose.castShadow = true;
    loose.userData.slot = slot;
    return [loose];
  });
}

/** A module on its own, in metres, plug at the origin: a pick-up on the floor, or a GLB of its own. */
export const STOCK: Pick<Mech, "palette" | "theme"> = { palette: { main: "#b9bec6", second: "#5d6673", accent: "#e08a2e" } };
export function buildModule(module: Module, mech: Pick<Mech, "palette" | "theme"> = STOCK): THREE.Group {
  const palette = modulePalette(module, mech),
    by = new Map<string, THREE.BufferGeometry[]>();
  for (const s of solidsOf({ kind: "module", slot: "crest", from: module.name, palette, module, parts: module.parts, at: new THREE.Matrix4() }))
    for (const { geometry, color } of solidGeometry(s)) {
      if (!by.has(color)) by.set(color, []);
      by.get(color)!.push(geometry.scale(U, U, U));
    }
  const mesh = new THREE.Mesh(
    mergeGeometries(
      [...by.values()].map((g) => mergeGeometries(g)),
      true,
    ),
    [...by.keys()].map((c) => material(c, paintFor(palette, c))),
  );
  mesh.name = "module";
  mesh.castShadow = true;
  const object = new THREE.Group();
  object.name = module.name;
  object.add(mesh);
  tagModule(object, module);
  return object;
}
/** Its facts and its muzzles. */
export function tagModule(object: THREE.Group, module: Module) {
  object.userData = { fits: module.fits, size: module.size, hp: module.hp ?? HP[module.size], ...(module.hold && { hold: module.hold }) };
  module.muzzles?.forEach((at, i) => {
    const o = new THREE.Object3D();
    o.name = `muzzle_${i}`;
    o.position.set(...at).multiplyScalar(U);
    object.add(o);
  });
  placesOf(module.effects).forEach((p, i) => object.add(point(`fx_${i}`, p)));
}

function material(name: string, { color, finish }: FullPaint) {
  const { glow, ...f } = FINISHES[finish];
  const m = new THREE.MeshPhysicalMaterial({ color, ...f });
  m.name = name;
  if (glow) {
    m.emissive = new THREE.Color(color);
    m.emissiveIntensity = glow;
  }
  return m;
}
