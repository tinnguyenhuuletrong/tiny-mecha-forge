// How they walk, and what one does who has no hand on him: he goes from spot to spot, and shoots at whom he sees.
import * as THREE from "three";
import { ROUND } from "../src/facts.ts";
import type { Form } from "./fighter.ts";
import { type Robot, from, isTank, round } from "./robot.ts";
import { type Tool, shoot } from "./tools.ts";
import { type World, any, become, one } from "./world.ts";
import { SPOTS } from "./yard.ts";

const SPEED: Record<Form, number> = { "": 2.4, tank: 2.1, ship: 3 };
/** He turns to where he wants to go, drives, and slides along what stands there. */
export function drive(w: World, r: Robot, want: THREE.Vector3 | undefined, dt: number) {
  const top = r.name in w.lib.creatures ? 1.6 : (SPEED[r.form] ?? 1.6),
    legs = r.form !== "tank" && r.form !== "ship",
    busy = r.act && (legs || r.act.done),
    d = want && !busy && !r.end ? want.length() : 0;
  if (d > 0.05) {
    const to = round(r.yaw, Math.atan2(want!.x, want!.z));
    r.yaw += Math.sign(to) * Math.min(Math.abs(to), dt * (legs ? 9 : 4.2));
    r.speed += (Math.min(1, d) * top * Math.max(0, Math.cos(to)) - r.speed) * Math.min(1, dt * 7);
  } else r.speed *= Math.max(0, 1 - dt * 8);
  if (!r.act) r.nose *= Math.max(0, 1 - dt * 5);
  const step = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw)).multiplyScalar(r.speed * dt);
  if (r.push && (r.push.left -= dt) > 0) step.addScaledVector(r.push.v, dt);
  for (const h of w.holes) if (h.pos.distanceTo(r.pos) < 1.9) step.addScaledVector(h.pos.clone().sub(r.pos).setY(0).normalize(), dt * 1.1);
  for (const o of w.foes(r)) {
    const gap = r.pos.clone().sub(o.pos).setY(0);
    if (gap.length() < 1.1) step.addScaledVector(gap.normalize(), dt * 1.5);
  }
  for (let k = 0; k < 2 && !r.end; k++) {
    const hit = w.yard.hit([r.pos.x, 0.3, r.pos.z], [r.pos.x + step.x, 0.3, r.pos.z + step.z], undefined, r.form === "ship");
    if (!hit) break;
    const out = new THREE.Vector3(hit.out[0], 0, hit.out[2]);
    if (!hit.t) r.pos.set(hit.pos[0], 0, hit.pos[2]).addScaledVector(out, 1e-3);
    step.addScaledVector(out, -Math.min(0, step.dot(out)));
  }
  if (!r.end) r.pos.add(step);
}
/** What he does to somebody so far away, when nobody tells him: a blow if he is near, else what shoots. */
function choose(r: Robot, far: number): string | undefined {
  const can = r.f.moves(r.form).filter((n) => {
    const how = r.f.way(n);
    if (how === "skill" && r.f.hurts(n).every((b) => b.how === "round")) return far < ROUND;
    return how === "blow" ? far < r.f.strike(n)!.reach + 1.5 : how;
  });
  return can.length ? one(can) : undefined;
}
/** Where he wants to go now. On the way he shoots. */
export function think(w: World, r: Robot, foes: readonly Robot[], dt: number, tool?: Tool): THREE.Vector3 {
  const { yard, robots } = w;
  r.wait -= dt;
  r.stuck = r.speed < 0.3 && !r.act ? r.stuck + dt : 0;
  if (!r.goal || r.goal.distanceTo(r.pos) < 0.3 || r.stuck > 1.5) {
    const open = SPOTS.filter((s) => s.distanceTo(r.pos) > 0.8 && (r.form === "ship" || yard.free(r.pos, s))),
      // not where another one is or goes, or they stand in a heap
      alone = open.filter((s) => robots.every((o) => o === r || (o.pos.distanceTo(s) > 1.8 && (o.goal?.distanceTo(s) ?? 9) > 1.8)));
    r.goal = one(alone.length ? alone : open.length ? open : SPOTS);
    r.stuck = 0;
    if (!r.act && r.f.forms.length > 1 && Math.random() < (r.f.best(r.form) ? 0.15 : 0.6)) become(w, r, one(r.f.forms.filter((f) => f !== r.form)));
  }
  const seen = foes.filter((f) => !f.end && yard.free(r.pos, f.pos, 0.02)).sort((x, y) => x.pos.distanceTo(r.pos) - y.pos.distanceTo(r.pos))[0];
  if (isTank(r) && !r.act) {
    const to = seen ? Math.atan2(seen.pos.x - r.pos.x, seen.pos.z - r.pos.z) : r.yaw;
    r.aim += round(r.aim, to) * Math.min(1, dt * (seen ? 5 : 2));
  }
  if (seen && r.wait < 0 && !r.act) {
    const move = choose(r, seen.pos.distanceTo(r.pos));
    if (tool) shoot(w, r, { tool }, from(seen));
    else if (move) shoot(w, r, { move }, from(seen));
    else if (r.f.best(r.form)) shoot(w, r, { tool: "laser" }, from(seen));
    r.wait = (r === robots[0] ? 1.9 : any(4, 7)) * (w.rules.film ? 0.6 : 1);
  }
  return r.goal.clone().sub(r.pos);
}
