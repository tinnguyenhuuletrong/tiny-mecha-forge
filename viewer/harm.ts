// What breaks in the arena: the walls, and the pieces of a robot. His end, and how he comes back.
import * as THREE from "three";
import { aimed } from "../fx/core.ts";
import { fall, knock } from "./bits.ts";
import { type Hit, type Robot, from, isTank, mid, near, pieces, pose } from "./robot.ts";
import { UP, type World, act, any, one } from "./world.ts";
import { SPOTS } from "./yard.ts";

/** So long he is gone. */
const GONE = 3;
/** What a hit does to who or what stands there. */
export function reached(w: World, { who, pos }: Hit, much: number) {
  const at = new THREE.Vector3(...pos);
  if (who) hurt(w, who, much, at);
  else crash(w, at, 0.35, 1);
}
/** Something big goes off here: it hurts all who are near, but for him who did it. */
export function burst(w: World, at: THREE.Vector3, far: number, much: number, by?: Robot) {
  for (const who of w.robots) if (who !== by && Math.hypot(who.pos.x - at.x, who.pos.z - at.z) < far) hurt(w, who, much, at);
  crash(w, at, far, 2, 5);
}
/** Breaks what stands near. A drum of fuel goes off, and lights the next one. */
export function crash(w: World, at: THREE.Vector3, far: number, much: number, push = 3) {
  const broken = w.yard.smash(at, far, much, push);
  for (const { stuff, solid } of broken.filter((b, i) => b.stuff === "fuel" || i < 2)) {
    const pos = new THREE.Vector3(...solid.pos);
    if (stuff !== "fuel") w.play("dust", { ...aimed([pos.x, 0.05, pos.z], UP), scale: 0.8 });
    else
      w.after(any(0.06, 0.16), () => {
        w.play("blast", aimed(pos.toArray(), UP));
        burst(w, pos, 1.5, 2);
      });
  }
}
/** `where` it hit him: the piece that is nearest to it breaks. */
export function hurt(w: World, r: Robot, much: number, where: THREE.Vector3) {
  if (r.end || !much) return;
  const mine = r === w.robots[0];
  if (mine && w.rules.shield) {
    const box = r.boxes[r.form]!;
    w.play("barrier", { ...aimed(mid(r), [where.x - r.pos.x, 0.25, where.z - r.pos.z]), scale: Math.max(0.72, Math.hypot(...box.half)) });
    return;
  }
  w.page.number(from(r).setY(r.boxes[r.form]!.half[1] * 2), String(Math.round(much * 100)), mine);
  const was = r.hp;
  r.hp -= much;
  // Each whole blow is one piece.
  for (let n = Math.ceil(was) - Math.ceil(r.hp); n > 0; n--) split(w, r, near(r, where));
  if (r.hp <= 0) wreck(w, r);
  else if (isTank(r) && !r.act && r.f.clips["tank-hit"]) act(w, r, "tank-hit");
}
/** His end. If his author made one, it plays. Else he flies into pieces. */
export function wreck(w: World, r: Robot) {
  if (r.end) return;
  r.act = undefined;
  r.hp = 0;
  const last = r.f.bundle.cues.filter((c) => c.clip === "shutdown");
  if (last.length && !r.form) {
    act(w, r, "shutdown");
    r.end = { left: 2.6, step: "falls" };
  } else if (last.length) {
    // A tank does not go down on his knee, but his end is the same.
    for (const c of last) {
      const at = r.node(c.from!);
      if (at) w.player.play(r.f.effects.get(c.play)!, at);
    }
    w.after(0.55, () => pieces(r).forEach((slot) => split(w, r, slot)));
    r.end = { left: 1.5, step: "falls" };
  } else {
    if (!r.form && r.f.clips.shutdown) act(w, r, "shutdown");
    w.play("blast", aimed(mid(r), UP));
    crash(w, r.pos, 1, 2, 4);
    const all = pieces(r);
    all.forEach((slot, i) => w.after((i / all.length) * 0.5, () => split(w, r, slot)));
    r.end = { left: 0.55, step: "bursts" };
  }
  w.page.wrecked(r);
}
/** A piece of his armour breaks off, with all that it carries. */
export function split(w: World, r: Robot, slot: string | undefined) {
  if (!slot || r.end?.step === "gone") return;
  const were = pieces(r);
  if (!were.includes(slot)) return;
  const bones = r.mech.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, r.mech.skeleton.boneInverses[i]!)),
    bits = knock(r.mech, slot, r.moves);
  for (const b of bits) {
    b.mesh.updateMatrixWorld(true);
    w.page.loose(b.mesh, true);
  }
  r.bits.push(...bits);
  const left = new Set(pieces(r));
  for (const s of were) if (bits[0] && !left.has(s)) r.off.set(s, { mesh: bits[0].mesh, back: bits[0].mesh.matrixWorld.clone().invert(), bones });
}
/** What broke off falls, and bounces off the walls as the sparks do. */
export function fly(w: World, r: Robot, dt: number) {
  for (const b of r.bits) {
    const from = b.mesh.position.toArray(),
      hit = w.yard.hit(from, b.mesh.position.clone().addScaledVector(b.v, dt).toArray(), b.half);
    if (!hit) continue;
    const out = new THREE.Vector3(...hit.out);
    b.v.addScaledVector(out, -1.5 * Math.min(0, b.v.dot(out)));
    b.mesh.position.set(...hit.pos).addScaledVector(out, 1e-3);
  }
  fall(r.bits, dt);
  for (const b of r.bits) b.mesh.updateMatrixWorld(true);
}
/** After his end: he burns away, he is gone, he comes back. */
export function ends(w: World, r: Robot, dt: number) {
  if (!r.end || (r.end.left -= dt) >= 0) return;
  if (r.end.step === "gone") {
    if (!w.lined) come(w, r);
  } else if (r.end.step !== "falls" || !w.rules.extras) leave(w, r);
  else if (!w.lined) {
    w.lined = r;
    w.play("ash", { ...aimed([r.pos.x, 0.01, r.pos.z], UP), skin: r.skin });
    r.end = { left: 1.75, step: "burns" };
  }
}
function leave(w: World, r: Robot) {
  r.end = { left: GONE, step: "gone" };
  r.act = undefined;
  r.mech.object.visible = false;
  if (w.lined === r) w.lined = undefined;
}
/** All that broke off is on him again. */
export function mend(w: World, r: Robot) {
  for (const b of r.bits) w.page.loose(b.mesh, false);
  r.bits = [];
  r.off.clear();
  for (const [slot, p] of Object.entries(r.mech.pieces)) if (!p.mesh.visible) r.mech.attach(slot as Parameters<typeof r.mech.attach>[0]);
  r.hp = w.rules.tough;
}
/** A puppet that stands still is back where it was. */
function where(w: World, r: Robot) {
  const empty = (s: THREE.Vector3) => w.foes(r).every((o) => o.pos.distanceTo(s) > 1.4);
  return w.rules.still && empty(r.home) ? r.home : one(SPOTS.filter(empty));
}
/** He is there, whole. `quiet`: without the line that draws him. */
export function come(w: World, r: Robot, to = where(w, r), quiet = !w.rules.extras) {
  mend(w, r);
  Object.assign(r, { end: undefined, act: undefined, push: undefined, goal: undefined, speed: 0, wait: any(2.5, 5) });
  r.pos.copy(to);
  r.mech.object.visible = true;
  pose(r, 0);
  if (quiet) return;
  w.lined = r;
  w.play("warp-in", { ...aimed([r.pos.x, 0.01, r.pos.z], UP), skin: r.skin });
  w.after(1.7, () => {
    if (w.lined === r) w.lined = undefined;
  });
}
