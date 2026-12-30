// Blueprint -> solid parts on bones -> one skinned mesh on the shared skeleton.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildShape, floats } from "./shapes.ts";
import { BONES, BONE, HOLDS, U, makeBones, runtimeName } from "./skeleton.ts";
import { type Dock, type Held, type Holds, modeAt, rideAt, settled, stowShare, traits, worldMatrices } from "./modes.ts";
import { inside, pullOnto, skinOf } from "./seam.ts";
import { HP, REGIONS, REGION_OF, SLOTS, SLOT_TYPES, mountOf, regionNames, regionUnder, slotNames, spread } from "./slots.ts";
import { FRAME } from "./frame.ts";
import type {
  Bone,
  Finish,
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
  hp?: number;
  module?: Module;
  mount?: Mount;
  /** Where a module's space sits on its bone; filled in by expand. */
  at?: THREE.Matrix4;
}
export interface Assembly {
  name: string;
  title: string;
  concept: string;
  mech: Mech;
  chunks: Chunk[];
  holds: Holds;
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
    chunks.push({ slot, kind: "region", from, palette: paletteOf(src), hp: src.hp?.[slot] ?? REGIONS[slot].hp, parts: src.parts ?? [] });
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
      palette: modulePalette(module, mech),
      hp: module.hp ?? HP[module.size],
      parts: module.parts,
    });
  }
  const holds: Holds = Object.fromEntries(
    chunks.flatMap((c): [string, Held][] => (SLOTS[c.slot as SlotName]?.type === "hand" ? [[c.slot, heldOf(c.module!, free(c.slot, chunks))]] : [])),
  );
  for (const mode of Object.values(mech.modes ?? {}))
    if (traits(mode).ground) {
      settled.delete(mode);
      const m = worldMatrices(modeAt(mode, 1)),
        p = new THREE.Vector3();
      let low = Infinity;
      for (const s of expand({ chunks }))
        if (/Leg|foot/.test(s.bone)) for (const v of reachOf(s)) low = Math.min(low, p.copy(v).applyMatrix4(m[s.bone]).y);
      settled.set(mode, -low);
    }
  if (mech.modes && Object.keys(holds).length) findDocks(mech, chunks, holds);
  return { name: loadout.name ?? mech.name, title: loadout.title ?? mech.title, concept: loadout.concept ?? mech.concept, mech, chunks, holds };
}

const reach = (parts: readonly Solid[]) =>
  new THREE.Box3().setFromPoints(solidsOf({ kind: "module", slot: "crest", from: "", palette: {}, parts, at: new THREE.Matrix4() }).flatMap(reachOf));
/** Is the hand across from this one free to help? Not if it holds something, or a shield is strapped to its arm. */
const free = (slot: string, chunks: Chunk[]) => {
  const S = slot.endsWith("L") ? "R" : "L";
  return !chunks.some((c) => c.slot === `hand.${S}` || c.slot === `arm.${S}`);
};
function heldOf(module: Module, second: boolean): Held {
  const ends = module.parts.filter((p) => p.tuck);
  return { hold: module.hold ?? "gun", ...(second && module.second && { second: module.second }), ...(ends.length && { tuck: reach(ends).min.z }) };
}
/** Points all over the skin of some solids, so close together that nothing slips between them. In the bone's space, by bone. */
export function dots(solids: Placed[]): [Bone, THREE.Vector3[]][] {
  const by = new Map<Bone, Map<number, THREE.Vector3>>(),
    p = new THREE.Vector3();
  for (const s of solids) {
    const out = by.get(s.bone) ?? new Map<number, THREE.Vector3>(),
      at = reachOf(s);
    by.set(s.bone, out);
    for (let i = 0; i < at.length; i += 3) {
      const [a, b, c] = at.slice(i, i + 3) as [THREE.Vector3, THREE.Vector3, THREE.Vector3],
        n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / CELL));
      for (let u = 0; u <= n; u++)
        for (let v = 0; v <= n - u; v++) {
          p.set(0, 0, 0)
            .addScaledVector(a, 1 - (u + v) / n)
            .addScaledVector(b, u / n)
            .addScaledVector(c, v / n);
          const key = (Math.round(p.x) * 4096 + Math.round(p.y)) * 4096 + Math.round(p.z); // one for each cubic u
          if (!out.has(key)) out.set(key, p.clone());
        }
    }
  }
  return [...by].map(([bone, list]) => [bone, [...list.values()]]);
}
const CELL = 2, // u
  WIDE = 200, // cells
  cell = (p: THREE.Vector3) => Math.round(p.x / CELL + WIDE / 2) + WIDE * Math.round(p.y / CELL + WIDE / 2);
