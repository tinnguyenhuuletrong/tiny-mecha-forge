// The kick of a gun on a ship or a tank. The shot throws the barrel back. The rest follows:
//
//   shot -> barrel back -> its spring pushes the hull -> TANK: rocks on its springs, and slides when the tracks lose their grip
//           frame 0        frame 1                      SHIP: is pushed back and turns, and its engines bring it home
//
// So a heavy gun on a light body kicks more, shots that come fast add up, and a gun below the middle pushes the nose down.
import { Vector3 } from "three";
import { GRAVITY, type Lump, inertiaOf, massOf, middleOf } from "./mass.ts";
import { type Doing, type Holds, clamp, modeAt, smooth, worldMatrices } from "./modes.ts";
import type { FormName, Mode, SlotName } from "./types.ts";

/** Steps in a second. */
const STEPS = 480,
  /** How fast one shot throws its barrel back, in u a second. A bigger gun has a bigger shell, so it is the same for all. */
  SHELL = 430,
  /** How much of it the hull feels. True to nature it would be 1, and nobody would see it. */
  PUNCH = 3,
  /** What holds a hull: [how often in a second it swings, how soon it is still (1 = at once)]. It stops at `most`: degrees, and u. */
  HOLD = {
    tank: { rock: [1.9, 0.24], slide: [1.5, 0.9], grip: 0.7 * GRAVITY, most: { turn: 8, slide: 12 } },
    ship: { rock: [1.15, 0.42], slide: [0.7, 0.75], grip: 0, most: { turn: 14, slide: 26 } },
  } as const;

/** One step of a thing on a spring: its new speed. */
const pulled = (speed: number, place: number, force: number, [hz, damp]: readonly [number, number]) => {
  const w = 2 * Math.PI * hz;
  return speed + (force - w * w * place - 2 * damp * w * speed) / STEPS;
};
/** What the hull and the guns do for `time` seconds when these guns fire at these times. */
export function recoilOf(
  form: FormName,
  mode: Mode,
  holds: Holds,
  body: readonly Lump[],
  fire: Partial<Record<SlotName, readonly number[]>>,
  time: number,
): (t: number) => Doing {
  const pose = modeAt(form, mode, { holds }),
    at = worldMatrices(pose),
    mass = massOf(body),
    middle = middleOf(body, pose),
    // A tank rocks about the ground under it, a ship about its own middle.
    pivot = form === "tank" ? middle.clone().setY(0) : middle,
    inertia = inertiaOf(body, at, pivot),
    { rock, slide, grip, most } = HOLD[form],
    guns = body
      .filter((l) => l.bone in fire)
      .map((l) => ({ ...l, slot: l.bone as SlotName, from: l.middle.clone().applyMatrix4(at[l.bone]).sub(pivot), back: 0, speed: 0 })),
    last = Math.max(...Object.values(fire).flat()),
    turn = new Vector3(),
    turning = new Vector3(),
    AXES = ["x", "y", "z"] as const,
    film: Doing[] = [];
  let place = 0,
    moving = 0;
  for (let i = 0; i <= Math.round(time * STEPS); i++) {
    let push = 0;
    const twist = new Vector3();
    for (const g of guns) {
      const shots = fire[g.slot]!;
      if (shots.some((s) => Math.round(s * STEPS) === i)) g.speed += SHELL / shots.length; // a gun that fires fast has small shells
      // Stiff on the way back. Then a brake lets it home slowly.
      const w = 2 * Math.PI * 5,
        spring = w * w * g.back + 2 * (g.speed > 0 ? 0.4 : 3.4) * w * g.speed,
        force = -spring * g.mass * PUNCH;
      g.speed -= spring / STEPS;
      g.back = Math.max(0, g.back + g.speed / STEPS);
      push += force;
      twist.add(g.from.clone().cross(new Vector3(0, 0, force)));
    }
    for (const k of AXES) {
      turning[k] = pulled(turning[k], turn[k], twist[k] / inertia[k], rock);
      turn[k] += turning[k] / STEPS;
    }
    moving = pulled(moving, place, Math.sign(push) * Math.max(0, Math.abs(push) / mass - grip), slide);
    place += moving / STEPS;
    const t = i / STEPS,
      calm = 1 - smooth((t - time + 0.2) / 0.2), // it ends as it started
      soft = (x: number, end: number) => end * Math.tanh(x / end) * calm,
      degrees = (x: number) => soft((x * 180) / Math.PI, most.turn),
      yaw = form === "tank" ? 0 : turn.y; // tracks hold it straight
    film.push({
      kick: Object.fromEntries(guns.map((g) => [g.slot, g.back * calm])),
      pitch: -degrees(turn.x),
      yaw: degrees(yaw),
      bank: degrees(turn.z - yaw * 1.3), // a ship that turns also leans
      push: soft(place, most.slide),
      level: 1 - smooth((t - last - 1 / 30) / 0.12), // the hull shakes, but the next shot still goes straight
    });
  }
  return (t) => film[Math.round(clamp(t / time) * (film.length - 1))]!;
}
