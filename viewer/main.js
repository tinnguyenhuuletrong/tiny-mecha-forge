import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildMech } from "../src/build.js";
import { CLIPS, makeAllClips } from "../src/clips.js";
import { inkLines, makeStage } from "../src/stage.js";
import { validate } from "../src/validate.js";
import MECHS from "virtual:mechs"; // {name: {bp, text}}

const $ = (id) => document.getElementById(id), names = Object.keys(MECHS);
const GROUND = { all: "#f3c64e", kestrel: "#ef8f62", rampart: "#4f9c94", fathom: "#f3c64e" };
const state = { mech: "all", clip: "idle", ink: true, clay: false, bare: false, play: !matchMedia("(prefers-reduced-motion: reduce)").matches, text: {} };
const clips = Object.fromEntries(makeAllClips().map((c) => [c.name, c]));
const stage = makeStage($("view")), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100), orbit = new OrbitControls(cam, $("view"));
Object.assign(orbit, { enableDamping: true, enablePan: false, maxPolarAngle: 1.62, minDistance: 3 });
let shown = [], restAt = 0;

const textOf = (n) => state.text[n] ?? MECHS[n].text;
const blueprint = (n) => { try { const bp = JSON.parse(textOf(n)); return validate(bp, { motion: false }).errors.length ? MECHS[n].bp : bp; } catch { return MECHS[n].bp; } };

function show(aim = true) {
  for (const s of shown) { stage.scene.remove(s.mech.object); s.mixer.stopAllAction(); s.mech.mesh.geometry.dispose(); }
  const list = state.mech === "all" ? names : [state.mech];
  shown = list.map((n, i) => {
    const mech = buildMech(blueprint(n), { onlyFrame: state.bare }), lines = inkLines(mech); lines.forEach((l) => { l.visible = state.ink; });
    if (state.clay) mech.mesh.material = mech.mesh.material.map((m) => new THREE.MeshStandardMaterial({ color: "#d6d2c9", roughness: 0.8, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    mech.object.position.x = (i - (list.length - 1) / 2) * 1.95; mech.object.rotation.y = 0.12 - (i - (list.length - 1) / 2) * 0.16; stage.scene.add(mech.object);
    return { mech, mixer: new THREE.AnimationMixer(mech.object), n };
  });
  stage.setGround(GROUND[state.mech] ?? "#9db7c9"); $("stage").style.background = GROUND[state.mech] ?? "#9db7c9";
  if (aim) frame();
  act(state.clip, 0); words();
}
function frame() {
  const w = state.mech === "all" ? names.length * 2.05 : 2.5, h = 3.2, t = Math.tan((cam.fov * Math.PI) / 360), d = Math.max(h / 2 / t, w / 2 / t / cam.aspect);
  orbit.target.set(0, 1.22, 0); cam.position.set(-d * 0.3, 1.22 + d * 0.16, d * 0.94); orbit.maxDistance = d * 2.2; orbit.update();
}
function act(name, fade = 0.18) {
  state.clip = name; restAt = 0;
  for (const s of shown) {
    const a = s.mixer.clipAction(clips[name]); a.reset(); a.setLoop(CLIPS[name].loop ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = true;
    if (s.action && s.action !== a) { a.play(); s.action.crossFadeTo(a, fade || 0.001); } else a.play();
    s.action = a; s.mixer.update(0);
  }
  press();
}
function words() {
  const one = state.mech !== "all", bp = one && blueprint(state.mech);
  $("name").textContent = one ? bp.title ?? bp.name : "One skeleton, three mechs"; $("concept").textContent = one ? bp.concept ?? "" : "Each is one JSON blueprint of armour plates. The moves were written once.";
  $("edit").hidden = !one; if (one && document.activeElement !== $("json")) $("json").value = textOf(state.mech);
  const tri = shown.reduce((a, s) => a + s.mech.stats.triangles, 0); $("facts").textContent = `${tri.toLocaleString("en")} triangles on screen, ${shown[0].mech.skeleton.bones.length} bones each.`;
  if (one) check();
}
function check() {
  const say = (items) => $("say").replaceChildren(...items.map(([c, t]) => Object.assign(document.createElement("li"), { className: c, textContent: t })));
  let bp; try { bp = JSON.parse($("json").value); } catch (e) { say([["bad", "Not valid JSON: " + e.message]]); return false; }
  const { errors, warnings } = validate(bp, { motion: false });
  say(errors.length ? errors.slice(0, 5).map((e) => ["bad", e]) : warnings.length ? warnings.slice(0, 5).map((w) => ["", w]) : [["ok", "Builds clean."]]);
  return !errors.length;
}
const press = () => {
  for (const b of document.querySelectorAll("[data-m]")) b.setAttribute("aria-pressed", b.dataset.m === state.mech); for (const b of document.querySelectorAll("[data-c]")) b.setAttribute("aria-pressed", b.dataset.c === state.clip);
  for (const k of ["ink", "clay", "bare", "play"]) $(k).setAttribute("aria-pressed", state[k]);
};
const button = (key, id, label, on) => { const b = document.createElement("button"); b.dataset[key] = id; b.textContent = label; b.onclick = on; return b; };
$("mechs").append(...["all", ...names].map((n) => button("m", n, n === "all" ? "All" : MECHS[n].bp.title, () => { document.activeElement.blur(); state.mech = n; show(); })));
$("clips").append(...Object.keys(CLIPS).map((c) => button("c", c, c[0].toUpperCase() + c.slice(1), () => { state.play = true; act(c); })));
for (const k of ["ink", "clay", "bare"]) $(k).onclick = () => { state[k] = !state[k]; show(false); };
$("play").onclick = () => { state.play = !state.play; press(); };
let wait; $("json").oninput = () => { clearTimeout(wait); wait = setTimeout(() => { state.text[state.mech] = $("json").value; if (check()) show(false); }, 350); };
$("reset").onclick = () => { delete state.text[state.mech]; $("json").value = MECHS[state.mech].text; show(false); };
$("copy").onclick = async () => { try { await navigator.clipboard.writeText($("json").value); $("copy").textContent = "Copied"; } catch { $("json").select(); $("copy").textContent = "Press Ctrl+C"; } setTimeout(() => { $("copy").textContent = "Copy"; }, 1500); };

const fit = () => { const { clientWidth: w, clientHeight: h } = $("stage"); stage.renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); stage.renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); frame(); };
const watcher = new ResizeObserver(fit);
const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  if (state.play) for (const s of shown) s.mixer.update(dt);
  // One-shot moves rest a moment, then play again so they can be studied.
  if (state.play && !CLIPS[state.clip].loop && shown[0]?.action.paused) { restAt += dt; if (restAt > 0.7) act(state.clip); }
  orbit.update(); stage.renderer.render(stage.scene, cam);
}
const start = (old = {}) => { Object.assign(state, old); show(); watcher.observe($("stage")); fit(); stage.renderer.setAnimationLoop(tick); };
const hot = window.claude?.hot; hot?.snapshot?.(() => state); hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