const STEPS = 20,
  SINK = 5; // u that a weapon ends up in the hull, as in a recess. Never in the head: there it would go through the face

/** One moment of the fold, felt from in front of the chest: how far the hull stands out there, cell by cell. */
interface Relief {
  u: number;
  high: Float32Array;
  chin: number;
  chest: THREE.Matrix4;
}
function reliefs(mode: Mode, hull: [Bone, THREE.Vector3[]][]): Relief[] {
  const first = stowShare(false),
    p = new THREE.Vector3();
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const u = i / STEPS,
      m = worldMatrices(modeAt(mode, first + (1 - first) * u)),
      back = m.chest.clone().invert(),
      high = new Float32Array(WIDE * WIDE).fill(-Infinity);
    let chin = Infinity;
    for (const [bone, list] of hull) {
      if (u < 0.4 && /Arm|hand|shield/.test(bone)) continue; // the arms have only just let go of it
      const M = back.clone().multiply(m[bone]);
      for (const d of list) {
        p.copy(d).applyMatrix4(M);
        if (p.z < 0) continue;
        const c = cell(p),
          z = p.z - (bone === "head" ? 1 : SINK * u);
        if (z > high[c]!) high[c] = z;
        if (bone === "head" && p.z > 8 && p.y < chin) chin = p.y;
      }
    }
    return { u, high, chin, chest: m.chest };
  });
}
/**
 * The way of each held weapon to the ship: it slides over the hull as it is at that moment, and ends along the keel, far end
 * ahead, its middle under the chest joint. So any weapon fits under any ship without anyone placing it.
 */
function findDocks(mech: Mech, chunks: Chunk[], holds: Holds) {
  const hull = dots(expand({ chunks }).filter((s) => SLOTS[s.slot as SlotName]?.type !== "hand" && !s.bone.startsWith("drone"))),
    own = spread(mech.slots, SLOTS) as Partial<Record<SlotName, string>>,
    armed = Object.entries(holds) as [SlotName, Held][],
    p = new THREE.Vector3();
  for (const [name, mode] of Object.entries(mech.modes ?? {})) {
    if (!traits(mode).dock) continue;
    const deck = traits(mode).dock === "deck",
      way = deck ? -1 : 1;
    const film = reliefs(mode, hull),
      ship = film[STEPS]!;
    for (const [slot, held] of armed) {
      const chunk = chunks.find((c) => c.slot === slot)!,
        gun = held.hold === "gun",
        skin = dots(solidsOf({ ...chunk, at: undefined })),
        r = new THREE.Box3().setFromPoints(skin.flatMap(([bone, list]) => (gun || bone.startsWith("grip") ? list : []))),
        mid = (r.min.z + r.max.z) / 2,
        half = (r.max.x - r.min.x) / 2,
        hand = slot.endsWith("L") ? -1 : 1,
        grab = held.second?.at[2] ?? 17, // one fist goes where the first of two would be
        side = grab < 0 ? (-hand as 1 | -1) : hand,
        x = armed.length > 1 ? -hand * (half + 2) : 0,
        dock: Dock = {
          pos: [x, 2 - way * mid, 0],
          deck,
          lock: [(-side * grab) / 2, Math.min(4, (deck ? Math.min(...film.map((f) => f.chin)) : film[0]!.chin) - half - 1), 0],
          side,
          mid,
          rail: [0, 0],
          lift: 0,
        };
      /** How far out the weapon has to be so that it just touches. */
      const over = ({ u, high }: Relief) => {
        const M = rideAt({ ...dock, pos: [dock.pos[0], dock.pos[1], 0], rail: [0, 0] }, u);
        let z = 8;
        for (const [bone, list] of skin)
          if (bone.startsWith("grip") || (gun && u > 0.8))
            // the sliding end is out again only under a ship
            for (const d of list) {
              p.copy(d).applyMatrix4(M);
              z = Math.max(z, (high[cell(p)] ?? -Infinity) - p.z);
            }
        return z;
      };
      // `dock` in a design is made for its own weapon. Any other lies where it comes closest: one that would hang from the chin slides back behind it.
      const meant = chunk.from === own[slot] ? mode.dock : undefined;
      if (meant) dock.pos = [x + meant[0], meant[1], meant[2]];
      else {
        const cost = (y: number) => {
          dock.pos = [x, y, 0];
          return over(ship) + Math.abs(y - 2 + way * mid) * 0.2;
        };
        // On a deck its rear end stands before the turret: from the chin on, the whole weapon looks ahead.
        const y = Array.from({ length: 18 }, (_, i) => (deck ? 12 + r.min.z : 2 - mid + 10) - i * 2)
          .map((y): [number, number] => [cost(y), y])
          .sort((a, b) => a[0] - b[0])[0]![1];
        cost(y);
        dock.pos = [x, y, over(ship)];
      }
      dock.rail = film.map(over);
      if (traits(mode).dock === "front") {
        // Its rear end sits 4u deep in the front of the chest, as in a mantlet, clear of the chin.
        dock.front = true;
        dock.pos = [x, Math.min(8, ship.chin - r.max.y - 1), 7 - r.min.z];
      }
      if (traits(mode).dock === "keel" && !traits(mode).ground)
        dock.lift = Math.max(0, 4 - new THREE.Vector3(0, 0, dock.pos[2] - r.min.y).applyMatrix4(ship.chest).y);
      (held.docks ??= {})[name] = dock;
    }
  }
}
const reachOf = (s: Placed): THREE.Vector3[] =>
  solidGeometry(s).flatMap(({ geometry }) => {
    const p = floats(geometry),
      out: THREE.Vector3[] = [];
    for (let i = 0; i < p.length; i += 3) out.push(new THREE.Vector3(p[i], p[i + 1], p[i + 2]));
    return out;
  });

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

