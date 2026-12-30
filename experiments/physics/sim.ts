// key poses -> clock (mass and strength) -> balance -> Rapier (what swings and what hits the floor) -> frames
import RAPIER from "@dimforge/rapier3d-deterministic-compat";
import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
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
await RAPIER.init();
export const FPS = 30,
  SUB = 16;
export const KNOB = { snap: 1, hold: 0.12, loose: true, balance: true };
/** How often in a second a loose part swings by itself, and how soon it is still (1 = at once). */
const LOOSE: Record<string, [hz: number, damp: number]> = {
  skirtF: [3.2, 0.28],
  skirtS: [3.2, 0.28],
  skirtB: [3, 0.28],
  wing: [2.6, 0.25],
  shoulder: [6, 0.4],
  head: [5, 0.45],
  grip: [14, 0.8],
};
const kin = (b: string) => b.replace(/\..*/, "");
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
/** Rapier: the drawn bones lead, and what hangs on them follows with its own mass. The weapon meets the floor. */
function swing(a: any, L: Lump[], S: any[]) {
  const w = new RAPIER.World({ x: 0, y: -TUNE.g, z: 0 });
  w.timestep = 1 / FPS / SUB;
  w.integrationParameters.numSolverIterations = 8;
  w.integrationParameters.lengthUnit = 50; // 50 u is a metre
  const two = !!bothOf(a.holds),
    W0 = worldMatrices(S[0]),
    parts = L.filter((l) => !(l.held && two) && LOOSE[l.held ? "grip" : kin(l.bone)] && (l.held || !/grip|hand/.test(l.bone))),
    at = (m: any) => {
      const p = new Vector3(),
        q = new Quaternion();
      m.decompose(p, q, new Vector3());
      return { p, q };
    };
  w.createCollider(RAPIER.ColliderDesc.cuboid(400, 10, 400).setTranslation(0, -10, 0).setFriction(0.8).setRestitution(0.25));
  const list = parts.map((l) => {
    const { p, q } = at(W0[l.bone]);
    const parent = BONE[l.bone].parent;
    const lead = w.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z).setRotation(q));
    const own = w.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z)
        .setRotation(q)
        .setAdditionalMassProperties(l.m, l.c, { x: l.I.elements[0]!, y: l.I.elements[4]!, z: l.I.elements[8]! }, { x: 0, y: 0, z: 0, w: 1 })
        .setCanSleep(false),
    );
    if (l.held) {
      const pts: number[] = [];
      for (const s of expand(a))
        if (s.slot?.startsWith("hand") && s.bone === l.bone) for (const { geometry } of solidGeometry(s)) pts.push(...floats(geometry));
      const c = RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
      if (c) w.createCollider(c.setDensity(0).setFriction(0.6).setRestitution(0.2), own);
    }
    w.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), lead, own, true);
    const c = l.c,
      r2 = c.lengthSq(),
      k = [c.x, c.y, c.z],
      about = new Matrix3().set(
        ...([0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => (i === j ? l.I.elements[i * 4]! + l.m * r2 : 0) - l.m * k[i]! * k[j]!)) as any),
      ); // to turn it about its joint, on each axis
    return { l, lead, own, about, parent, hz: LOOSE[l.held ? "grip" : kin(l.bone)]! };
  });
  const from = S.map((s) => worldMatrices(s));
  let last = list.map((o) => at(W0[o.l.bone]).q);
  S.forEach((s, i) => {
    const m = from[i]!;
    list.forEach((o, j) => {
      const { p, q } = at(m[o.l.bone]);
      o.lead.setNextKinematicTranslation(p);
      o.lead.setNextKinematicRotation(q);
      const r = o.own.rotation(),
        cur = new Quaternion(r.x, r.y, r.z, r.w),
        d = q.clone().multiply(cur.clone().invert());
      if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
      const ang = 2 * Math.atan2(Math.hypot(d.x, d.y, d.z), d.w),
        ax = new Vector3(d.x, d.y, d.z);
      if (ax.lengthSq() > 1e-12) ax.normalize();
      const dq = q.clone().multiply(last[j]!.clone().invert());
      if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w);
      const lw = new Vector3(dq.x, dq.y, dq.z).multiplyScalar(2 * FPS * SUB);
      last[j] = q.clone();
      const v = o.own.angvel(),
        wn = 2 * Math.PI * o.hz[0];
      const hang = new Vector3().crossVectors(o.l.c.clone().applyQuaternion(cur), new Vector3(0, o.l.m * TUNE.g, 0)); // the muscles already carry it: only the swing is left
      const tq = ax
        .multiplyScalar(ang * wn * wn)
        .add(lw.sub(new Vector3(v.x, v.y, v.z)).multiplyScalar(2 * o.hz[1] * wn))
        .applyQuaternion(cur.clone().invert())
        .applyMatrix3(o.about)
        .applyQuaternion(cur)
        .add(hang);
      o.own.resetTorques(true);
      o.own.addTorque(tq, true);
    });
    w.step();
    list.forEach((o, j) => {
      const r = o.own.rotation(),
        cur = new Quaternion(r.x, r.y, r.z, r.w),
        par = at(m[o.parent!]).q,
        max = ((o.l.held ? 14 : kin(o.l.bone) === "head" ? 12 : 26) * Math.PI) / 180,
        q = last[j]!,
        off = cur.angleTo(q),
        edge = Math.min(1, (S.length - 1 - i) / (SUB * 6)),
        t = (off < 1e-6 ? 0 : (max * Math.tanh(off / max)) / off) * edge;
      s.q[o.l.bone] = par.clone().invert().multiply(q.clone().slerp(cur, t));
    });
  });
  w.free();
}
