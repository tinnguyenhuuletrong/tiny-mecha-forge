// Transforming mechs. A mode is a second pose of the SAME bones: nothing appears, vanishes or changes size.
// In the blueprint:  "modes": { "ship": { "nose": "back", "bones": { "back": { "pos": [0, 9, 4], "rot": [0, 0, 0], "when": [0.5, 0.9] } } } }
//   pos   how far the joint slides from its rest place, along its parent's axes
//   rot   how the bone is turned from rest
//   when  [start, end] of its move, as shares of the whole change. Staggered moves look mechanical; all at once looks like melting.
// What the blueprint leaves out comes from the base form below.
import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack } from "three";
import { BONES, U, runtimeName } from "./skeleton.js";
import { CLIPS, READY, solve } from "./clips.js";

const DEG = Math.PI / 180, FPS = 30, TIME = 1.5;

/**
 * "ship" lies the mech face down: its back becomes the deck, the top of its head points forward, its soles are the engines.
 * So on every bone: bone +Y = ship forward, bone -Z = ship up, bone +X = ship left.
 */
export const FORMS = {
  ship: {
    hips: { pos: [0, 2, -4], rot: [90, 0, 0], when: [0.2, 0.75] },
    chest: { when: [0.2, 0.6] }, head: { rot: [-90, 0, 0], when: [0.1, 0.45] },
    "upperArm.L": { when: [0, 0.4] }, "foreArm.L": { when: [0.05, 0.4] }, "hand.L": { when: [0.1, 0.5] }, "shoulder.L": { when: [0, 0.4] }, "shield.L": { when: [0.1, 0.5] },
    "upperLeg.L": { when: [0.15, 0.6] }, "lowerLeg.L": { when: [0.15, 0.6] }, "foot.L": { rot: [62, 0, 0], when: [0.45, 0.8] },
    "skirtF.L": { when: [0.3, 0.6] }, "skirtS.L": { when: [0.3, 0.6] }, skirtB: { when: [0.3, 0.6] },
    "drone.L": { pos: [8, -46, 4], when: [0.3, 0.9] }, back: { when: [0.45, 0.85] }, "wing.L": { rot: [0, 0, 48], when: [0.6, 1] },
  },
  none: { hips: { when: [0.2, 0.75] } },
};

// The wrist turns a held weapon so it points forward in the ship, whatever the loadout puts there.
const GRIP = { gun: { pos: [0, 2, -6], rot: [180, 0, 0] }, blade: { pos: [0, 0, -6], rot: [-90, 0, 0] } };

/** bone -> {pos, rot, when} for both sides, base form and blueprint combined. */
export function modeBones(mode, holds = {}) {
  const out = {}; let base = FORMS[mode.base ?? "ship"];
  if ((mode.base ?? "ship") === "ship") { base = { ...base }; for (const [slot, hold] of Object.entries(holds)) base[slot] = { when: [0.1, 0.5], ...GRIP[hold] }; }
  for (const src of [base, mode.bones ?? {}]) for (const [name, d] of Object.entries(src)) {
    out[name] = { pos: [0, 0, 0], rot: [0, 0, 0], when: [0.1, 0.8], ...out[name], ...d };
    if (name.endsWith(".L")) { const [x, y, z] = out[name].pos, [a, b, c] = out[name].rot; const r = name.slice(0, -2) + ".R"; if (src === base ? !holds[r] : !mode.bones[r]) out[r] = { pos: [-x, y, z], rot: [a, -b, -c], when: out[name].when }; }
  }
  return out;
}
const ease = (t) => { t = Math.min(1, Math.max(0, t)); return t < 0.85 ? 1.045 * (1 - (1 - t / 0.85) ** 3) : 1.045 - 0.045 * ((t - 0.85) / 0.15); }; // fast, a touch too far, then it locks

