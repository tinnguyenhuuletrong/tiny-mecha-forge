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
  addSockets,
  expand,
  paintFor,
  modulePalette,
  pieceTag,
  solidGeometry,
  solidsOf,
  tagModule,
} from "./build.ts";
import { leaks } from "./leaks.ts";
import { makeClips } from "./modes.ts";
import { paletteWidth, writeGlb } from "./pack.ts";
import { BONES, BONE, U, makeBones, runtimeName } from "./skeleton.ts";
import { floats } from "./shapes.ts";
import type { Bone, Module } from "./types.ts";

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
    { most: Infinity, share: 0.5, off: 0.6 },
    { most: Infinity, share: 0.2, off: 2 },
  ],
};
const DEG = Math.PI / 180,
  boneIndex = Object.fromEntries(BONES.map((b, i) => [b.name, i])) as Record<Bone, number>;

export interface GameModel {
  object: THREE.Group;
  paints: FullPaint[];
  /** What the designer drew, before any of this. */
  drawn: number;
  levels: { triangles: number; meshes: number }[];
}
interface Bit {
  bone: Bone;
  slot: Chunk["slot"];
  paint: number;
  /** Corners in the bone's space, in u. */
  tri: number[];
}

/** A mech in one style or the other, or a module by itself (which has no bones, so it is always one mesh). */
export async function gameModel(subject: Assembly | Module, style: Style): Promise<GameModel> {
  const module = "fits" in subject ? subject : null,
    assembly = module ? null : (subject as Assembly);
  if (module) style = "one";
  await MeshoptSimplifier.ready;
  const paints: FullPaint[] = [],
    seen = new Map<string, number>(),
    bits: Bit[] = [];
  const solids = assembly
    ? expand(assembly)
    : solidsOf({ kind: "module", slot: "crest", from: module!.name, palette: modulePalette(module!, STOCK), module: module!, parts: module!.parts });
  for (const s of solids)
    for (const { geometry, color } of solidGeometry(s)) {
      const p = paintFor(s.chunk.palette, color),
        key = `${p.color}|${p.finish}`;
      if (!seen.has(key)) {
        seen.set(key, paints.length);
        paints.push(p);
      }
      bits.push({ bone: s.bone, slot: s.slot, paint: seen.get(key)!, tri: floats(geometry) });
    }
  const drawn = bits.reduce((n, b) => n + b.tri.length / 9, 0);
  peel(bits, (b) => (style === "one" ? b.bone : `${b.bone}|${b.slot}`));

  const { map, root, list } = makeBones(),
    object = new THREE.Group(),
    paint = new THREE.MeshStandardMaterial({ name: "palette" }),
    groups = new Map<string, Bit[]>();
  object.name = subject.name;
  if (assembly) object.add(root);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(list); // it reads where the bones are now, so not before this line
  for (const b of bits) {
    const k = style === "one" ? subject.name : b.slot;
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  const levels: GameModel["levels"] = LEVELS[style].map(() => ({ triangles: 0, meshes: 0 }));
  for (const [key, own] of groups) {
    const whole = joined(own, !module);
    LEVELS[style].forEach((want, i) => {
      const index = fewer(whole, want);
      if (!index.length) return;
      const geometry = dressed(whole, index, paints.length, !module),
        mesh = module ? new THREE.Mesh(geometry, paint) : new THREE.SkinnedMesh(geometry, paint),
        chunk = style === "parts" ? assembly!.chunks.find((c) => c.slot === key) : undefined;
      mesh.name = `${chunk ? `piece_${runtimeName(chunk.slot)}` : key}_LOD${i}`;
      if (chunk) mesh.userData = pieceTag(chunk);
      object.add(mesh);
      if (mesh instanceof THREE.SkinnedMesh) mesh.bind(skeleton, new THREE.Matrix4());
      levels[i]!.triangles += index.length / 3;
      levels[i]!.meshes++;
    });
  }
  if (assembly) addSockets(assembly, map);
  else tagModule(object, module!);
  return { object, paints, drawn, levels };
}

/** Takes away every triangle that sits inside another solid of the same group: nobody will ever see it. */
function peel(bits: Bit[], groupOf: (b: Bit) => string) {
  const groups = new Map<string, { bit: Bit; box: THREE.Box3; full: number[]; solid: boolean }[]>();
  for (const bit of bits) {
    const at = bit.tri,
      box = new THREE.Box3().setFromArray(at),
      solid =
        leaks(
          at,
          at.slice(0, at.length / 3).map((_, i) => i),
        ).share < 0.02,
      k = groupOf(bit);
    groups.set(k, [...(groups.get(k) ?? []), { bit, box, full: at, solid }]);
  }
  const way = new THREE.Vector3(0.31, 0.83, 0.46).normalize(),
    [a, b, c, p, hit] = [0, 0, 0, 0, 0].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3],
    ray = new THREE.Ray(p, way);
  const SPOTS = [
    [0.96, 0.02],
    [0.02, 0.96],
    [0.02, 0.02],
    [0.49, 0.49],
    [0.49, 0.02],
    [0.02, 0.49],
    [0.33, 0.33],
  ] as const;
  for (const g of groups.values())
    for (const me of g) {
      const others = g.filter((o) => o !== me && o.solid && o.box.intersectsBox(me.box)),
        left: number[] = [],
        t = me.full;
      for (let i = 0; i < t.length; i += 9) {
        const hidden =
          others.length > 0 &&
          SPOTS.every(([u, v]) => {
            const w = 1 - u - v;
            p.set(
              t[i]! * w + t[i + 3]! * u + t[i + 6]! * v,
              t[i + 1]! * w + t[i + 4]! * u + t[i + 7]! * v,
              t[i + 2]! * w + t[i + 5]! * u + t[i + 8]! * v,
            );
            return others.some((o) => {
              if (!o.box.containsPoint(p)) return false;
              let n = 0;
              for (let j = 0; j < o.full.length; j += 9)
                if (ray.intersectTriangle(a.fromArray(o.full, j), b.fromArray(o.full, j + 3), c.fromArray(o.full, j + 6), false, hit)) n++;
              return n % 2 === 1;
            });
          });
        if (!hidden) for (let k = 0; k < 9; k++) left.push(t[i + k]!);
      }
      me.bit.tri = left;
    }
}

