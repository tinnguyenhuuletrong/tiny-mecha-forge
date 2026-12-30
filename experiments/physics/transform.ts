// A transformation with a clock from physics. The fold itself (what goes where, and in which order) is the one the robot has.
//   GATHER  he sinks      PUSH  the legs throw him up      AIR  the centre of mass flies a true curve, and he turns as he folds
//   then a tank LANDS on its springs, and a ship is CAUGHT by its engines
import { Euler, Quaternion, Vector3 } from "three";
import type { Assembly } from "../../src/build.ts";
import { type Clip, type Clock, type Sample, modeAt, modeBones, posed, worldMatrices } from "../../src/modes.ts";
import { type Pose, type PoseChange, READY, blend, change } from "../../src/pose.ts";
import { BONE, BONES } from "../../src/skeleton.ts";
import type { Bone, FormName } from "../../src/types.ts";
import { lumps } from "./body.ts";
import { FPS, SUB, swing } from "./swing.ts";

const GRAVITY = 490,
  DEG = Math.PI / 180;
/** The only times somebody chooses, in seconds. `air` also gives the height: gravity decides how far up he must go to stay that long. */
export const PLAN: Record<FormName, { gather: number; air: number; settle: number }> = {
  tank: { gather: 0.42, air: 0.82, settle: 0.7 },
  ship: { gather: 0.42, air: 0.88, settle: 0.75 },
};
const LOW: PoseChange = {
    hips: { y: -14, z: -3, lean: 20 },
    chest: { lean: 12 },
    head: { lean: -20 },
    wings: 0.7,
    footL: { z: 6 },
    footR: { z: -6 },
    armL: { fwd: -40, out: 34, bend: 40 },
    armR: { fwd: -40, out: 34, bend: 40 },
  },
  TALL: PoseChange = {
    hips: { y: 4, z: 0, lean: 2 },
    chest: { lean: -4 },
    head: { lean: -6 },
    wings: 0.2,
    footL: { z: 5 },
    footR: { z: -5 },
    armL: { fwd: 30, out: 40, bend: 50 },
    armR: { fwd: 30, out: 40, bend: 50 },
  };
/** The share of the flight in which the body turns. He comes down with the turn done. */
const TURN = 0.7;
const clamp = (t: number) => Math.min(1, Math.max(0, t)),
  smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t));

/** A motor drives a part to its stop: it speeds up, brakes late, still has some speed when it arrives, and bounces off the stop. */
function toTheStop(t: number, long: number): number {
  const GAS = 0.62, // the share of the way in time with the motor on
    LEFT = 0.4; // the share of its top speed that it still has at the stop
  if (t <= 0) return 0;
  const x = t / long,
    top = 2 / (GAS + (1 - GAS) * (1 + LEFT));
  if (x < GAS) return (top * x * x) / GAS / 2;
  if (x < 1) {
    const y = x - GAS;
    return (top * GAS) / 2 + top * y - (top * (1 - LEFT) * y * y) / (1 - GAS) / 2;
  }
  const after = t - long,
    w = 2 * Math.PI * 5;
  return 1 - ((0.45 * LEFT * top) / long / w) * Math.exp(-0.28 * w * after) * Math.abs(Math.sin(w * after));
}

