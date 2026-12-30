// The kick of a gun. Nobody writes how the hull moves: the shot throws the barrel back, the barrel's spring pushes the hull,
// and the hull pushes its springs (a tank) or its engines (a ship). So the hull is late by itself, and shots add up.
import { Vector3 } from "three";
import type { Assembly } from "../../src/build.ts";
import { type Clip, type Doing, type Sample, clipsOf, modeAt, worldMatrices } from "../../src/modes.ts";
import type { Bone, FormName, SlotName } from "../../src/types.ts";
import { lumps } from "./body.ts";
import { FPS, SUB, swing } from "./swing.ts";

export const KICK = {
  /** How fast a shot throws its own barrel back, in u a second. A bigger gun has a bigger shell, so this is the same for all. */
  barrel: 430,
  /** How much of it the hull feels. This is the dial for taste. */
  punch: 3,
};
const GRAVITY = 490,
  /** What holds a hull: how often in a second it swings, and how soon it is still (1 = at once). */
  HOLD = { tank: { rock: [1.9, 0.24], slide: [1.5, 0.9], grip: 0.7 }, ship: { rock: [1.15, 0.42], slide: [0.7, 0.75], grip: 0 } } as const,
  /** The hull stops here, in degrees and u: its springs are at their end. */
  MOST = { tank: { turn: 8, slide: 12 }, ship: { turn: 14, slide: 26 } };
const clamp = (t: number) => Math.min(1, Math.max(0, t)),
  soft = (x: number, most: number) => most * Math.tanh(x / most);

