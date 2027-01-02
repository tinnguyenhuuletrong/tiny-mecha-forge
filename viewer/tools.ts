// What the yard lends to everybody: a laser, a blast and a hole. They belong to no robot, so no file of one says what they do.
import * as THREE from "three";
import { aimed } from "../fx/core.ts";
import { burst, crash, reached } from "./harm.ts";
import { type Robot, along, face, pose } from "./robot.ts";
import { UP, type World, act, barrel } from "./world.ts";

type Use = (w: World, r: Robot, to: THREE.Vector3) => void;
/** A new one is one function here, and a button in arena.html. */
const USES = {
  laser(w, r, to) {
    const mouth = barrel(r, to),
      first = w.hits(r, mouth.pos, along(mouth));
    w.play("laser", { ...mouth, skin: r.skin, reach: first.reach });
    w.after(0.6, () => {
      const hit = w.hits(r, mouth.pos, along(mouth)); // who drove away in time is not hit
      w.play("laser-hit", aimed(hit.pos, hit.out));
      reached(w, hit, 1);
    });
  },
  blast(w, r, to) {
    const p = to.clone().setY(0.3),
      gun = `${r.form}-fire`;
    if (r.f.clips[gun]) act(w, r, gun);
    w.after(0.22, () => {
      w.play("blast", aimed(p.toArray(), UP));
      burst(w, p, 1.15, 2, r);
    });
  },
  hole(w, _, to) {
    w.play("singularity", aimed([to.x, 0.75, to.z], [-0.14, 1, 0.22]));
    w.holes.push({ left: 2.4, pos: to.clone().setY(0) });
    for (const t of [0.5, 1, 1.5]) w.after(t, () => crash(w, to, 0.6 + t * 0.6, 1, 1)); // it tears the yard apart
  },
} satisfies Record<string, Use>;
export type Tool = keyof typeof USES;

/** Uses a tool, or one of his own moves. `to`: with a height, it is somebody. Without one it is a place on the floor. */
export function shoot(w: World, r: Robot, what: { tool: Tool } | { move: string }, to: THREE.Vector3) {
  if (r.end || r.act?.done || (r.act && r !== w.robots[0])) return; // who changes his form cannot shoot
  if ("move" in what) return act(w, r, what.move, to);
  r.act = undefined;
  face(r, to);
  pose(r, 0);
  USES[what.tool](w, r, to);
}