export function transform(a: Assembly, form: FormName): Clip {
  const mode = a.modes![form]!,
    { holds = {} } = a,
    { gather, air, settle } = PLAN[form],
    L = lumps(a).filter((l) => !l.held),
    M = L.reduce((n, l) => n + l.m, 0),
    push = 0.13,
    launch = gather + push,
    land = launch + air,
    time = +(land + settle).toFixed(2),
    low = change(READY, LOW),
    tall = change(READY, TALL),
    route = modeBones(form, mode),
    com = (s: Sample) => {
      const W = worldMatrices(s);
      return L.reduce((v, l) => v.addScaledVector(l.c.clone().applyMatrix4(W[l.bone as Bone]), l.m / M), new Vector3());
    };

  // How long each part needs: a bigger turn and more inertia take longer. The motor grows with the part, but not as fast.
  const stretched = posed(tall, holds),
    rest = worldMatrices(stretched),
    needs = {} as Record<Bone, number>;
  for (const { name, local } of BONES) {
    const to = route[name];
    if (!to) continue;
    const mine = L.filter((l) => {
        for (let b: Bone | null = l.bone as Bone; b; b = BONE[b].parent) if (b === name) return true;
        return false;
      }),
      joint = new Vector3().setFromMatrixPosition(rest[name]),
      inertia = mine.reduce(
        (n, l) =>
          n +
          l.m *
            l.c
              .clone()
              .applyMatrix4(rest[l.bone as Bone])
              .distanceToSquared(joint) +
          (l.I.elements[0]! + l.I.elements[4]!) / 2,
        0,
      ),
      goal = new Quaternion().setFromEuler(new Euler(...(to.rot.map((d) => d * DEG) as [number, number, number]))),
      slid = (stretched.at[name] ?? new Vector3(...local)).distanceTo(new Vector3(...local).add(new Vector3(...to.pos)));
    needs[name] = Math.sqrt(stretched.q[name].angleTo(goal) + slid / 15 + 0.05) * Math.max(inertia, 1) ** 0.25;
  }
  const slowest = Math.max(...Object.entries(needs).map(([b, n]) => (b === "hips" ? 0 : n))),
    from = launch - 0.05, // the arms start as the legs throw
    room = land - 0.04 - from,
    hipTurn = route.hips!.rot[0],
    withBody = (b: Bone) =>
      b === "hips" || (Math.abs(route[b]?.rot[0] ?? 0) === Math.abs(hipTurn) && Math.sign(route[b]!.rot[0]) === -Math.sign(hipTurn)); // it stays level while the body turns
  const spin: number[] = [], // how far the body has turned, for each step in the air
    STEPS = 60,
    turnedBy = (t: number) => {
      const x = clamp((t - launch) / (air * TURN)) * STEPS,
        i = Math.min(STEPS - 1, Math.floor(x));
      return spin.length ? spin[i]! + (spin[i + 1]! - spin[i]!) * (x - i) : 0;
    };
  const part = (b: Bone, t: number) => {
    if (withBody(b)) {
      const end = launch + air * TURN;
      return t < end ? turnedBy(t) : 1;
    }
    const when = route[b]?.when ?? [0.1, 0.8],
      long = Math.max(0.1, (0.46 * room * (needs[b] ?? 0)) / slowest),
      begin = Math.min(from + when[0] * room * 0.75, from + room - long);
    return toTheStop(t - begin, long);
  };
  const startAt = (t: number): Pose =>
      t < gather ? blend(READY, low, smooth(t / (gather - 0.06))) : t < launch ? blend(low, tall, ((t - gather) / push) ** 2) : tall,
    clockAt = (t: number): Clock => ({
      start: startAt(t),
      hide: clamp(t / gather),
      part: (b) => (t >= land + settle * 0.9 ? 1 : part(b, t)),
      slot: (_, order) => {
        const x = t - (from + room * (0.55 + 0.07 * order));
        return x <= 0 ? 0 : 1 - Math.exp(-22 * x) * Math.cos(30 * x);
      },
    }),
    folded = (t: number, doing = {}) => modeAt(form, mode, 1, { holds, ...doing }, clockAt(t));

  // He turns like a skater: what is close to his middle makes him faster.
  const rate = Array.from({ length: STEPS }, (_, i) => {
    const s = folded(launch + ((i + 0.5) / STEPS) * air * TURN),
      W = worldMatrices(s),
      c = com(s);
    return (
      1 /
      L.reduce((n, l) => {
        const p = l.c
          .clone()
          .applyMatrix4(W[l.bone as Bone])
          .sub(c);
        return n + l.m * (p.y ** 2 + p.z ** 2) + l.I.elements[0]!;
      }, 0)
    );
  });
  const all = rate.reduce((n, x) => n + x, 0);
  let sum = 0;
  spin.push(0);
  for (const x of rate) spin.push((sum += x / all));

  const still = com(modeAt(form, mode, 1, { holds })),
    off = com(folded(launch)),
    // Straight up and down for the tank. A ship stops falling: its engines take over at the top.
    up = (still.y - off.y) / air + (GRAVITY * air) / 2,
    top = up / GRAVITY,
    high = off.y + (up * top) / 2;
  const weight = 130 / M, // against a middling robot: a heavy one sinks deeper and rocks slower
    w = 2 * Math.PI * (form === "tank" ? 4.6 : 1.15) * Math.sqrt(weight),
    fall = form === "tank" ? GRAVITY * air - up : 0,
    z = form === "tank" ? 0.3 : 0.62;
  const heightAt = (x: number) => {
    if (form === "tank" || x < top) return off.y + up * x - (GRAVITY * x * x) / 2;
    const y = x - top,
      wd = w * Math.sqrt(1 - z * z);
    return still.y + (high - still.y) * Math.exp(-z * w * y) * (Math.cos(wd * y) + ((z * w) / wd) * Math.sin(wd * y));
  };
  const at = (t: number): Sample => {
    const x = t - launch,
      y = t - land;
    if (x < 0) return folded(t);
    const calm = 1 - smooth((t - (time - 0.2)) / 0.2); // it ends where the resting form starts
    if (form === "tank" && y >= 0) {
      const ring = Math.exp(-z * w * y) * Math.sin(w * y) * calm,
        deep = 4.5 * Math.tanh((0.8 * fall) / w / 4.5);
      return folded(t, { bob: -deep * ring, pitch: 5.5 * Math.exp(-0.22 * w * y) * Math.sin(w * 0.8 * y) * calm });
    }
    const s = folded(t),
      now = com(s);
    s.at.hips!.y += still.y + (heightAt(x) - still.y) * (form === "ship" ? calm : 1) - now.y;
    s.at.hips!.z += off.z + (still.z - off.z) * smooth(x / air) - now.z;
    return s;
  };
  const n = Math.round(time * FPS) * SUB,
    copy = (s: Sample): Sample => ({ ...s, q: { ...s.q } }),
    drawn = Array.from({ length: n + 1 }, (_, i) => at((time * i) / n)),
    samples = drawn.map(copy);
  swing(a, lumps(a), samples);
  // Folded armour is locked: it only rattles.
  samples.forEach((s, i) => {
    const free = 1 - 0.8 * smooth(((time * i) / n - launch) / (air * 0.5));
    for (const b of Object.keys(s.q) as Bone[]) if (s.q[b] !== drawn[i]!.q[b]) s.q[b] = drawn[i]!.q[b].clone().slerp(s.q[b], free);
  });
  return {
    group: form,
    what: `The robot becomes a ${form}, with a clock from physics.`,
    time,
    hit: land,
    sample: (t) => samples[Math.min(n, Math.max(0, Math.round((t / time) * n)))]!,
  };
}
