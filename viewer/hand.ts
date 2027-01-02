// The hand on the first robot: mouse, keys and fingers become a way to go, a place to aim at, and a move.
import * as THREE from "three";
import { aimed } from "../fx/core.ts";
import { ray } from "../fx/extra/solids.ts";
import type { Vec3 } from "../fx/format.ts";
import type { Hand } from "./battle.ts";
import { split, wreck } from "./harm.ts";
import { type Robot, from, isTank, mid, pieces, round, way } from "./robot.ts";
import { type Tool, shoot } from "./tools.ts";
import { UP, type World, act, become } from "./world.ts";

/** What a click does, until you choose something else. "": his quick shot or blow. "break" takes a piece off. */
export type Click = "" | Tool | "break";
/** What the hand needs from the page. */
export interface Desk {
  canvas: HTMLCanvasElement;
  cam: THREE.PerspectiveCamera;
  /** Somebody plays. */
  touched(): void;
  /** Time goes on, if it stood still. Did it? */
  wake(): boolean;
  /** A sign on the floor where he will go. */
  ping(at: THREE.Vector3, angry: boolean): void;
  /** Another tool is in the hand. */
  armed(tool: Click): void;
}
const KEYS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] },
  TOOLS: Record<string, Click> = { Digit1: "laser", Digit2: "blast", Digit3: "hole", Digit4: "break" };

