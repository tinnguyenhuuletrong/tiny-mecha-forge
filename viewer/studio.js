// Runs inside headless Chromium for tools/shot.mjs. Same picture every time: fixed poses, no clock.
import * as THREE from "three";
import { buildMech } from "../src/build.js";
import { CLIPS, READY, solve } from "../src/clips.js";
import { inkLines, makeStage } from "../src/stage.js";
import { BONES, U } from "../src/skeleton.js";

const canvas = document.querySelector("canvas");
const stage = makeStage(canvas, { ground: "#7d8b99", preserve: true });
const cam = new THREE.PerspectiveCamera(12, 1, 0.5, 200);

function apply(mech, pose) {
  if (!pose) { for (const b of BONES) mech.bones[b.name].quaternion.identity(); mech.bones.hips.position.set(...b0).multiplyScalar(U); return; }
  const { q, hipsAt } = solve(pose);
  for (const b of BONES) mech.bones[b.name].quaternion.copy(q[b.name]);
  mech.bones.hips.position.copy(hipsAt).multiplyScalar(U);
}
const b0 = BONES.find((b) => b.name === "hips").local;
const VIEWS = { front: [0, 6], left: [90, 4], back: [180, 6], hero: [-32, 9], rear: [148, 14], top: [0, 70], low: [28, -2] };

// shots: [{view, pose:"rest"|"ready"|{clip,time}, focus?:"head", label}]
window.sheet = (bp, shots, { cols, cell, look = "paint" }) => {
  const rows = Math.ceil(shots.length / cols), W = cols * cell, H = rows * cell, r = stage.renderer;
  r.setPixelRatio(1); r.setSize(W, H, true); r.setScissorTest(true);
  const mech = buildMech(bp); inkLines(mech); stage.scene.add(mech.object);
  if (look !== "paint") {
    const flat = look === "clay" ? new THREE.MeshStandardMaterial({ color: "#c9c6bf", roughness: 0.8 }) : new THREE.MeshBasicMaterial({ color: "#0b0d11" });
    mech.mesh.material = mech.mesh.material.map(() => flat);
    if (look === "silhouette") { stage.setGround("#f2f2ee"); mech.object.traverse((o) => { if (o.name === "ink") o.visible = false; }); stage.floor.visible = false; stage.renderer.toneMapping = THREE.NoToneMapping; }
  }
  const box = new THREE.Box3();
  shots.forEach((s, i) => {
    const pose = s.pose === "rest" ? null : s.pose === "ready" ? READY : CLIPS[s.pose.clip].pose(s.pose.time);
    apply(mech, pose); mech.object.updateMatrixWorld(true); mech.skeleton.update();
    mech.mesh.computeBoundingBox(); box.copy(mech.mesh.boundingBox);
    const at = s.focus ? mech.bones[s.focus].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0)) : box.getCenter(new THREE.Vector3());
    const span = s.focus ? 1.15 : Math.max(...box.getSize(new THREE.Vector3()).toArray(), 2.2) * 1.08;
    const [yaw, up] = VIEWS[s.view].map((d) => (d * Math.PI) / 180), dist = span / 2 / Math.tan((6 * Math.PI) / 180);
    cam.position.set(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up)).multiplyScalar(dist).add(at); cam.lookAt(at);
    const x = (i % cols) * cell, y = H - cell * (1 + Math.floor(i / cols)); r.setViewport(x, y, cell, cell); r.setScissor(x, y, cell, cell); r.render(stage.scene, cam);
  });
  const names = document.querySelector("#names"); names.style.cssText = `position:absolute;inset:0;width:${W}px;display:grid;grid-template-columns:repeat(${cols},${cell}px);grid-auto-rows:${cell}px;font:600 15px sans-serif;color:${look === "silhouette" ? "#333" : "#fff"}`;
  names.replaceChildren(...shots.map((s) => Object.assign(document.createElement("div"), { textContent: s.label, style: "padding:8px" })));
  stage.scene.remove(mech.object);
  return { W, H };
};
window.clips = Object.fromEntries(Object.entries(CLIPS).map(([k, c]) => [k, { time: c.time, hit: c.hit, loop: c.loop }]));
window.ready = true;
