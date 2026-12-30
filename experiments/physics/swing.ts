// What hangs on the body follows it with its own mass. The move, its poses and its time stay as they were drawn.
import RAPIER from "@dimforge/rapier3d-deterministic-compat";
import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import type { Assembly } from "../../src/build.ts";
import { bothOf, type Clip, clipsOf, worldMatrices } from "../../src/modes.ts";
import { type Lump, lumps } from "./body.ts";

await RAPIER.init();
export const FPS = 30;
/** Steps of the simulation in one frame. */
export const SUB = 16;
const GRAVITY = 490; // 50 u is a metre

interface Loose {
  /** How often in a second it swings by itself, and how soon it is still (1 = at once). */
  hz: number;
  damp: number;
  /** How far it may go, in degrees: away from the body, and towards it. */
  out: number;
  in: number;
  /** The way out, for the left side. */
  away: [number, number, number];
  /** A plate on a hinge turns about this one axis. Others turn every way. */
  hinge?: "x" | "z";
}
const LOOSE: Record<string, Loose> = {
  skirtF: { hz: 3.2, damp: 0.28, out: 28, in: 3, away: [0, 0, 1], hinge: "x" },
  skirtB: { hz: 3, damp: 0.28, out: 28, in: 3, away: [0, 0, -1], hinge: "x" },
  skirtS: { hz: 3.2, damp: 0.28, out: 24, in: 3, away: [1, 0, 0], hinge: "z" },
  shoulder: { hz: 4.5, damp: 0.3, out: 14, in: 4, away: [1, 0, 0] },
  wing: { hz: 2.6, damp: 0.25, out: 18, in: 6, away: [0, 0, -1] },
  back: { hz: 6, damp: 0.4, out: 4, in: 1, away: [0, 0, -1] },
  shield: { hz: 4, damp: 0.3, out: 12, in: 4, away: [1, 0, 0] },
  grip: { hz: 14, damp: 0.8, out: 14, in: 14, away: [0, 0, 1] },
};
const kind = (bone: string) => bone.replace(/\..*/, "");
type Sample = ReturnType<Clip["sample"]>;

const at = (m: Matrix4) => {
  const p = new Vector3(),
    q = new Quaternion();
  m.decompose(p, q, new Vector3());
  return { p, q };
};
/** A turn as one arrow: its axis, as long as its angle. */
function arrow(q: Quaternion): Vector3 {
  const s = q.w < 0 ? -1 : 1,
    v = new Vector3(q.x, q.y, q.z).multiplyScalar(s),
    sin = v.length();
  return sin < 1e-9 ? v.set(0, 0, 0) : v.multiplyScalar((2 * Math.atan2(sin, q.w * s)) / sin);
}
const turn = (v: Vector3) => new Quaternion().setFromAxisAngle(v.clone().normalize(), v.length());
/** How hard it is to turn a lump about its joint, on each axis. */
function aboutJoint({ m, c, I }: Lump): Matrix3 {
  const k = c.toArray(),
    r2 = c.lengthSq();
  return new Matrix3().fromArray(I.elements.map((x, n) => x + m * ((n % 4 === 0 ? r2 : 0) - k[Math.floor(n / 3)]! * k[n % 3]!)));
}

function looseLumps(a: Assembly, all: Lump[]) {
  const two = !!bothOf(a.holds);
  // Two hands hold a weapon firm, and a gun must point where he aims.
  return all.filter((l) => {
    if (!LOOSE[kind(l.bone)]) return false;
    if (kind(l.bone) !== "grip") return true;
    return l.held && !two && a.holds[l.bone.endsWith(".L") ? "hand.L" : "hand.R"]?.hold !== "gun";
  });
}

