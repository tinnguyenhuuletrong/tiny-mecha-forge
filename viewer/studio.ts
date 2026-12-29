// Runs inside headless Chromium for tools/shot.ts. Same picture every time: fixed poses, no clock.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { type BuiltMech, assemble, buildMech, buildModule } from "../src/build.ts";
import { CLIPS, READY } from "../src/clips.ts";
import { type Holds, type Sample, bothOf, clipsOf, posed, sample } from "../src/modes.ts";
import { inkLines, makeStage } from "../src/stage.ts";
import { BONES, U } from "../src/skeleton.ts";
import { slotNames } from "../src/slots.ts";
import type { Bone, Library, Loadout, Mech, Module } from "../src/types.ts";

export interface Shot {
  view: keyof typeof VIEWS;
  pose: "rest" | "ready" | { clip: string; time: number };
  focus?: Bone;
  broken?: string[];
  sockets?: boolean;
  /** For this shot only; the sheet's look if left out. */
  look?: Look;
  /** From far away: does it still read when it is small? */
  small?: boolean;
  /** A finished picture to put here instead (a data URL). */
  picture?: string;
  label: string;
}
type Look = "paint" | "clay" | "silhouette";
export interface Sheet {
  cols: number;
  cell: number;
  look?: Look;
}
export interface GameShot {
  /** One file for each level, near to far. The moves are in the first. */
  levels: string[];
  clip?: string;
  time: number;
  labels: string[];
}
interface Subject {
  mech?: Mech;
  loadout?: Partial<Loadout>;
  module?: Module;
  library: Library;
}
declare global {
  interface Window {
    sheet: (subject: Subject, shots: Shot[], how: Sheet) => { W: number; H: number };
    levels: (files: GameShot[], cell: number) => Promise<{ W: number; H: number }>;
    clipsFor: (subject: Subject) => Record<string, { time: number; hit?: number; loop?: boolean; stowed?: number; mode: boolean }>;
  }
}

const stage = makeStage(document.querySelector("canvas")!, { ground: "#7d8b99", preserve: true }),
  cam = new THREE.PerspectiveCamera(12, 1, 0.5, 200);
const VIEWS = {
  front: [0, 6],
  left: [90, 4],
  back: [180, 6],
  hero: [-32, 9],
  rear: [148, 14],
  top: [0, 89],
  low: [28, -2],
  deck: [-38, 34],
} as const;

function apply(mech: BuiltMech, s: Sample | null) {
  for (const b of BONES) {
    const o = mech.bones[b.name];
    o.quaternion.copy(s?.q[b.name] ?? new THREE.Quaternion());
    o.position.copy(s?.at[b.name] ?? new THREE.Vector3(...b.local)).multiplyScalar(U);
    o.scale.copy(s?.size?.[b.name] ?? new THREE.Vector3(1, 1, 1));
  }
  mech.object.updateMatrixWorld(true);
  mech.skeleton.update();
}
const tag = (text: string) => Object.assign(document.createElement("div"), { textContent: text, style: "padding:8px" });

