// Runs inside headless Chromium for tools/shot.mjs. Same picture every time: fixed poses, no clock.
import * as THREE from "three";
import { assemble, buildMech, buildModule } from "../src/build.js";
import { READY, solve } from "../src/clips.js";
import { clipsOf, sample } from "../src/modes.js";
import { inkLines, makeStage } from "../src/stage.js";
import { BONES, U } from "../src/skeleton.js";
import { SLOTS } from "../src/slots.js";

const stage = makeStage(document.querySelector("canvas"), { ground: "#7d8b99", preserve: true }), cam = new THREE.PerspectiveCamera(12, 1, 0.5, 200);
const VIEWS = { front: [0, 6], left: [90, 4], back: [180, 6], hero: [-32, 9], rear: [148, 14], top: [0, 89], low: [28, -2], deck: [-38, 34] };

function apply(mech, s) {
  for (const b of BONES) { const o = mech.bones[b.name]; o.quaternion.copy(s?.q[b.name] ?? new THREE.Quaternion()); o.position.copy(s?.at[b.name] ?? new THREE.Vector3(...b.local)).multiplyScalar(U); }
  mech.object.updateMatrixWorld(true); mech.skeleton.update();
}
const tag = (text) => Object.assign(document.createElement("div"), { textContent: text, style: "padding:8px" });

// shots: [{view, pose: "rest" | "ready" | {clip, time}, focus?, broken?: [slot], label}]
window.sheet = ({ mech: bp, loadout, module, library }, shots, { cols, cell, look = "paint" }) => {
  const W = cols * cell, H = Math.ceil(shots.length / cols) * cell, r = stage.renderer; r.setPixelRatio(1); r.setSize(W, H, true); r.setScissorTest(true);
  const flat = look === "clay" ? new THREE.MeshStandardMaterial({ color: "#c9c6bf", roughness: 0.8 }) : look === "silhouette" ? new THREE.MeshBasicMaterial({ color: "#0b0d11" }) : null;
  stage.setGround(look === "silhouette" ? "#f2f2ee" : "#7d8b99"); stage.floor.visible = !module && look !== "silhouette"; r.toneMapping = look === "silhouette" ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  let object, mech, clips;
  if (module) object = buildModule(module);
  else { const a = assemble(bp, loadout, library); mech = buildMech(a); if (look === "silhouette") for (const p of Object.values(mech.pieces)) p.lines = []; else inkLines(mech); clips = clipsOf(bp, a.holds); object = mech.object; }
  if (module) object.traverse((o) => { if (o.isMesh) o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 34), new THREE.LineBasicMaterial({ color: "#14161c", transparent: true, opacity: 0.55 }))); });
  if (flat) object.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(() => flat) : flat; });
  stage.scene.add(object);
  const sockets = [];
  shots.forEach((s, i) => {
    if (mech) { apply(mech, s.pose === "rest" ? null : s.pose === "ready" ? (({ q, hipsAt, drones }) => ({ q, at: { hips: hipsAt, ...drones } }))(solve(READY)) : sample(clips[s.pose.clip], s.pose.time)); for (const k of Object.keys(mech.pieces)) if (k !== "frame") (s.broken?.includes(k) ? mech.detach : mech.attach)(k); }
    const box = new THREE.Box3(); if (mech) for (const p of Object.values(mech.pieces)) { if (p.mesh.visible) { p.mesh.computeBoundingBox(); box.union(p.mesh.boundingBox); } } else box.setFromObject(object);
    const size = Math.max(...box.getSize(new THREE.Vector3()).toArray(), mech ? 2.2 : 0.1) * 1.12, at = s.focus ? mech.bones[s.focus].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0)) : box.getCenter(new THREE.Vector3()), span = s.focus ? 1.15 : size;
    const [yaw, up] = VIEWS[s.view].map((d) => (d * Math.PI) / 180), dist = span / 2 / Math.tan((6 * Math.PI) / 180);
    cam.position.set(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)).multiplyScalar(dist).add(at); cam.near = dist * 0.3; cam.far = dist * 3; cam.updateProjectionMatrix(); cam.lookAt(at); cam.updateMatrixWorld();
    const x = (i % cols) * cell, row = Math.floor(i / cols); r.setViewport(x, H - cell * (1 + row), cell, cell); r.setScissor(x, H - cell * (1 + row), cell, cell); r.render(stage.scene, cam);
    if (s.sockets) for (const slot of Object.keys(SLOTS)) { const o = object.getObjectByName("socket_" + slot.replace(".", "_")); if (!o) continue; const v = o.getWorldPosition(new THREE.Vector3()).project(cam); sockets.push([slot, x + ((v.x + 1) / 2) * cell, row * cell + ((1 - v.y) / 2) * cell]); }
  });
  const names = document.querySelector("#names"); names.style.cssText = `position:absolute;inset:0;width:${W}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;font:600 15px sans-serif;color:${look === "silhouette" ? "#333" : "#fff"}`;
  names.replaceChildren(...shots.map((s) => tag(s.label)), ...sockets.map(([n, x, y]) => Object.assign(tag(n), { style: `position:absolute;left:${x - 4}px;top:${y - 9}px;font:600 12px sans-serif;background:#111c;border-left:8px solid #ffd23f;padding:1px 5px` })));
  stage.scene.remove(object);
  return { W, H };
};
window.clipsFor = (bp, holds) => Object.fromEntries(Object.entries(clipsOf(bp, holds)).map(([k, c]) => [k, { time: c.time, hit: c.hit, loop: c.loop, mode: !!c.sample }]));