/** Changes the loose bones of `samples` (SUB for each frame). Returns how far a loop is from closing, in degrees. */
export function swing(a: Assembly, all: Lump[], samples: Sample[], loop = false): number {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = 1 / FPS / SUB;
  world.integrationParameters.numSolverIterations = 8;
  world.integrationParameters.lengthUnit = 50;
  const own = samples.map((s) => ({ ...s.q })), // as drawn, before anything here changes it
    drawn = samples.map((s) => worldMatrices(s)),
    list = looseLumps(a, all).map((l) => {
      const { p, q } = at(drawn[0]![l.bone as keyof (typeof drawn)[0]]),
        lead = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y, p.z).setRotation(q)),
        [x, , , , y, , , , z] = l.I.elements as [number, number, number, number, number, number, number, number, number],
        own = world.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(p.x, p.y, p.z)
            .setRotation(q)
            .setAdditionalMassProperties(l.m, l.c, { x, y, z }, { x: 0, y: 0, z: 0, w: 1 })
            .setCanSleep(false),
        );
      world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), lead, own, true);
      const how = LOOSE[kind(l.bone)]!,
        side = l.bone.endsWith(".R") ? -1 : 1;
      return { l, lead, own, how, about: aboutJoint(l), away: new Vector3(how.away[0] * side, how.away[1], how.away[2]), last: q };
    }),
    rounds = loop ? 4 : 1, // a loop runs until every round is the same as the one before
    n = loop ? samples.length - 1 : samples.length;
  let first: Quaternion[] = [],
    seam = 0;
  for (let step = 0; step < rounds * n + (loop ? 1 : 0); step++) {
    const i = step % n,
      m = drawn[i]!;
    for (const o of list) {
      const { p, q } = at(m[o.l.bone as keyof typeof m]),
        r = o.own.rotation(),
        v = o.own.angvel(),
        now = new Quaternion(r.x, r.y, r.z, r.w),
        w = 2 * Math.PI * o.how.hz,
        late = arrow(q.clone().multiply(now.clone().invert())),
        speed = arrow(q.clone().multiply(o.last.clone().invert())).multiplyScalar(FPS * SUB);
      o.lead.setNextKinematicTranslation(p);
      o.lead.setNextKinematicRotation(q);
      o.last = q;
      const push = late
        .multiplyScalar(w * w)
        .add(speed.sub(new Vector3(v.x, v.y, v.z)).multiplyScalar(2 * o.how.damp * w))
        .applyQuaternion(now.clone().invert())
        .applyMatrix3(o.about)
        .applyQuaternion(now)
        .add(
          o.l.c
            .clone()
            .applyQuaternion(now)
            .cross(new Vector3(0, o.l.m * GRAVITY, 0)),
        ); // the drawn pose already carries its weight
      o.own.resetTorques(true);
      o.own.addTorque(push, true);
    }
    world.step();
    if (loop && step < (rounds - 1) * n) continue;
    const back = loop && step === rounds * n;
    list.forEach((o, j) => {
      const r = o.own.rotation(),
        mine = own[i]![o.l.bone as keyof Sample["q"]],
        off = limited(
          arrow(
            o.last
              .clone()
              .invert()
              .multiply(new Quaternion(r.x, r.y, r.z, r.w)),
          ),
          o,
          mine,
        );
      if (!loop) off.multiplyScalar(Math.min(1, (n - 1 - i) / (SUB * 5))); // he ends in the pose where the next move starts
      if (back) seam = Math.max(seam, (first[j]!.angleTo(turn(off)) * 180) / Math.PI);
      else {
        if (loop && i === 0) first[j] = turn(off);
        samples[i]!.q[o.l.bone as keyof Sample["q"]] = mine.clone().multiply(turn(off));
      }
    });
  }
  if (loop) samples[n] = samples[0]!;
  world.free();
  return seam;
}
/** A hinge turns one way only, and armour stops at the body long before it stops on the way out. */
function limited(off: Vector3, { l, how, away }: { l: Lump; how: Loose; away: Vector3 }, drawn: Quaternion): Vector3 {
  if (how.hinge) off.set(how.hinge === "x" ? off.x : 0, 0, how.hinge === "z" ? off.z : 0);
  const size = off.length();
  if (size < 1e-6) return off;
  const moved = l.c.clone().applyQuaternion(turn(off)).sub(l.c).applyQuaternion(drawn),
    outward = moved.normalize().dot(away), // 1 is straight out, -1 is into the body, and there is no jump between them
    max = ((how.in + ((how.out - how.in) * (outward + 1)) / 2) * Math.PI) / 180;
  return off.multiplyScalar((max * Math.tanh(size / max)) / size);
}

/** Any move of the robot, with everything loose on it swinging. Same time, same hit, same poses. */
export function loosen(a: Assembly, name: string): Clip & { seam: number } {
  const clip = clipsOf(a)[name]!,
    n = Math.round(clip.time * FPS) * SUB,
    copy = (s: Sample): Sample => ({ ...s, q: { ...s.q } }),
    samples = Array.from({ length: n + 1 }, (_, i) => copy(clip.sample((clip.time * i) / n))),
    seam = swing(a, lumps(a), samples, clip.loop);
  return { ...clip, seam, sample: (t) => samples[Math.min(n, Math.max(0, Math.round((t / clip.time) * n)))]! };
}