/** The move `name` of a form (its shots come from there), with a kick from mass. `aim` turns the turret, in degrees. */
export function kicked(a: Assembly, form: FormName, name: string, aim = 0): Clip & { peak: Record<string, number> } {
  const drawnClip = clipsOf(a)[name]!,
    clip = { ...drawnClip, time: drawnClip.time + (form === "ship" ? 0.6 : 0.2) }, // time to come home slowly
    mode = a.modes![form]!,
    { holds = {} } = a,
    L = lumps(a, 1, form).filter((l) => !l.held),
    M = L.reduce((n, l) => n + l.m, 0),
    W = worldMatrices(modeAt(form, mode, 1, { holds, aim })),
    where = (l: (typeof L)[number]) => l.c.clone().applyMatrix4(W[l.bone as Bone]),
    middle = L.reduce((v, l) => v.addScaledVector(where(l), l.m / M), new Vector3()),
    // A tank rocks about the ground under it, a ship about its own middle.
    pivot = form === "tank" ? new Vector3(middle.x, 0, middle.z) : middle,
    about = (axis: "x" | "y" | "z") =>
      L.reduce((n, l) => {
        const r = where(l).sub(pivot);
        return n + l.m * (r.lengthSq() - r[axis] ** 2) + (l.I.elements[0]! + l.I.elements[4]! + l.I.elements[8]!) / 3;
      }, 0),
    inertia = { x: about("x"), y: about("y"), z: about("z") },
    hold = HOLD[form],
    most = MOST[form],
    ahead = new Vector3(Math.sin((aim * Math.PI) / 180), 0, Math.cos((aim * Math.PI) / 180)),
    // "muzzle_ship-side-gun_L_0" -> the slot whose barrel it is
    slotOf = (from: string) => (Object.keys(a.guns) as SlotName[]).find((s) => from.startsWith(`muzzle_${s.replace(".", "_")}_`))!,
    times = [...new Set((clip.shots ?? []).map((s) => `${slotOf(s.from)}|${s.at}`))].map((k) => ({
      slot: k.split("|")[0] as SlotName,
      at: +k.split("|")[1]!,
    })),
    guns = [...new Set(times.map((t) => t.slot))].map((slot) => {
      const own = L.filter((l) => l.bone === slot),
        m = own.reduce((n, l) => n + l.m, 0);
      return { slot, m, at: own.reduce((v, l) => v.addScaledVector(where(l), l.m / m), new Vector3()).sub(pivot), x: 0, v: 0 };
    }),
    dt = 1 / FPS / SUB,
    steps = Math.round(clip.time * FPS) * SUB,
    turn = new Vector3(),
    turning = new Vector3(),
    move = new Vector3(),
    moving = new Vector3(),
    peak = { barrel: 0, pitch: 0, bank: 0, yaw: 0, slide: 0 },
    drawn: Sample[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i * dt,
      push = new Vector3(),
      twist = new Vector3();
    for (const g of guns) {
      for (const s of times) if (s.slot === g.slot && Math.round(s.at / dt) === i) g.v += KICK.barrel / times.filter((o) => o.slot === g.slot).length; // a gun that fires fast has small shells
      // Stiff on the way back, then a brake lets it home slowly.
      const w = 2 * Math.PI * 5,
        brake = g.v > 0 ? 0.4 : 3.4,
        f = w * w * g.x + 2 * brake * w * g.v;
      g.v -= f * dt;
      g.x = Math.max(0, g.x + g.v * dt);
      const F = ahead.clone().multiplyScalar(-f * g.m * KICK.punch);
      push.add(F);
      twist.add(g.at.clone().cross(F));
    }
    const [hz, damp] = hold.rock,
      w = 2 * Math.PI * hz,
      [shz, sdamp] = hold.slide,
      sw = 2 * Math.PI * shz;
    for (const axis of ["x", "y", "z"] as const) {
      turning[axis] += (twist[axis] / inertia[axis] - w * w * turn[axis] - 2 * damp * w * turning[axis]) * dt;
      turn[axis] += turning[axis] * dt;
    }
    if (form === "tank") turn.y = turning.y = 0; // the tracks hold it
    // Tracks grip until the push is too strong; nothing grips a ship but its engines.
    const free = Math.max(0, push.length() / M - hold.grip * GRAVITY);
    moving.addScaledVector(push.length() ? push.clone().normalize() : push, free * dt);
    moving.addScaledVector(move, -sw * sw * dt).addScaledVector(moving, -2 * sdamp * sw * dt);
    move.addScaledVector(moving, dt);
    const rest = 1 - clamp((t - clip.time + 0.2) / 0.2) ** 2 * (3 - 2 * clamp((t - clip.time + 0.2) / 0.2)),
      deg = (x: number) => soft((x * 180) / Math.PI, most.turn) * rest,
      doing: Doing = {
        holds,
        aim,
        kick: Object.fromEntries(guns.map((g) => [g.slot, g.x * rest])),
        pitch: -deg(turn.x),
        // Air under a wing: a ship that turns also leans.
        bank: deg(turn.z - (form === "ship" ? turn.y * 1.3 : 0)),
        yaw: deg(turn.y),
        push: soft(move.z, most.slide) * rest,
      },
      s = modeAt(form, mode, 1, doing);
    if (form === "tank") s.at.hips!.x += soft(move.x, most.slide) * rest;
    drawn.push(s);
    peak.barrel = Math.max(peak.barrel, ...guns.map((g) => g.x));
    for (const k of ["pitch", "bank", "yaw"] as const) if (Math.abs(doing[k]!) > Math.abs(peak[k])) peak[k] = doing[k]!;
    peak.slide = Math.max(peak.slide, Math.hypot(move.x, move.z));
  }
  // Folded plates are locked, but they rattle.
  const samples = drawn.map((s) => ({ ...s, q: { ...s.q } }));
  swing(a, lumps(a), samples);
  samples.forEach((s, i) => {
    for (const b of Object.keys(s.q) as Bone[]) if (s.q[b] !== drawn[i]!.q[b]) s.q[b] = drawn[i]!.q[b].clone().slerp(s.q[b], 0.35);
  });
  return { ...clip, peak, sample: (t) => samples[Math.min(steps, Math.max(0, Math.round(t / dt)))]! };
}
