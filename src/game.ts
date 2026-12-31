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
import type { Bundle } from "../fx/format.ts";
import { bundleOf, bundleOfModule } from "./effects.ts";
import { gameClips } from "./facts.ts";
import { paletteWidth, writeGlb } from "./pack.ts";
import { BONES, BONE, U, hideForms, runtimeName } from "./skeleton.ts";
import { type Rig, bonesOf, rigOf } from "./rig.ts";
import { floats } from "./shapes.ts";
import { type Painted, union } from "./union.ts";
import type { Bone, Library, Module } from "./types.ts";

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

/** A mech in one style or the other, or a module by itself (which has no bones, so it is always one mesh). */
export async function gameModel(subject: Assembly | Module, style: Style): Promise<GameModel> {
  const module = "fits" in subject ? subject : null,
    assembly = module ? null : (subject as Assembly),
    rig = assembly?.rig;
  if (module) style = "one";
  await MeshoptSimplifier.ready;
  const paints: FullPaint[] = [],
    seen = new Map<string, number>(),
    shells = new Map<string, { bone: Bone; slot: Chunk["slot"]; solids: Painted[][] }>();
  let drawn = 0;
  const solids = assembly
    ? expand(assembly)
    : solidsOf({ kind: "module", slot: "crest", from: module!.name, palette: modulePalette(module!, STOCK), module: module!, parts: module!.parts });
  for (const s of solids) {
    // What moves together is welded together: one skin for each bone, and in "parts" for each piece on it.
    const key = style === "one" ? s.bone : `${s.bone}|${s.slot}`;
    if (!shells.has(key)) shells.set(key, { bone: s.bone, slot: s.slot, solids: [] });
    const own: Painted[] = [];
    for (const { geometry, color } of solidGeometry(s)) {
      const p = paintFor(s.chunk.palette, color),
        key = `${p.color}|${p.finish}`;
      if (!seen.has(key)) {
        seen.set(key, paints.length);
        paints.push(p);
      }
      const tri = [...floats(geometry)];
      drawn += tri.length / 9;
      own.push({ paint: seen.get(key)!, tri });
    }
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
export const effectFiles = (fx: Bundle | null, name: string): GameFiles["effects"] =>
  fx
    ? [
        { name: `${name}.fx.json`, data: new TextEncoder().encode(JSON.stringify(fx)).buffer },
        { name: `${name}.fxpack`, data: toBin(fx).buffer },
      ]
    : [];
/** The finished files, and what went into them. The moves are in the first one: the bones are the same in all three. */
export async function gameFiles(subject: Assembly | Module, style: Style, name: string, effects: Library["effects"] = {}): Promise<GameFiles> {
  const model = await gameModel(subject, style),
    clips = "fits" in subject ? [] : gameClips(subject).map((c) => c.optimize()),
    fx = "fits" in subject ? bundleOfModule(subject, effects) : bundleOf(subject),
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
