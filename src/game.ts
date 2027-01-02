// The model as a game wants it: few triangles, one material, three levels of detail.
//   "one"    everything in a single mesh: cheapest to draw, cannot break. For crowds and far-off enemies.
//   "parts"  one mesh per breakable piece: armour can still fall off and weapons can be swapped.
import * as THREE from "three";
import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  type Assembly,
  type Chunk,
  type FullPaint,
  type Placed,
  STOCK,
  addEffects,
  addSockets,
  expand,
  paintFor,
  modulePalette,
  pieceTag,
  solidGeometry,
  solidsOf,
  tagModule,
} from "./build.ts";
import { toBin } from "../fx/bin.ts";
import { type Bundle, bare } from "../fx/format.ts";
import { bundleOf, bundleOfModule } from "./effects.ts";
import { gameClips } from "./facts.ts";
import { paletteWidth, writeGlb } from "./pack.ts";
import { modeAt, turretOf, worldMatrices } from "./modes.ts";
import { BONES, BONE, HIDDEN, U, hideForms, runtimeName } from "./skeleton.ts";
import { type Rig, bonesOf, rigOf } from "./rig.ts";
import { floats } from "./shapes.ts";
import { type Painted, union } from "./union.ts";
import { SLOTS } from "./slots.ts";
import type { Bone, FormName, Library, Mode, Module } from "./types.ts";

export type Style = "one" | "parts";
/** For each level: at most this many triangles (or this share of them), and never further than `off` u from the true shape. */
const LEVELS: Record<Style, { most: number; share: number; off: number }[]> = {
  one: [
    { most: 9000, share: 1, off: 0.35 },
    { most: 3500, share: 0.45, off: 1.2 },
    { most: 1200, share: 0.15, off: 4 },
  ],
  parts: [
    { most: Infinity, share: 1, off: 0.03 },
    { most: Infinity, share: 0.5, off: 0.8 },
    { most: Infinity, share: 0.2, off: 2 },
  ],
};
const DEG = Math.PI / 180,
  boneIndex = Object.fromEntries(BONES.map((b, i) => [b.name, i])) as Record<Bone, number>;

export interface GameModel {
  paints: FullPaint[];
  /** What the designer drew, before any of this. */
  drawn: number;
  /** Solids that could not be closed. Should be 0. */
  loose: number;
  /** Near to far. Each is a whole model by itself: no program shows two of them on top of each other. */
  levels: { object: THREE.Group; triangles: number; meshes: number }[];
}
interface Bit {
  bone: Bone;
  slot: Chunk["slot"];
  /** Corners in the bone's space, in u; three corner numbers for a triangle; one paint for a triangle. */
  at: number[];
  tri: number[];
  paint: number[];
}

/** Turns a solid into triangles with paint numbers, and lists each paint once. */
function painter(paints: FullPaint[]) {
  const seen = new Map<string, number>();
  return (s: Placed, at?: THREE.Matrix4): Painted[] =>
    solidGeometry(s).map(({ geometry, color }) => {
      const p = paintFor(s.chunk.palette, color),
        key = `${p.color}|${p.finish}`;
      if (!seen.has(key)) {
        seen.set(key, paints.length);
        paints.push(p);
      }
      return { paint: seen.get(key)!, tri: [...floats(at ? geometry.applyMatrix4(at) : geometry)] };
    });
}

