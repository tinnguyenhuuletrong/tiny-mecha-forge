// The drawn poses are the PATH. Mass, strength and gravity give the CLOCK (time-optimal path parameterisation, Bobrow 1985).
import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import type { Lump } from "./body.ts";
const T = "../../";
const { posed, worldMatrices } = await import(T + "src/modes.ts");
const { READY, blend, change } = await import(T + "src/pose.ts");
const { BONES } = await import(T + "src/skeleton.ts");
/** The share of his own weight, at the length of his arm, that a joint can hold. */
const STRENGTH: Record<string, number> = { chest: 0.6, head: 0.15, upperArm: 0.28, foreArm: 0.18, hand: 0.12 };
const ARM = 27,
  LEGS = 1.6;
export const TUNE = { g: 490, lift: 0.5, brake: 0.35, strike: 1.3, fast: 30, power: 2.1 };
export interface Leg {
  t: number[];
  speed: number;
  load: number;
  stuck: boolean;
  energy: number;
}
/** One stretch of the path. `from` and `to` are whole poses. */
export function clock(
  a: Lump[],
  holds: any,
  from: any,
  to: any,
  o: { effort: number; brake: number | null; start?: number },
  N = 32,
): Leg & { at: (t: number) => number; time: number } {
  const M = a.reduce((n, l) => n + l.m, 0) - a.filter((l) => l.held).reduce((n, l) => n + l.m, 0),
    unit = M * TUNE.g * ARM * TUNE.power;
  const S = Array.from({ length: N + 1 }, (_, i) => posed(blend(from, to, i / N), holds)),
    W = S.map((s: any) => worldMatrices(s));
  const C = W.map((w: any) => a.map((l) => l.c.clone().applyMatrix4(w[l.bone]))),
    R = W.map((w: any) => a.map((l) => new Quaternion().setFromRotationMatrix(w[l.bone])));
  const V = C.map((c: Vector3[]) => c.reduce((n, p, k) => n + a[k]!.m * TUNE.g * p.y, 0));
  const m: number[] = [],
    F: number[] = [],
    turn: number[] = [];
  const ds = 1 / N;
  for (let i = 0; i < N; i++) {
    let k = 0;
    a.forEach((l, j) => {
      k += (l.m * C[i]![j]!.distanceToSquared(C[i + 1]![j]!)) / ds ** 2;
      const d = R[i + 1]![j]!.clone().multiply(R[i]![j]!.clone().invert()),
        an = 2 * Math.atan2(Math.hypot(d.x, d.y, d.z), Math.abs(d.w));
      if (an > 1e-5) {
        const ax = new Vector3(d.x, d.y, d.z).normalize().applyQuaternion(R[i]![j]!.clone().invert());
        k += ax.dot(ax.clone().applyMatrix3(l.I)) * (an / ds) ** 2;
      }
    });
    let f = 0,
      w = 0;
    for (const b of BONES) {
      const s = STRENGTH[b.name.replace(/\..*/, "")];
      if (!s) continue;
      const an = S[i].q[b.name].angleTo(S[i + 1].q[b.name]) / ds;
      f += s * unit * an;
      w = Math.max(w, an);
    }
    f += (LEGS * TUNE.power * M * TUNE.g * S[i].at.hips.distanceTo(S[i + 1].at.hips)) / ds;
    m.push(Math.max(k, 1e-6));
    F.push(f);
    turn.push(w);
  }
  const E = new Array(N + 1).fill(0);
  E[0] = o.start ?? 0;
  let load = 0,
    stuck = false;
  for (let i = 0; i < N; i++) {
    const v = Math.sqrt((2 * E[i]) / m[i]!),
      f = o.effort * F[i]! * Math.max(0, 1 - (v * turn[i]!) / TUNE.fast),
      up = (V[i + 1]! - V[i]!) / ds;
    if (up > 0) load = Math.max(load, up / F[i]!);
    E[i + 1] = E[i] + (f - up) * ds;
    const least = m[i]! * 0.02;
    if (E[i + 1] < least) {
      if (up > F[i]!) stuck = true;
      E[i + 1] = least;
    }
  }
  if (o.brake !== null) {
    E[N] = 0;
    for (let i = N - 1; i >= 0; i--) E[i] = Math.min(E[i], E[i + 1] + Math.max(o.brake * F[i]! + (V[i + 1]! - V[i]!) / ds, 0.05 * F[i]!) * ds);
  }
  const t = [0];
  for (let i = 0; i < N; i++) t.push(t[i]! + (2 * ds) / (Math.sqrt((2 * E[i]) / m[i]!) + Math.sqrt((2 * E[i + 1]) / m[i]!)));
  const time = t[N]!;
  const at = (x: number) => {
    if (x <= 0) return 0;
    if (x >= time) return 1;
    let i = 0;
    while (t[i + 1]! < x) i++;
    return (i + (x - t[i]!) / (t[i + 1]! - t[i]!)) * ds;
  };
  return { t, time, at, speed: Math.sqrt((2 * E[N]) / m[N - 1]!), load, stuck, energy: E[N] };
}