/** His great move. From any form: he stands up first. */
function stands(w: World, r: Robot, to: THREE.Vector3) {
  if (r.end || r.act?.done) return;
  const go = () => shoot(w, r, { move: r.f.skill!.move }, to);
  if (!r.form) return go();
  become(w, r, "");
  const done = r.act!.done!;
  r.act!.done = () => (done(), go());
}
export function makeHand(w: World, { canvas, cam, touched, wake, ping, armed }: Desk) {
  const keys = new Set<string>(),
    taps = new Set<number>();
  let stick: { id: number; x: number; y: number; dx: number; dy: number; moved: boolean } | undefined,
    /** Where the mouse is, if there is one. */
    mouse: { clientX: number; clientY: number } | undefined,
    /** The right button is down: he goes where it goes. */
    leads = false,
    /** What the hand told him: a way to go, and whom to hit. */
    order: { way: THREE.Vector3[]; foe?: Robot; fresh: number } | undefined,
    /** A move that waits for its place: its shape lies on the floor. With `key` it goes when the key goes up. */
    ready: { clip: string; key?: string } | undefined,
    tool: Click = "",
    /** Which key does which move. */
    slots: ReadonlyMap<string, string> = new Map(),
    clock = 0,
    /** From then on he can use the laser of the yard again. */
    cool = 0;

  // ---- what lies under a finger
  function under(e: { clientX: number; clientY: number }): THREE.Ray {
    const box = canvas.getBoundingClientRect(),
      cast = new THREE.Raycaster();
    cast.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), cam);
    return cast.ray;
  }
  const floor = (r: THREE.Ray, y = 0.3) => r.intersectPlane(new THREE.Plane(new THREE.Vector3(...UP), -y), new THREE.Vector3())?.setY(0);
  /** Everybody who is under the finger, the nearest first. */
  const tapped = (r: THREE.Ray, more = 1) =>
    w.robots
      .flatMap((who) => {
        const half = who.boxes[who.form]!.half.map((v) => v * more) as unknown as Vec3,
          hit = !who.end && ray([{ pos: mid(who), half, turn: who.yaw }], r.origin.toArray(), r.direction.toArray(), 40);
        return hit ? [{ who, reach: hit.reach }] : [];
      })
      .sort((x, y) => x.reach - y.reach)
      .map((h) => h.who);
  /** The piece under the finger breaks off, from anybody. The last one is his end. */
  function pick(r: THREE.Ray) {
    const cast = new THREE.Raycaster(r.origin, r.direction);
    for (const who of tapped(r, 1.5)) {
      const hit = pieces(who)
        .flatMap((slot) => {
          const mesh = who.mech.pieces[slot as keyof typeof who.mech.pieces]!.mesh as THREE.SkinnedMesh;
          mesh.computeBoundingSphere(); // he moved since the last time
          const first = cast.intersectObject(mesh, false)[0];
          return first ? [{ slot, far: first.distance }] : [];
        })
        .sort((x, y) => x.far - y.far)[0];
      if (!hit) continue;
      split(w, who, hit.slot);
      if (!pieces(who).length) wreck(w, who);
      return;
    }
  }
  /** Where he aims: who is under the mouse, else the floor there. Without a mouse: the nearest one. */
  function there(me: Robot, at = mouse): THREE.Vector3 {
    const cast = at && under(at),
      foe = cast ? tapped(cast, 1.15).find((who) => who !== me) : w.nearest(me);
    if (foe) return from(foe);
    return ((cast && floor(cast)) || me.pos.clone().add(new THREE.Vector3(...way(me.yaw)).multiplyScalar(2)))
      .setY(0)
      .clamp(new THREE.Vector3(-5.4, 0, -3.5), new THREE.Vector3(5.4, 0, 3.5));
  }

  // ---- what he is told
  /** One of his moves at a place. He stops where he is for it. */
  function cast(me: Robot, clip: string, to = there(me)) {
    if (!me.f.clips[clip]) return;
    order = undefined;
    if (clip === me.f.skill?.move) stands(w, me, to);
    else shoot(w, me, { move: clip }, to);
  }
  /** His quick shot or blow. It is not cut off by the next click. */
  function attack(me: Robot, to: THREE.Vector3) {
    const move = me.f.basic(me.form);
    // Without a shot or a blow of his own he has the laser of the yard. It is no move, so `act` does not hold him back.
    if (!move) {
      if (clock < cool) return;
      cool = clock + 0.8;
    }
    if (me.act && me.act.time < (me.f.free(me.act.clip) ?? 0.5)) return;
    shoot(w, me, move ? { move } : { tool: "laser" }, to);
  }
  /** A short slide to where the hand points. */
  function dodge(me: Robot, to: THREE.Vector3) {
    const v = to.clone().sub(me.pos).setY(0);
    if (me.end || me.act?.done || v.length() < 0.05) return;
    const clip = round(me.yaw, Math.atan2(v.x, v.z)) > 0 ? "dodge-left" : "dodge-right";
    order = undefined;
    if (!me.form && me.f.clips[clip]) act(w, me, clip);
    else me.act = undefined;
    me.push = { v: v.normalize().multiplyScalar(5), left: 0.34 };
    w.play("dust", { ...aimed([me.pos.x, 0.05, me.pos.z], UP), scale: 0.7 });
  }
  /** His next form. */
  function next(r: Robot) {
    const { forms } = r.f;
    order = undefined;
    become(w, r, forms[(forms.indexOf(r.form) + 1) % forms.length]!);
  }
  const route = (r: Robot, to: THREE.Vector3) => (r.form === "ship" ? [w.yard.within(to)] : w.yard.path(r.pos, to));
  /** Go there, or hit him until he falls. */
  function command(e: PointerEvent, first: boolean) {
    const me = w.robots[0]!,
      cast = under(e),
      foe = tapped(cast, 1.15).find((who) => who !== me),
      to = floor(cast);
    if (foe) order = { way: [], foe, fresh: 0 };
    else if (to) order = { way: route(me, to), fresh: 0.4 };
    if (first && (foe || to)) ping((foe?.pos ?? to!).clone().setY(0.02), !!foe);
  }
  /** The way that was told him. */
  function follow(r: Robot, dt: number): THREE.Vector3 | undefined {
    if (!order || r.end) return void (order = undefined);
    const { foe } = order;
    if (foe) {
      if (foe.end) return void (order = undefined);
      const clip = r.f.basic(r.form),
        reach = clip && r.f.way(clip) === "blow" ? r.f.strike(clip)!.reach * 0.8 + 1 : 5;
      if (foe.pos.distanceTo(r.pos) < reach && w.yard.free(r.pos, foe.pos, 0.02)) {
        attack(r, from(foe));
        return undefined;
      }
    }
    // The yard changes while he walks.
    if ((order.fresh -= dt) < 0) Object.assign(order, { way: route(r, foe?.pos ?? order.way.at(-1)!), fresh: 0.4 });
    while (order.way[0] && order.way[0].distanceTo(r.pos) < 0.12) order.way.shift();
    const next = order.way[0];
    if (!next) {
      if (!foe) order = undefined;
      return undefined;
    }
    const to = next.clone().sub(r.pos);
    return order.way.length > 1 && to.length() < 1 ? to.setLength(1) : to;
  }
  /** Where the keys or the finger push him. */
  function pushes(): THREE.Vector3 | undefined {
    const v = new THREE.Vector3();
    for (const k of keys) v.add(new THREE.Vector3(KEYS[k]![0], 0, KEYS[k]![1]));
    if (stick?.moved) v.set(stick.dx, 0, stick.dy).multiplyScalar(1 / 60);
    return v.lengthSq() ? v.clampLength(0, 1) : undefined;
  }
  function arm(what: Click) {
    tool = what === tool ? "" : what;
    armed(tool);
  }

  // ---- mouse, fingers, keys
  /** A click, or a tap. */
  function click(e: PointerEvent) {
    const me = w.robots[0]!;
    touched();
    if (ready) {
      cast(me, ready.clip, there(me, e));
      ready = undefined;
    } else if (tool === "break") pick(under(e));
    else if (tool) shoot(w, me, { tool }, there(me, e));
    else if (e.pointerType === "mouse") attack(me, there(me, e));
    else command(e, true);
  }
  /** A button of the mouse goes down. While another one is down already, the browser says so with a `pointermove`. */
  function pushed(e: PointerEvent) {
    if (wake()) return;
    if (e.button === 0) click(e);
    else if (e.button === 2) {
      touched();
      if (ready) return void (ready = undefined);
      leads = true;
      canvas.setPointerCapture(e.pointerId);
      command(e, true);
    }
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") {
      mouse = e;
      return pushed(e);
    }
    if (wake()) return;
    mouse = undefined;
    if (stick) return void taps.add(e.pointerId); // one finger drives, another one shoots
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      mouse = e;
      leads &&= !!(e.buttons & 2);
      if (e.button >= 0 && e.buttons & (e.button === 2 ? 2 : e.button ? 0 : 1)) pushed(e);
      else if (leads && !order?.foe) command(e, false);
    } else if (stick?.id === e.pointerId) {
      [stick.dx, stick.dy] = [e.clientX - stick.x, e.clientY - stick.y];
      if (Math.hypot(stick.dx, stick.dy) > 14) {
        stick.moved = true;
        touched();
      }
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (e.pointerType === "mouse") return void (leads = false); // the last button is up
    const drives = stick?.id === e.pointerId;
    if (taps.delete(e.pointerId) || (drives && !stick!.moved)) click(e);
    if (drives) stick = undefined;
  });
  canvas.addEventListener("pointercancel", (e) => {
    leads = false;
    taps.delete(e.pointerId);
    if (stick?.id === e.pointerId) stick = undefined;
  });
  canvas.addEventListener("pointerleave", () => (mouse = undefined));
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const on = (e.target as HTMLElement).tagName,
      me = w.robots[0];
    if (!me || on === "SELECT" || (on === "BUTTON" && ["Space", "Enter"].includes(e.code))) return;
    const clip = slots.get(e.code);
    if (TOOLS[e.code]) return arm(TOOLS[e.code]!);
    if (e.code === "Escape") {
      ready = undefined;
      return arm("");
    }
    if (clip) ready = { clip, key: e.code };
    else if (e.code === "KeyF") next(me);
    else if (e.code === "Space") dodge(me, pushes()?.add(me.pos) ?? there(me));
    else if (KEYS[e.code]) keys.add(e.code);
    else return;
    touched();
    wake();
    e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (ready?.key !== e.code) return;
    const { clip } = ready;
    ready = undefined;
    if (w.robots[0]) cast(w.robots[0], clip);
  });
  window.addEventListener("blur", () => {
    keys.clear();
    [ready, leads] = [undefined, false];
  });
  const drives: Hand = {
    goes: (r, dt) => pushes() ?? follow(r, dt),
    looks: (r) => (mouse && isTank(r) ? there(r) : undefined),
  };
  return {
    ...drives,
    there,
    cast,
    dodge,
    next,
    arm,
    /** In each step, before he goes. */
    tick(dt: number) {
      clock += dt;
      if (!pushes()) return;
      order = undefined;
      touched();
    },
    /** The move whose shape lies on the floor now. */
    ready: () => ready?.clip,
    /** The next click says where this move goes. The same again: it does not. */
    wait: (clip: string) => void (ready = ready?.clip === clip ? undefined : { clip }),
    /** He has other moves now. */
    learns(now: ReadonlyMap<string, string>) {
      slots = now;
      ready = undefined;
    },
    /** A new round: what was told him is over. */
    forget: () => void (order = undefined),
  };
}
