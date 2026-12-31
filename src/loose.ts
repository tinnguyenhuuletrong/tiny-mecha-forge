// Armour that hangs on a hinge does not move with the body: it comes late, swings past, and comes to rest.
//
//   he turns  ->  the plate wants to stay where it was  ->  its spring pulls it home  ->  it swings, less each time
//
// A plate opens far and hardly closes: the body is in the way. Weapons are held firm, and a ship or a tank locks its plates.
import { Matrix4, Quaternion, Vector3 } from "three";
import { GRAVITY, type Lump } from "./mass.ts";
import { type Sample, clamp, smooth, worldMatrices } from "./modes.ts";
import type { Bone, LooseName, Vec3 } from "./types.ts";

/** How one kind of plate hangs. */
export interface Hinge {
  /** What hangs there, for a person. */
  what: string;
  /** How often a plate of the usual length swings in a second. A longer one is slower, as every pendulum is. */
  hz: number;
  /** The usual length, in u: from the joint to where all its mass would swing the same. */
  long: number;
  /** How soon it is still (1 = at once). */
  damp: number;
  /** How far it opens and closes, in degrees. */
  open: number;
  close: number;
  /** Which way is open, on the left side. */
  away: Vec3;
  /** A hinge turns about one axis only. The others are balls. */
  axis?: Vec3;
}
export const LOOSE: Readonly<Record<LooseName, Hinge>> = {
  skirtF: { what: "front skirt", hz: 3.2, long: 8, damp: 0.28, open: 28, close: 3, away: [0, 0, 1], axis: [1, 0, 0] },
  skirtS: { what: "side skirt", hz: 3.2, long: 10, damp: 0.28, open: 24, close: 3, away: [1, 0, 0], axis: [0, 0, 1] },
  skirtB: { what: "rear skirt", hz: 3, long: 11, damp: 0.28, open: 28, close: 3, away: [0, 0, -1], axis: [1, 0, 0] },
  shoulder: { what: "shoulder armour", hz: 4.5, long: 15, damp: 0.3, open: 14, close: 4, away: [0, 1, 0] },
  wing: { what: "wings, tanks, sails", hz: 2.6, long: 26, damp: 0.25, open: 18, close: 6, away: [0, 0, -1] },
  back: { what: "back pack", hz: 6, long: 15, damp: 0.4, open: 4, close: 1, away: [0, 0, -1] },
  shield: { what: "shield", hz: 4, long: 24, damp: 0.3, open: 12, close: 4, away: [1, 0, 0] },
};
/** How loose each plate hangs: 1 as in the table, 0 is bolted on. */
export type Looseness = Partial<Record<Bone, number>>;
export const plateOf = (bone: Bone) => bone.replace(/\..*/, "") as LooseName;

/** Looks at the move, and steps of the springs, in a second. A knock is cut off for each look, so more looks swing a little more. */
const LOOKS = 60,
  STEPS = 480,
  /** A move that repeats is played this often first, so that its end meets its start. */
  ROUNDS = 4;

/** The shortest turn, as an arrow: along the axis, as long as the angle. */
const arrowOf = ({ x, y, z, w }: Quaternion) => {
  const v = new Vector3(x, y, z).multiplyScalar(w < 0 ? -1 : 1),
    n = v.length();
  return n < 1e-9 ? v : v.multiplyScalar((2 * Math.atan2(n, Math.abs(w))) / n);
};
const turnOf = (arrow: Vector3) => {
  const angle = arrow.length();
  return angle < 1e-9 ? new Quaternion() : new Quaternion().setFromAxisAngle(arrow.clone().divideScalar(angle), angle);
};