interface Whole {
  at: Float32Array;
  index: Uint32Array;
  bone: number[];
  paint: number[];
}
/** All of it in one list, corners shared where place, bone and colour agree. */
function joined(bits: Bit[], onBones: boolean): Whole {
  const ids = new Map<string, number>(),
    at: number[] = [],
    index: number[] = [],
    bone: number[] = [],
    paint: number[] = [];
  for (const b of bits) {
    const o = onBones ? BONE[b.bone].world : [0, 0, 0];
    for (let i = 0; i < b.tri.length; i += 9) {
      const t = [0, 3, 6].map((k) => {
        const p = [0, 1, 2].map((j) => b.tri[i + k + j]! + o[j]!),
          key = `${p.map((v) => Math.round(v * 200)).join()},${b.bone},${b.paint}`;
        if (!ids.has(key)) {
          ids.set(key, bone.length);
          at.push(...p);
          bone.push(boneIndex[b.bone]);
          paint.push(b.paint);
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
  return MeshoptSimplifier.simplify(w.index, w.at, 3, share === 1 && most === Infinity ? 0 : target, off, ["ErrorAbsolute", "Prune"])[0];
}
/** Corners to a skinned mesh: hard edges back where they were, colour as a spot on the palette picture. */
function dressed(w: Whole, index: Uint32Array, colors: number, onBones: boolean): THREE.BufferGeometry {
  const n = index.length,
    pos = new Float32Array(n * 3),
    uv = new Float32Array(n * 2),
    joint = new Uint8Array(n * 4),
    weight = new Uint8Array(n * 4),
    wide = paletteWidth(colors);
  index.forEach((v, i) => {
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = w.at[v * 3 + k]! * U;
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
  return mergeVertices(toCreasedNormals(g, 38 * DEG), 1e-5);
}

/** The finished file, and what went into it. */
export async function gameFile(subject: Assembly | Module, style: Style): Promise<GameModel & { data: ArrayBuffer }> {
  const model = await gameModel(subject, style),
    clips = "fits" in subject ? [] : makeClips(subject.mech, subject.holds).map((c) => c.optimize());
  return { ...model, data: await writeGlb(model.object, clips, model.paints) };
}
/** One line per level for people. */
export const summary = ({ drawn, levels, data }: GameModel & { data: ArrayBuffer }): string[] => [
  `${Math.round(data.byteLength / 1024)} KB, 1 material. The design has ${drawn.toLocaleString("en")} triangles.`,
  ...levels.map((l, i) => `LOD${i}  ${l.triangles.toLocaleString("en")} triangles in ${l.meshes} mesh${l.meshes > 1 ? "es" : ""}`),
];