/** Every solid after mirroring and copying: {id, name, bone, part, matrix, slot, frame, gear, hold, chunk}. Matrices are in the bone's space, in u. */
export function expand(assembly: Pick<Assembly, "chunks">): Placed[] {
  const out: Placed[] = [];
  for (const c of assembly.chunks) if (c.kind !== "module") out.push(...solidsOf(c));
  fitSkull(out);
  const armour = [...out];
  for (const c of assembly.chunks)
    if (c.kind === "module") {
      c.at = seat({ slot: c.slot as SlotName, mount: c.mount, module: c.module }, armour);
      out.push(...solidsOf(c));
    }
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
  const mine = (bone: Bone) => chunk.kind !== "region" || REGION_OF[bone] === chunk.slot;
  const tag = { slot: chunk.slot, chunk, frame: chunk.kind === "frame", gear: isModule ? chunk.from : undefined, hold: chunk.module?.hold };
  const base = isModule && chunk.at ? chunk.at : new THREE.Matrix4();
  chunk.parts.forEach((part) => {
    const bone = home ? (part.tuck ? (home.replace("grip", "tip") as Bone) : home) : (part as Part).bone,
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
  return base.equals(new THREE.Matrix4()) ? drawn : drawn.map((s) => ({ ...s, matrix: base.clone().multiply(s.matrix) }));
}
const seams = new WeakMap<Solid, Map<string, Placed>>();
/** A part with "weld", its near side pulled onto the part it names. It becomes a free shape with that edge in it. */
function welded(s: Placed, all: Placed[]): Placed {
  const known = seams.get(s.part) ?? new Map<string, Placed>(),
    key = `${s.id}@${s.bone}`;
  seams.set(s.part, known);
  const have = known.get(key);
  if (have) return { ...s, part: have.part, matrix: have.matrix };
  const body = all.filter((o) => o.bone === s.bone && o.part.name === s.part.weld && o.part !== s.part);
  if (!body.length) return s; // the checker says so
  const onto = skinOf(body.flatMap((o) => solidGeometry(o).flatMap(({ geometry }) => floats(geometry)))),
    mesh = solidGeometry(s).map(({ geometry, color }) => {
      const at = pullOnto(floats(geometry), onto);
      return { color, at, tri: Array.from({ length: at.length / 3 }, (_, i) => i) };
    });
  const { name, note, tuck, color } = s.part,
    part = { name, color, weld: s.part.weld, ...(note && { note }), ...(tuck && { tuck }), shape: "free", mesh } as Solid,
    done = { ...s, part, matrix: new THREE.Matrix4() };
  known.set(key, done);
  return done;
}

/** Where a module's space sits on its bone. A hand holds, an arm carries at a fixed strap; the rest come to rest on the armour. */
export function seat({ slot, mount, module }: { slot: SlotName; mount?: Mount; module?: Module }, solids: Placed[] = []): THREE.Matrix4 {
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
    rot = own?.rot ?? t.rot,
    line = new THREE.Vector3(...(own?.pos ?? t.line));
  if (!own?.pos) {
    const ax = new THREE.Vector3(),
      out = new THREE.Vector3(),
      az = new THREE.Vector3(),
      tris: number[][] = [];
    matrix(ZERO, rot).extractBasis(ax, out, az);
    for (const s of solids) if (s.bone === bone) for (const { geometry } of solidGeometry(s)) tris.push(floats(geometry));
    // Feel for the surface at the socket and round it; the lowest touch wins, so the plug is never in the air.
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3(),
      hit = new THREE.Vector3();
    const touch = (x: number, z: number) => {
      const from = line.clone().addScaledVector(ax, x).addScaledVector(az, z).addScaledVector(out, 60),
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
            const d = 60 - hit.distanceTo(from);
            if (best === null || d > best) best = d;
          }
      return best;
    };
    const hits = (
      [
        [0, 0],
        [2.2, 0],
        [-2.2, 0],
        [0, 2.2],
        [0, -2.2],
      ] as const
    )
      .map(([x, z]) => touch(x, z))
      .filter((v) => v !== null && v > -12) as number[];
    if (hits.length) line.addScaledVector(out, Math.min(...hits) - 0.8);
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
  const { list, map, root } = makeBones(),
    boneIndex = Object.fromEntries(BONES.map((b, i) => [b.name, i])) as Record<Bone, number>;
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
  const drawn = onlyFrame ? { chunks: assembly.chunks.map((c) => (c.kind === "frame" ? { ...c, parts: FRAME } : c)) } : assembly;
  for (const solid of expand(drawn)) {
    if (onlyFrame && !solid.frame) continue;
    for (const { geometry, color } of solidGeometry(solid)) {
      const n = geometry.getAttribute("position").count,
        paint = paintFor(solid.chunk.palette, color),
        key = `${paint.color}|${paint.finish}`;
      if (!paints.has(key)) paints.set(key, material(color, paint));
      triangles += n / 3;
      geometry.translate(...BONE[solid.bone].world).scale(U, U, U);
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
  addSockets(assembly, map);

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
    for (const s of REGIONS[slot as RegionName]?.carries ?? []) loose.push(...detach(s));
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
export const pieceTag = ({ slot, kind, from, hp }: Chunk) => ({
  slot,
  kind,
  from,
  ...(hp && { hp }),
  ...(kind === "region" && { carries: REGIONS[slot as RegionName].carries }),
});
/** Empty nodes an engine can parent things to: socket_<slot> for every hardpoint, muzzle_<slot>_<n> for every barrel fitted. */
export function addSockets(assembly: Assembly, bones: Record<Bone, THREE.Bone>) {
  const armour = assembly.chunks.filter((c) => c.kind !== "module").flatMap(solidsOf);
  for (const slot of slotNames) {
    const { bone } = SLOTS[slot],
      c = assembly.chunks.find((x) => x.slot === slot),
      mount = mountOf(assembly.mech, slot);
    if (mount === false && !c) continue;
    const socket = new THREE.Object3D();
    socket.name = `socket_${runtimeName(slot)}`;
    (c?.at ?? seat({ slot, mount }, armour)).decompose(socket.position, socket.quaternion, socket.scale);
    socket.position.multiplyScalar(U);
    bones[bone].add(socket);
    c?.module?.muzzles?.forEach((at, i) => {
      const o = new THREE.Object3D();
      o.name = `muzzle_${runtimeName(slot)}_${i}`;
      o.position.set(...at).multiplyScalar(U);
      socket.add(o);
    });
  }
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
  return [...by].map(([b, parts]) => {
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
    return loose;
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