interface Move {
  time: number;
  loop?: boolean;
  sample: (t: number) => Sample;
}
/** The same move, with the plates swinging. */
/** Another body says what hangs on it, and where its joints are. */
export interface Hung {
  hinges: Readonly<Record<string, Hinge>>;
  joints: Parameters<typeof worldMatrices>[1];
}
export function swinging<M extends Move>(move: M, body: () => readonly Lump[], how: Looseness = {}, hung?: Hung): M {
  const hinges: Readonly<Record<string, Hinge>> = hung?.hinges ?? LOOSE;
  let film: [Bone, Vector3[]][] | undefined;
  return {
    ...move,
    sample: (t) => {
      const pose = move.sample(t);
      film ??= filmOf(
        move,
        body().filter((l) => plateOf(l.bone) in hinges && how[l.bone] !== 0),
        how,
        hung,
      );
      for (const [bone, turns] of film) {
        const f = clamp(t / move.time) * (turns.length - 1),
          i = Math.min(Math.floor(f), turns.length - 2);
        pose.q[bone] = pose.q[bone].clone().multiply(turnOf(turns[i]!.clone().lerp(turns[i + 1]!, f - i)));
      }
      return pose;
    },
  };
}
/** How far each plate is turned out of its place, look by look. */
function filmOf(move: Move, plates: Lump[], how: Looseness, hung?: Hung): [Bone, Vector3[]][] {
  if (!plates.length) return [];
  const n = Math.max(2, Math.round(move.time * LOOKS)),
    look = move.time / n,
    poses = Array.from({ length: n + 1 }, (_, i) => worldMatrices(move.sample(move.loop && i === n ? 0 : i * look), hung?.joints));
  return plates.map((l) => {
    const hinge = (hung?.hinges ?? LOOSE)[plateOf(l.bone)]!,
      limits = hangs(l, hinge, how[l.bone] ?? 1),
      force = forcesOn(
        l,
        poses.map((m) => m[l.bone]),
        look,
        !!move.loop,
        !!hinge.axis,
      ),
      w = 2 * Math.PI * hinge.hz * Math.sqrt(hinge.long / Math.min(Math.max(lengthOf(l), hinge.long / 2), hinge.long * 2)),
      most = w * w * ((hinge.open * Math.PI) / 180), // a knock is no stronger than what holds the plate half open
      held = (f: Vector3) => {
        const v = limits.along(f);
        return v.multiplyScalar(Math.tanh(v.length() / most) / Math.max(v.length() / most, 1e-9));
      },
      push = force.map((f) => held(f.push)),
      /** Where its weight alone holds it. */
      still = (i: number) => held(force[i]!.weight).divideScalar(w * w),
      place = still(0),
      speed = new Vector3(),
      steps = Math.round(STEPS * look),
      film = [place.clone()];
    for (let k = 0; k < n * (move.loop ? ROUNDS : 1); k++) {
      const i = k % n;
      for (let s = 0; s < steps; s++) {
        const f = push[i]!.clone().lerp(push[i + 1]!, s / steps);
        speed.addScaledVector(f.addScaledVector(place, -w * w).addScaledVector(speed, -2 * hinge.damp * w), look / steps);
        place.addScaledVector(speed, look / steps);
      }
      film[i + 1] = place.clone();
    }
    if (move.loop) film[0] = film[n]!.clone();
    else {
      const rest = still(n);
      film.forEach((v, i) => v.lerp(rest, smooth((i - n) * look * 5 + 1))); // the next move finds it still
    }
    return [l.bone, film.map(limits.stop)];
  });
}
const lengthOf = ({ middle, spread }: Lump) => (middle.lengthSq() + spread.y + (spread.x + spread.z) / 2) / Math.max(middle.length(), 1e-6);
/** What turns the plate about its joint: it wants to stay where it was, and gravity pulls it. In the space of the bone. A skirt lies on the thigh, which holds its weight. */
function forcesOn({ middle: c, spread: s }: Lump, at: Matrix4[], look: number, loop: boolean, lies: boolean) {
  const n = at.length - 1,
    near = <T>(list: T[], i: number) => list[loop ? (i + n) % n : Math.min(n, Math.max(0, i))]!,
    joint = at.map((m) => new Vector3().setFromMatrixPosition(m)),
    turn = at.map((m) => new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m))),
    inertia = new Vector3(c.y ** 2 + c.z ** 2 + s.y + s.z, c.x ** 2 + c.z ** 2 + s.x + s.z, c.x ** 2 + c.y ** 2 + s.x + s.y).max(
      new Vector3(1e-6, 1e-6, 1e-6),
    ),
    // The plate was drawn as it hangs when he stands, so only a change of "down" turns it.
    down = new Vector3(0, -GRAVITY, 0);
  return at.map((_, i) => {
    const back = near(turn, i).clone().invert(),
      pulled = near(joint, i + 1)
        .clone()
        .add(near(joint, i - 1))
        .addScaledVector(near(joint, i), -2)
        .divideScalar(-look * look)
        .applyQuaternion(back),
      hang = down.clone().applyQuaternion(back).sub(down),
      between = (j: number) =>
        arrowOf(
          near(turn, j + 1)
            .clone()
            .multiply(near(turn, j).clone().invert()),
        ),
      twist = between(i)
        .sub(between(i - 1))
        .divideScalar(look * look)
        .applyQuaternion(back);
    const weight = lies ? new Vector3() : c.clone().cross(hang).divide(inertia);
    return { weight, push: c.clone().cross(pulled).divide(inertia).sub(twist).add(weight) };
  });
}
/** Which way a plate may turn, and how far. */
function hangs({ bone, middle }: Lump, { axis, away, open, close }: Hinge, how: number) {
  const out = new Vector3(...away).multiply(new Vector3(bone.endsWith(".R") ? -1 : 1, 1, 1)),
    opens = middle.clone().cross(out).normalize(),
    along = (v: Vector3) => (axis ? new Vector3(...axis).multiplyScalar(v.dot(new Vector3(...axis))) : v.clone());
  return {
    along,
    /** Soft at both ends, so that it never hits a wall. */
    stop: (v: Vector3) => {
      const angle = v.length() * how;
      if (angle < 1e-6) return new Vector3();
      const end = ((close + ((v.dot(opens) / v.length() + 1) / 2) * (open - close)) * how * Math.PI) / 180;
      return v.clone().setLength(end * Math.tanh(angle / end));
    },
  };
}