/** A mech in one style or the other, or a module by itself (which has no bones, so it is always one mesh). */
export async function gameModel(subject: Assembly | Module, style: Style): Promise<GameModel> {
  const module = "fits" in subject ? subject : null,
    assembly = module ? null : (subject as Assembly),
    rig = assembly?.rig;
  if (module) style = "one";
  await MeshoptSimplifier.ready;
  const paints: FullPaint[] = [],
    shells = new Map<string, { bone: Bone; slot: Chunk["slot"]; solids: Painted[][] }>();
  const color = painter(paints);
  let drawn = 0;
  const solids = assembly
    ? expand(assembly)
    : solidsOf({ kind: "module", slot: "crest", from: module!.name, palette: modulePalette(module!, STOCK), module: module!, parts: module!.parts });
  for (const s of solids) {
    // What moves together is welded together: one skin for each bone, and in "parts" for each piece on it.
    const key = style === "one" ? s.bone : `${s.bone}|${s.slot}`;
    if (!shells.has(key)) shells.set(key, { bone: s.bone, slot: s.slot, solids: [] });
    const own = color(s);
    for (const { tri } of own) drawn += tri.length / 9;
    shells.get(key)!.solids.push(own);
  }
  const bits: Bit[] = [];
  let loose = 0;
  for (const { bone, slot, solids } of shells.values()) {
    const skin = await union(solids);
    loose += skin.loose;
    bits.push({ bone, slot, ...skin });
  }

  const paint = new THREE.MeshStandardMaterial({ name: "palette" }),
    groups = new Map<string, Bit[]>();
  for (const b of bits) {
    const k = style === "one" ? subject.name : b.slot;
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  const wholes = [...groups].map(([key, own]) => [key, joined(own, !module, rig)] as const);
  const levels = LEVELS[style].map((want) => {
    const { map, root, list } = bonesOf(rigOf({ rig })),
      object = new THREE.Group(),
      level = { object, triangles: 0, meshes: 0 };
    object.name = subject.name;
    if (assembly) object.add(root);
    root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(list); // it reads where the bones are now, so not before this line
    for (const [key, whole] of wholes) {
      const index = fewer(whole, want);
      if (!index.length) continue;
      const geometry = dressed(whole, index, paints.length, !module, rig?.u),
        mesh = module ? new THREE.Mesh(geometry, paint) : new THREE.SkinnedMesh(geometry, paint),
        chunk = style === "parts" ? assembly!.chunks.find((c) => c.slot === key) : undefined;
      mesh.name = chunk ? `piece_${runtimeName(chunk.slot)}` : `${key}_body`;
      if (chunk) mesh.userData = pieceTag(chunk);
      object.add(mesh);
      if (mesh instanceof THREE.SkinnedMesh) mesh.bind(skeleton, new THREE.Matrix4());
      level.triangles += index.length / 3;
      level.meshes++;
    }
    if (assembly) addEffects(assembly, map);
    if (rig) return level; // another body has no forms and no sockets
    hideForms(map);
    if (assembly) addSockets(assembly, map);
    else tagModule(object, module!);
    return level;
  });
  return { paints, drawn, loose, levels };
}

interface Whole {
  at: Float32Array;
  index: Uint32Array;
  bone: number[];
  paint: number[];
}
/** Two corners closer than a hair are one. Kept apart, the thin face between them falls away and leaves a hole. */
const snapped = (x: number) => Math.round(x * 1000) / 1000;
/** All of it in one list, corners shared where place, bone and colour agree. */
function joined(bits: Bit[], onBones: boolean, rig?: Rig): Whole {
  const rest = rig && new Map(rig.joints.map((j, i) => [j.name, { world: j.world, i }])),
    ids = new Map<string, number>(),
    at: number[] = [],
    index: number[] = [],
    bone: number[] = [],
    paint: number[] = [];
  for (const b of bits) {
    const o = onBones ? (rest?.get(b.bone)?.world ?? BONE[b.bone].world) : [0, 0, 0];
    for (let i = 0; i < b.tri.length; i += 3) {
      const color = b.paint[i / 3]!,
        t = [0, 1, 2].map((k) => {
          const p = [0, 1, 2].map((j) => snapped(b.at[b.tri[i + k]! * 3 + j]! + o[j]!)),
            key = `${p.map(Math.fround).join()},${b.bone},${color}`;
          if (!ids.has(key)) {
            ids.set(key, bone.length);
            at.push(...p);
            bone.push(rest?.get(b.bone)?.i ?? boneIndex[b.bone]);
            paint.push(color);
          }
          return ids.get(key)!;
        });
      if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) index.push(...t);
    }
  }
  return { at: new Float32Array(at), index: new Uint32Array(index), bone, paint };
}
function fewer(w: Whole, { most, share, off }: { most: number; share: number; off: number }): Uint32Array {
  const target = Math.floor(Math.min(most, (w.index.length / 3) * share)) * 3;
  const index = MeshoptSimplifier.simplify(w.index, w.at, 3, share === 1 && most === Infinity ? 0 : target, off, ["ErrorAbsolute", "Prune"])[0],
    place = new Map<string, number>(),
    kept = new Map<string, number[]>();
  // Fewer corners can press a thin part flat: two faces back to back with nothing between them. Both go, and the skin stays closed.
  for (let i = 0; i < index.length; i += 3) {
    const t = [0, 1, 2].map((k) => {
      const key = [...w.at.subarray(index[i + k]! * 3, index[i + k]! * 3 + 3), w.bone[index[i + k]!]].join();
      if (!place.has(key)) place.set(key, place.size);
      return place.get(key)!;
    });
    const k = t.indexOf(Math.min(...t)),
      [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
    if (!kept.get(`${a},${c},${b}`)?.pop()) kept.set(`${a},${b},${c}`, [...(kept.get(`${a},${b},${c}`) ?? []), i + 1]);
  }
  return new Uint32Array([...kept.values()].flat().flatMap((i) => [...index.subarray(i - 1, i + 2)]));
}
/** Corners to a skinned mesh: hard edges back where they were, colour as a spot on the palette picture. */
function dressed(w: Whole, index: Uint32Array, colors: number, onBones: boolean, u = U): THREE.BufferGeometry {
  const n = index.length,
    pos = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    joint = new Uint8Array(n * 4),
    weight = new Uint8Array(n * 4),
    wide = paletteWidth(colors);
  index.forEach((v, i) => {
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = w.at[v * 3 + k]! * u;
    uv[i * 2] = (w.paint[v]! + 0.5) / wide;
    uv[i * 2 + 1] = 0.5;
    joint[i * 4] = w.bone[v]!;
    weight[i * 4] = 255;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (onBones) {
    g.setAttribute("skinIndex", new THREE.BufferAttribute(joint, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
  }
  return mergeVertices(toCreasedNormals(g, 38 * DEG), 1e-7);
}

export interface GameFiles extends GameModel {
  /** One for each level. The names say which: kestrel-one.glb, kestrel-one-lod1.glb, kestrel-one-lod2.glb. */
  files: { name: string; data: ArrayBuffer }[];
  /** His effects, twice: as text, and packed. Empty: he has none. */
  effects: { name: string; data: ArrayBuffer }[];
}
[];
/** What they look like. When each one plays is in the model. */
export const effectFiles = (fx: Bundle | null, name: string): GameFiles["effects"] =>
  fx
    ? [
        { name: `${name}.fx.json`, data: new TextEncoder().encode(JSON.stringify({ fx: 1, effects: fx.effects } satisfies Bundle)).buffer },
        { name: `${name}.fxpack`, data: toBin(fx).buffer },
      ]
    : [];
/** The finished files, and what went into them. The moves are in the first one: the bones are the same in all three. */
export async function gameFiles(
  subject: Assembly | Module,
  style: Style,
  name: string,
  effects: Library["effects"] = {},
  /** Without extras, for an engine that has no fx/extra. */
  isPlain = false,
): Promise<GameFiles> {
  const model = await gameModel(subject, style),
    clips = "fits" in subject ? [] : gameClips(subject).map((c) => c.optimize()),
    full = "fits" in subject ? bundleOfModule(subject, effects) : bundleOf(subject),
    fx = full && isPlain ? bare(full) : full,
    files: GameFiles["files"] = [];
  for (const [i, { object }] of model.levels.entries())
    files.push({ name: `${name}${i ? `-lod${i}` : ""}.glb`, data: await writeGlb(object, i ? [] : clips, model.paints, i ? null : fx) });
  return { ...model, files, effects: effectFiles(fx, name) };
}
/** One line per file for people. */
export const summary = ({ drawn, loose, levels, files, effects }: GameFiles): string[] => [
  ...files.map(
    ({ name, data }, i) =>
      `${name}  ${levels[i]!.triangles.toLocaleString("en")} triangles in ${levels[i]!.meshes} mesh${levels[i]!.meshes > 1 ? "es" : ""}, ${Math.round(data.byteLength / 1024)} KB`,
  ),
  ...effects.map(({ name, data }) => `${name}  his effects, ${Math.max(1, Math.round(data.byteLength / 1024))} KB`),
  `The design has ${drawn.toLocaleString("en")} triangles. ${loose ? `${loose} shapes in it stay open.` : "Every surface is closed."}`,
];

/** What turns by itself in a form: the turret with its guns. The rest is the hull. */
const pieceOf = (form: FormName, mode: Mode, bone: Bone): string => {
  if (form !== "tank") return "body";
  if (mode.turret === "gun") return turretOf(mode).includes(bone) ? "turret" : "hull";
  if (bone in SLOTS && SLOTS[bone as keyof typeof SLOTS].type === "tank-gun") return "gun";
  return turretOf(mode).includes(bone) ? "turret" : "hull";
};
/**
 * One form without bones, for a game that has no robot: `body` of a ship, or `hull`, `turret` and `gun` of a tank.
 * What touches is welded, so nothing is left inside. Zero of a tank is on the ground under the middle of its turret:
 * the neck, or the foot of the gun if only that turns, and then the gun is the turret. A ship leans about its middle, so there it is the middle.
 */
export async function formModel(
  assembly: Assembly,
  form: FormName,
  most: number,
): Promise<{ object: THREE.Group; triangles: Record<string, number> }> {
  const mode = assembly.modes?.[form];
  if (!mode) throw new Error(`"${assembly.name}" has no form "${form}". See docs/reference/transform.md`);
  await MeshoptSimplifier.ready;
  const world = worldMatrices(modeAt(form, mode)),
    neck = world.head.elements,
    [x, , z] = mode.pivot ?? [0, 0, 0],
    zero = new THREE.Matrix4().makeTranslation(-neck[12]! - x, 0, -neck[14]! - z),
    paints: FullPaint[] = [],
    color = painter(paints),
    pieces = new Map<string, Painted[][]>();
  for (const s of expand(assembly)) {
    const at = world[s.bone];
    if (at.getMaxScaleOnAxis() < HIDDEN * 2) continue; // put away in this form
    const piece = pieceOf(form, mode, s.bone);
    pieces.set(piece, [...(pieces.get(piece) ?? []), color(s, zero.clone().multiply(at))]);
  }
  const wholes: [string, Whole][] = [];
  for (const [piece, solids] of pieces) wholes.push([piece, joined([{ bone: "root" as Bone, slot: "crest", ...(await union(solids)) }], false)]);
  // By the root of its size: a small gun with its fair share would have no shape left.
  const size = (w: Whole) => Math.sqrt(w.index.length / 3),
    all = wholes.reduce((n, [, w]) => n + size(w), 0),
    object = new THREE.Group(),
    triangles: Record<string, number> = {};
  object.name = assembly.name;
  for (const [piece, whole] of wholes) {
    const index = fewer(whole, { most: (most * size(whole)) / all, share: 1, off: 4 });
    triangles[piece] = index.length / 3;
    object.add(flat(piece, whole, index, paints));
  }
  // The empty points for shots and effects, each on the part that carries it.
  const { map, root } = bonesOf(rigOf({}));
  addEffects(assembly, map);
  addSockets(assembly, map);
  root.updateMatrixWorld(true);
  const nodes = Object.entries(map).flatMap(([name, bone]) => {
    const own: THREE.Object3D[] = [],
      look = (o: THREE.Object3D) => void (/^(muzzle|fx)_/.test(o.name) ? own.push(o) : o instanceof THREE.Bone || o.children.forEach(look));
    bone.children.forEach(look);
    return own.map((o) => ({ o, bone: name as Bone }));
  });
  for (const { o, bone } of nodes) {
    if (world[bone].getMaxScaleOnAxis() < HIDDEN * 2) continue;
    const on = map[bone].matrixWorld.clone().invert().multiply(o.matrixWorld),
      node = new THREE.Object3D();
    on.setPosition(new THREE.Vector3().setFromMatrixPosition(on).divideScalar(U)); // as the solids: in u
    zero.clone().multiply(world[bone]).multiply(on).decompose(node.position, node.quaternion, node.scale);
    node.position.multiplyScalar(U);
    node.name = o.name;
    (object.getObjectByName(pieceOf(form, mode, bone)) ?? object).add(node);
  }
  if (form === "ship") {
    const middle = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
    for (const o of object.children as THREE.Mesh[]) {
      o.geometry?.translate(0, -middle.y, -middle.z);
      for (const node of o.geometry ? o.children : [o]) node.position.add(new THREE.Vector3(0, -middle.y, -middle.z));
    }
  }
  return { object, triangles };
}
/**
 * All of it, for a game that only moves stiff parts: each bone carries its own mesh, nothing is skinned.
 * A robot brings the moves that show the change: `idle`, and of each form `to-<form>`, `<form>` and `from-<form>`. `every`: all his moves.
 * A creature always brings all of its moves.
 */
export async function stiffModel(
  assembly: Assembly,
  most: number,
  every = false,
): Promise<{ object: THREE.Group; clips: THREE.AnimationClip[]; triangles: number }> {
  await MeshoptSimplifier.ready;
  const paints: FullPaint[] = [],
    color = painter(paints),
    { rig } = assembly,
    { joints, u } = rigOf(assembly),
    world = Object.fromEntries(joints.map((j) => [j.name, j.world])) as unknown as Record<Bone, readonly [number, number, number]>,
    moves = gameClips(assembly),
    solids = new Map<Bone, Painted[][]>();
  /** The bone that carries a part. A foot that never turns against its shin is one piece with it. */
  const carrier = (bone: Bone): Bone => {
    const { parent } = joints.find((j) => j.name === bone)!;
    return rig && parent && parent !== "root" && moves.every((c) => isStill(c, runtimeName(bone))) ? carrier(parent as Bone) : bone;
  };
  for (const s of expand(assembly)) {
    const on = carrier(s.bone),
      [a, b] = [world[s.bone], world[on]];
    solids.set(on, [...(solids.get(on) ?? []), color(s, new THREE.Matrix4().makeTranslation(a[0] - b[0], a[1] - b[1], a[2] - b[2]))]);
  }
  const bits: Bit[] = [];
  for (const [bone, own] of solids) bits.push({ bone, slot: "crest", ...(await union(own)) });
  const { map, root } = bonesOf(rigOf(assembly)),
    object = new THREE.Group(),
    whole = joined(bits, true, rig),
    index = fewer(whole, { most, share: 1, off: 4 });
  object.name = assembly.name;
  object.add(root);
  for (const bone of solids.keys()) {
    const number = joints.findIndex((j) => j.name === bone),
      own = index.filter((_, i) => whole.bone[index[i - (i % 3)]!] === number);
    if (!own.length) continue;
    const mesh = flat(`${runtimeName(bone)}_mesh`, whole, own, paints, u),
      [x, y, z] = world[bone];
    mesh.geometry.translate(-x * u, -y * u, -z * u);
    map[bone].add(mesh);
  }
  addEffects(assembly, map);
  const triangles = index.length / 3;
  if (rig) return { object, clips: moves, triangles }; // another body has no forms and no sockets
  hideForms(map);
  addSockets(assembly, map);
  const shown = ["idle", ...Object.keys(assembly.modes ?? {}).flatMap((f) => [`to-${f}`, f, `from-${f}`])];
  return { object, clips: moves.filter((c) => every || shown.includes(c.name)), triangles };
}
/** A bone keeps its rest in a clip: no turn, no shift. */
const isStill = ({ tracks }: THREE.AnimationClip, bone: string) =>
  tracks.every(
    ({ name, values }) =>
      !name.startsWith(`${bone}.`) || (name.endsWith(".quaternion") && values.every((v, i) => Math.abs(v - +(i % 4 === 3)) < 1e-5)),
  );
/** Hard edges, and one material for each paint. */
function flat(name: string, w: Whole, index: Uint32Array, paints: FullPaint[], u = U): THREE.Mesh {
  const used = paints.map((_, p) => p).filter((p) => index.some((v, i) => i % 3 === 0 && w.paint[v] === p)),
    g = new THREE.BufferGeometry(),
    at: number[] = [];
  for (const [m, p] of used.entries()) {
    const start = at.length / 3;
    for (let i = 0; i < index.length; i += 3)
      if (w.paint[index[i]!] === p) for (const v of index.subarray(i, i + 3)) at.push(...[0, 1, 2].map((k) => w.at[v * 3 + k]! * u));
    g.addGroup(start, at.length / 3 - start, m);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(
    g,
    used.map((p) => {
      const { color, finish } = paints[p]!;
      return new THREE.MeshStandardMaterial({ name: `${finish}_${color.slice(1)}`, color, ...(finish === "glow" && { emissive: color }) });
    }),
  );
  mesh.name = name;
  return mesh;
}
