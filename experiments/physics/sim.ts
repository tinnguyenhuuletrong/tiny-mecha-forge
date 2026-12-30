// key poses -> clock (mass and strength) -> balance -> Rapier (what swings and what hits the floor) -> frames
import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import { FPS, SUB, swing } from "./swing.ts";
import { type Lump, lumps } from "./body.ts";
import { TUNE, clock } from "./clock.ts";
const T = "../../";
export const { assemble, expand, solidGeometry } = await import(T + "src/build.ts"),
  { floats } = await import(T + "src/shapes.ts"),
  { library } = await import(T + "tools/lib.ts"),
  { CLIPS, UNDER } = await import(T + "src/clips.ts"),
  { READY, change, blend } = await import(T + "src/pose.ts"),
  { bothOf, posed, worldMatrices } = await import(T + "src/modes.ts"),
  { kindOf } = await import(T + "src/both.ts"),
  { BONES, BONE } = await import(T + "src/skeleton.ts");
export const KNOB = { snap: 1, hold: 0.12, loose: true, balance: true };
export function blowOf(a: any, move: string, weigh = 1) {
  const L = lumps(a, weigh),
    both = bothOf(a.holds),
    kind = both && kindOf(both),
    src = kind ? CLIPS[move].both[kind] : CLIPS[move],
    k = src.keys,
    P = (x: any) => change(READY, x),
    h = a.holds;
  const wm = L.filter((l) => l.held).reduce((x, l) => x + l.m, 0),
    body = L.reduce((x, l) => x + l.m, 0) - wm,
    lifter = k.via ? P(k.via[1]) : null;
  const load = clock(L, h, READY, P(k.up), { effort: TUNE.lift, brake: TUNE.brake }).load,
    low = blend(READY, P(UNDER), Math.min(1, load * 2.2)),
    slow = { effort: TUNE.lift, brake: TUNE.brake };
  // [from, to, clock]
  const parts: any[] = [];
  const add = (from: any, to: any, o: any, speed = 1) => {
    const c = clock(L, h, from, to, o);
    parts.push({ from, to, at: (t: number) => c.at(t * speed), time: c.time / speed, c });
    return c;
  };
  const wait = (at: any, time: number) => parts.push({ from: at, to: at, at: () => 0, time });
  if (load > 0.08) add(READY, low, slow);
  const s0 = load > 0.08 ? low : READY;
  if (lifter) {
    const a1 = add(s0, lifter, { effort: TUNE.lift, brake: null });
    add(lifter, P(k.up), { ...slow, start: a1.energy });
  } else add(s0, P(k.up), slow);
  wait(P(k.up), KNOB.hold + load * 0.25);
  const fall = add(P(k.up), P(k.hit), { effort: TUNE.strike, brake: null }, KNOB.snap);
  const sum = () => parts.reduce((n, p) => n + p.time, 0);
  // everything up to the hit sits on whole frames
  const hit = Math.round(sum() * FPS) / FPS;
  parts[load > 0.08 || lifter ? parts.length - 2 : 1].time += hit - sum();
  // The weight goes on: a damped spring takes it, and the deeper the harder it came.
  const punch = Math.min(2.2, (fall.speed * KNOB.snap) / 9),
    w = 11 / Math.sqrt(1 + (wm / body) * 3),
    z = 0.55,
    wd = w * Math.sqrt(1 - z * z);
  parts.push({
    from: P(k.hit),
    to: P(k.sunk),
    at: (t: number) => 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) - ((punch * 3 - z * w) / wd) * Math.sin(wd * t)),
    time: 0.35 + load * 0.5,
  });
  const rest = sum();
  add(P(k.sunk), READY, slow);
  const time = Math.ceil(sum() * FPS) / FPS;
  const poseAt = (t: number) => {
    let i = 0;
    while (i < parts.length - 1 && t >= parts[i].time - 1e-9) {
      t -= parts[i].time;
      i++;
    }
    return blend(parts[i].from, parts[i].to, parts[i].at(t));
  };
  const n = Math.round(time * FPS) * SUB;
  let poses = Array.from({ length: n + 1 }, (_, i) => poseAt(i / FPS / SUB));
  poses[n] = READY;
  if (KNOB.balance) poses = balance(L, h, poses);
  const samples = poses.map((p: any) => posed(p, h));
  if (KNOB.loose) swing(a, L, samples);
  return {
    time,
    hit,
    danger: [hit - 1 / FPS, hit + 2 / FPS],
    free: (rest + time) / 2,
    load,
    weapon: wm / body,
    lift: hit - fall.time / KNOB.snap,
    fall: fall.time / KNOB.snap,
    frames: samples.filter((_: any, i: number) => i % SUB === 0),
  };
}
/** Moves the hips so that the ground can hold him: the point where the push of the ground must be stays between the feet. */
function balance(L: Lump[], h: any, poses: any[]) {
  const M = L.reduce((n, l) => n + l.m, 0),
    dt = 1 / FPS / SUB,
    every = 8; // looks 60 times a second
  const idx = poses.map((_, i) => i).filter((i) => i % every === 0);
  const ks: { x: number; z: number }[] = idx.map(() => ({ x: 0, z: 0 }));
  for (let round = 0; round < 5; round++) {
    const com = idx.map((i, j) => {
      const p = poses[i];
      const s = posed({ ...p, hips: { ...p.hips, x: p.hips.x + ks[j]!.x, z: p.hips.z + ks[j]!.z } }, h),
        W = worldMatrices(s);
      return L.reduce((v, l) => v.addScaledVector(l.c.clone().applyMatrix4(W[l.bone]), l.m / M), new Vector3());
    });
    const err = idx.map((i, j) => {
      const c = com[j]!,
        a = com[Math.max(0, j - 3)]!,
        b = com[Math.min(com.length - 1, j + 3)]!,
        H = dt * every * 3;
      const ax = (a.x + b.x - 2 * c.x) / H ** 2,
        az = (a.z + b.z - 2 * c.z) / H ** 2,
        p = poses[i],
        zx = c.x - (c.y / TUNE.g) * ax * 0.25,
        zz = c.z - (c.y / TUNE.g) * az * 0.25;
      const lo = Math.min(p.footL.z, p.footR.z) - 6,
        hi = Math.max(p.footL.z, p.footR.z) + 12;
      const out = (v: number, a: number, b: number) => (v < a ? a - v : v > b ? b - v : 0);
      return { x: out(zx, -p.footR.x, p.footL.x), z: out(zz, lo, hi) };
    });
    const G = 8,
      soft = (f: (e: { x: number; z: number }) => number, j: number) => {
        let s = 0,
          w = 0;
        for (let k = -G; k <= G; k++) {
          const e = err[j + k];
          const q = Math.exp(-((k / 4) ** 2));
          w += q;
          if (e) s += q * f(e);
        }
        return s / w;
      };
    ks.forEach((k, j) => {
      const edge = Math.min(1, j / 10, (ks.length - 1 - j) / 10);
      k.x = Math.max(-6, Math.min(6, k.x + 0.6 * soft((e) => e.x, j))) * edge;
      k.z = Math.max(-8, Math.min(8, k.z + 0.6 * soft((e) => e.z, j))) * edge;
    });
  }
  return poses.map((p, i) => {
    const j = i / every,
      a = ks[Math.floor(j)]!,
      b = ks[Math.min(ks.length - 1, Math.ceil(j))]!,
      f = j % 1;
    return { ...p, hips: { ...p.hips, x: p.hips.x + a.x + (b.x - a.x) * f, z: p.hips.z + a.z + (b.z - a.z) * f } };
  });
}