window.sheet = ({ mech: bp, loadout, module, library }, shots, { cols, cell, look = "paint" }) => {
  const W = cols * cell,
    H = Math.ceil(shots.length / cols) * cell,
    r = stage.renderer;
  r.setPixelRatio(1);
  r.setSize(W, H, true);
  r.setScissorTest(true);
  const clay = new THREE.MeshStandardMaterial({ color: "#c9c6bf", roughness: 0.8 }),
    black = new THREE.MeshBasicMaterial({ color: "#0b0d11" });
  let object: THREE.Object3D,
    mech: BuiltMech | null = null,
    clips: ReturnType<typeof clipsOf> = {},
    holds: Holds = {};
  if (module) object = buildModule(module, bp);
  else if (!bp) throw new Error("nothing to draw");
  else {
    const a = assemble(bp, loadout, library);
    mech = buildMech(a);
    inkLines(mech);
    clips = clipsOf(bp, a.holds);
    holds = a.holds;
    object = mech.object;
  }
  const meshes: THREE.Mesh[] = [],
    lines: THREE.Object3D[] = [];
  object.traverse((o) => {
    if (o instanceof THREE.Mesh) meshes.push(o);
    if (o instanceof THREE.LineSegments) lines.push(o);
  });
  if (module)
    for (const o of meshes)
      o.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(o.geometry, 34),
          new THREE.LineBasicMaterial({ color: "#14161c", transparent: true, opacity: 0.55 }),
        ),
      );
  const paint = new Map(meshes.map((o) => [o, o.material]));
  const dress = (as: Look) => {
    const flat = as === "clay" ? clay : as === "silhouette" ? black : null;
    for (const [o, own] of paint) o.material = flat ? (Array.isArray(own) ? own.map(() => flat) : flat) : own;
    for (const l of lines) if (as === "silhouette") l.visible = false;
    stage.setGround(as === "silhouette" ? "#f2f2ee" : "#7d8b99");
    stage.floor.visible = !module && as !== "silhouette";
    r.toneMapping = as === "silhouette" ? THREE.NoToneMapping : THREE.NeutralToneMapping;
  };
  stage.scene.add(object);
  const sockets: [string, number, number][] = [];
  shots.forEach((s, i) => {
    if (mech) {
      apply(mech, s.pose === "rest" ? null : s.pose === "ready" ? posed(READY, bothOf(holds)) : sample(clips[s.pose.clip]!, s.pose.time));
      for (const k of Object.keys(mech.pieces) as (keyof BuiltMech["pieces"])[])
        if (k !== "frame") (s.broken?.includes(k) ? mech.detach : mech.attach)(k);
    }
    dress(s.look ?? look);
    const box = new THREE.Box3();
    if (mech)
      for (const p of Object.values(mech.pieces)) {
        if (p.mesh.visible) {
          p.mesh.computeBoundingBox();
          box.union(p.mesh.boundingBox!);
        }
      }
    else box.setFromObject(object);
    const at =
      s.focus && mech
        ? mech.bones[s.focus].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0))
        : box.getCenter(new THREE.Vector3());
    const yaw = (VIEWS[s.view][0] * Math.PI) / 180,
      up = (VIEWS[s.view][1] * Math.PI) / 180,
      eye = new THREE.Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
    // Fit what this camera sees, not the box's longest side: a long blade held at a slant needs more room.
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
      above = new THREE.Vector3().crossVectors(eye, right);
    let half = mech ? 1.1 : 0.05;
    for (let c = 0; c < 8; c++) {
      const v = new THREE.Vector3(c & 1 ? box.max.x : box.min.x, c & 2 ? box.max.y : box.min.y, c & 4 ? box.max.z : box.min.z).sub(at);
      half = Math.max(half, Math.abs(v.dot(right)), Math.abs(v.dot(above)));
    }
    const dist = ((s.focus ? 0.575 : half * 1.08) * (s.small ? 4 : 1)) / Math.tan((6 * Math.PI) / 180);
    cam.position.copy(eye).multiplyScalar(dist).add(at);
    cam.near = dist * 0.3;
    cam.far = dist * 3;
    cam.updateProjectionMatrix();
    cam.lookAt(at);
    cam.updateMatrixWorld();
    const x = (i % cols) * cell,
      row = Math.floor(i / cols);
    r.setViewport(x, H - cell * (1 + row), cell, cell);
    r.setScissor(x, H - cell * (1 + row), cell, cell);
    r.render(stage.scene, cam);
    if (s.sockets)
      for (const slot of slotNames) {
        const o = object.getObjectByName(`socket_${slot.replace(".", "_")}`);
        if (!o) continue;
        const v = o.getWorldPosition(new THREE.Vector3()).project(cam);
        sockets.push([slot, x + ((v.x + 1) / 2) * cell, row * cell + ((1 - v.y) / 2) * cell]);
      }
  });
  const names = document.querySelector<HTMLElement>("#names")!;
  names.style.cssText = `position:absolute;inset:0;width:${W}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;font:600 15px sans-serif;color:#fff`;
  names.replaceChildren(
    ...shots.map((s) => {
      const t = tag(s.label);
      if ((s.look ?? look) === "silhouette") t.style.color = "#333";
      if (s.picture) t.style.background = `url(${s.picture}) center/cover`;
      return t;
    }),
    ...sockets.map(([n, x, y]) =>
      Object.assign(tag(n!), {
        style: `position:absolute;left:${x - 4}px;top:${y - 9}px;font:600 12px sans-serif;background:#111c;border-left:8px solid #ffd23f;padding:1px 5px`,
      }),
    ),
  );
  stage.scene.remove(object);
  return { W, H };
};
/** Photographs finished game files: loaded back from the bytes, one level at a time, in the middle of a move. */
window.levels = async (files, cell) => {
  const cols = files[0]!.levels.length,
    W = cols * cell,
    H = files.length * cell,
    r = stage.renderer;
  r.setPixelRatio(1);
  r.setSize(W, H, true);
  r.setScissorTest(true);
  stage.setGround("#7d8b99");
  for (const [row, f] of files.entries()) {
    let clip: THREE.AnimationClip | undefined;
    for (const [i, file] of f.levels.entries()) {
      const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(atob(file), (c) => c.charCodeAt(0)).buffer, ""),
        mixer = new THREE.AnimationMixer(scene);
      clip ??= animations.find((a) => a.name === f.clip);
      if (clip) mixer.clipAction(clip).play();
      mixer.setTime(f.time);
      stage.scene.add(scene);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
        o.frustumCulled = false;
      });
      scene.updateMatrixWorld(true);
      if (!i) {
        const box = new THREE.Box3().setFromObject(scene, true),
          at = box.getCenter(new THREE.Vector3()),
          half = box.getSize(new THREE.Vector3()).length() / 2,
          dist = (half * 0.74) / Math.tan((6 * Math.PI) / 180);
        cam.position.set(-0.52, 0.16, 0.84).normalize().multiplyScalar(dist).add(at);
        cam.near = dist * 0.3;
        cam.far = dist * 3;
        cam.updateProjectionMatrix();
        cam.lookAt(at);
      }
      r.setViewport(i * cell, H - cell * (row + 1), cell, cell);
      r.setScissor(i * cell, H - cell * (row + 1), cell, cell);
      r.render(stage.scene, cam);
      stage.scene.remove(scene);
    }
  }
  const names = document.querySelector<HTMLElement>("#names")!;
  names.style.cssText = `position:absolute;inset:0;width:${W}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;font:600 15px sans-serif;color:#fff`;
  names.replaceChildren(...files.flatMap((f) => f.labels.map(tag)));
  return { W, H };
};
window.clipsFor = ({ mech, loadout, library }) =>
  Object.fromEntries(
    Object.entries(clipsOf(mech, assemble(mech!, loadout, library).holds)).map(([k, c]) => [
      k,
      { time: c.time, hit: c.hit, loop: c.loop, stowed: c.stowed, mode: !(k in CLIPS) },
    ]),
  );