/** Bone rotations and joint positions with the change done to share k (0 = robot, 1 = mode). */
export function modeAt(mode, k, { bank = 0, bob = 0, holds } = {}) {
  const from = solve(READY), to = modeBones(mode, holds), q = {}, at = {};
  for (const b of BONES) {
    const d = to[b.name] ?? { pos: [0, 0, 0], rot: [0, 0, 0], when: [0.1, 0.8] }, e = k >= 1 ? 1 : k <= 0 ? 0 : ease((k - d.when[0]) / (d.when[1] - d.when[0]));
    const goal = new Quaternion().setFromEuler(new Euler(...d.rot.map((v) => v * DEG)));
    q[b.name] = from.q[b.name].clone().slerp(goal, Math.min(1, e)); if (e > 1) q[b.name].slerp(goal.clone().multiply(from.q[b.name].clone().invert()).multiply(goal), e - 1);
    const rest = new Vector3(...b.local), start = b.name === "hips" ? from.hipsAt : from.drones[b.name] ?? rest;
    at[b.name] = start.clone().lerp(rest.clone().add(new Vector3(...d.pos)), e);
  }
  at.hips.y += 30 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))) + bob; // hop, so nothing scrapes while it folds
  q.hips = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), bank * DEG).multiply(q.hips);
  return { q, at };
}

/** The clips a transforming mech adds: to-<mode>, <mode> (loop), <mode>-roll, from-<mode>. */
export function modeClips(mech, holds) {
  const out = {};
  for (const [name, mode] of Object.entries(mech?.modes ?? {})) {
    const wave = (t) => Math.sin(t * Math.PI * 2);
    out["to-" + name] = { time: TIME, sample: (t) => modeAt(mode, t / TIME, { holds }) };
    out[name] = { time: 2.4, loop: true, sample: (t) => modeAt(mode, 1, { holds, bob: wave(t / 2.4) * 1.8, bank: wave(t / 2.4 - 0.2) * 5 }) };
    out[name + "-roll"] = { time: 0.8, sample: (t) => { const k = t / 0.8, s = k * k * (3 - 2 * k); return modeAt(mode, 1, { holds, bank: -360 * s, bob: Math.sin(Math.PI * k) * 14 }); } };
    out["from-" + name] = { time: TIME, sample: (t) => modeAt(mode, 1 - t / TIME, { holds }) };
  }
  return out;
}

/** Everything this mech can play: the shared set plus its own modes. */
export const clipsOf = (mech, holds) => ({ ...CLIPS, ...modeClips(mech, holds) });
/** Any clip at any time -> {q, at}. at holds joint positions in the parent's space, in u. */
export function sample(clip, t) { if (clip.sample) return clip.sample(t); const { q, hipsAt, drones } = solve(clip.pose(t)); return { q, at: { hips: hipsAt, ...drones } }; }

/** Clips as three.js AnimationClips. */
export function makeClips(mech, holds) {
  return Object.entries(clipsOf(mech, holds)).map(([name, c]) => {
    const n = Math.round(c.time * FPS), times = [], rot = {}, pos = {};
    for (let i = 0; i <= n; i++) {
      const t = (c.time * i) / n, s = sample(c, c.loop && i === n ? 0 : t); times.push(t);
      for (const b of BONES) {
        const a = (rot[b.name] ??= []), v = s.q[b.name]; if (i && v.x * a.at(-4) + v.y * a.at(-3) + v.z * a.at(-2) + v.w * a.at(-1) < 0) v.set(-v.x, -v.y, -v.z, -v.w);
        a.push(v.x, v.y, v.z, v.w);
        // Shared clips slide only the hips, but still state every joint a mode may have moved, so blending back is clean.
        const at = s.at[b.name]; if (at) (pos[b.name] ??= []).push(...at.clone().multiplyScalar(U).toArray());
      }
    }
    const tracks = [...Object.entries(pos).map(([b, v]) => new VectorKeyframeTrack(runtimeName(b) + ".position", times, v)), ...Object.entries(rot).map(([b, v]) => new QuaternionKeyframeTrack(runtimeName(b) + ".quaternion", times, v))];
    const clip = new AnimationClip(name, c.time, tracks).optimize();
    clip.userData = { loop: !!c.loop, ...(c.speed && { speed: +(c.speed * U).toFixed(3) }), ...(c.hit && { hit: c.hit }), ...(c.use && { use: c.use }) };
    return clip;
  });
}
