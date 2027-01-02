// What a game must know about a move: how far a blow reaches, and how wide, measured on this robot with this weapon. And who is hurt, when and where.
import { type AnimationClip, Vector3 } from "three";
import type { HurtEvent, MoveEvent, ShotEvent } from "../fx/events.ts";
import { type Effect, type Layer, bornAt, gatherOf, top } from "../fx/format.ts";
import { type Assembly, expand, solidGeometry } from "./build.ts";
import { type Played, bundleOf, fxEvents } from "./effects.ts";
import { worldMatrices } from "./modes.ts";
import { type Clip, clipsOf, makeClips, sample } from "./moves.ts";
import { floats } from "./shapes.ts";
import { rigOf } from "./rig.ts";
import type { BONES } from "./skeleton.ts";
import type { SlotName } from "./types.ts";

export interface Strike {
  /** Metres from the middle of the robot, along the floor. */
  reach: number;
  /** Degrees it sweeps over. 0 is straight ahead, + is to its left. */
  arc: [right: number, left: number];
}
const LOOKS = 120; // a second: a cut turns 160 degrees in a twentieth of a second
/** Follows what strikes, seen from above, for as long as it hurts. Null for a move that is no blow. A tank hits with its flat front, not with a corner. */
export function strikeOf(a: Assembly, clip: Clip): Strike | null {
  const { danger, strikes } = clip;
  if (!danger || !strikes) return null;
  const parts = expand(a)
      .filter((s) => strikes.includes(s.slot as SlotName))
      .map((s) => ({ bone: s.bone, at: corners(solidGeometry(s).flatMap(({ geometry }) => [...floats(geometry)])) })),
    frames = Math.max(1, Math.round((danger[1] - danger[0]) * LOOKS)),
    ahead = Array.from({ length: frames + 1 }, (_, i) => {
      const m = worldMatrices(sample(clip, danger[0] + ((danger[1] - danger[0]) * i) / frames), rigOf(a).joints as typeof BONES);
      return parts.flatMap(({ bone, at }) => at.map((p) => p.clone().applyMatrix4(m[bone])));
    })
      .flat()
      .filter((p) => p.z > 0) // the other end of a pole, or of a tank, hurts nobody
      .map(({ x, z }) => ({ far: clip.group === "tank" ? z : Math.hypot(x, z), way: (Math.atan2(x, z) * 180) / Math.PI })),
    reach = ahead.reduce((n, p) => Math.max(n, p.far), 0),
    // At the edge of its way a blade reaches less, up to a quarter. On purpose the fan is as long there: a game is kind to who strikes.
    ways = ahead.filter((p) => p.far > reach * 0.75).map((p) => Math.round(p.way));
  return {
    reach: +(reach * rigOf(a).u).toFixed(2),
    arc: [ways.reduce((x, y) => Math.min(x, y), 90), ways.reduce((x, y) => Math.max(x, y), -90)],
  };
}
/** The places of the corners, each once. */
function corners(xyz: number[]): Vector3[] {
  const out = new Map<string, Vector3>();
  for (let i = 0; i < xyz.length; i += 3) out.set(xyz.slice(i, i + 3).map((n) => n.toFixed(1)).join(), new Vector3(...xyz.slice(i, i + 3))); // prettier-ignore
  return [...out.values()];
}
/** How near somebody has to be to what goes all round, and to the place where something lands. Metres. */
export const ROUND = 2.2,
  LANDS = 0.9;
const isRay = (l: Layer) => l.extra?.draw?.as === "beam";
/** How long a layer is seen: its births, and the life of the last one. */
const burns = (e: Effect, { spawn, life }: Layer) => top(life) + (spawn.rate ? Math.min(spawn.long ?? 9, e.duration - (spawn.at ?? 0)) : 0);
/**
 * Who is hurt by a move, when and where. Nobody writes it down: a blade is measured, and the effects say the rest.
 * So what a player sees and what hurts him is one thing.
 */
export function hurtsOf(a: Assembly, name: string, clip: Clip, bundle: Played | null = bundleOf(a)): (HurtEvent | ShotEvent)[] {
  const effects = new Map(bundle?.effects.map((e) => [e.name, e])),
    cues = (bundle?.cues ?? []).flatMap((c) => {
      const e = effects.get(c.play);
      return e && c.clip === name && c.on !== "hit" && c.on !== "break" ? [{ ...c, at: c.at ?? 0, e }] : [];
    }),
    round = (t: number) => +t.toFixed(3),
    till = (at: number, takes: number) => (takes ? { until: round(at + takes) } : {});
  if (name === a.mech?.skill?.move) {
    const all = cues.flatMap(({ at: start, e, from }) =>
        e.layers.flatMap((l): HurtEvent[] => {
          const { extra: x, spawn } = l,
            at = round(start + bornAt(e, l)),
            one = { do: "hurt", share: 1, set: 0 } as const;
          if (x?.run)
            return [{ at, ...till(at, spawn.rate ? Math.min(spawn.long ?? 9, e.duration - (spawn.at ?? 0)) : 0), ...one, how: "line", long: x.run.long, wide: x.run.wide ?? 0, turn: x.run.turn ?? 0 }]; // prettier-ignore
          // It has to get there first.
          if (x?.seek || x?.from === "target")
            return [{ at: round(at + ((x.seek && !x.back) || (x.over ?? 0) > 1 ? top(l.life) : 0.1)), ...one, how: "target", reach: LANDS }];
          return isRay(l) ? [{ at, ...till(at, burns(e, l)), ...one, how: "ray", from: from! }] : [];
        }),
      ),
      // Many layers are one thing: one blow for each way on the floor, and for what flies, three that the eye can tell apart.
      ways = new Map(all.flatMap((h) => (h.how === "line" ? [[h.turn, h] as const] : [])).sort(([, x], [, y]) => x.wide - y.wide)), // the widest of them wins
      rays = new Map(all.flatMap((h) => (h.how === "ray" ? [[h.from, h] as const] : []))),
      flies = all
        .filter((h) => h.how === "target")
        .sort((x, y) => x.at - y.at)
        .reduce<HurtEvent[]>((l, h) => (l.length < 3 && h.at - (l.at(-1)?.at ?? -9) > 0.15 ? [...l, h] : l), [])
        .map((h, i, { length }) => ({ ...h, share: +(1 / length).toFixed(3), set: i + 1 })),
      out = [...ways.values(), ...rays.values(), ...flies].sort((x, y) => x.at - y.at);
    return out.length ? out : [{ at: clip.hit ?? 0, do: "hurt", share: 1, set: 0, how: "round", reach: ROUND }];
  }
  const strike = strikeOf(a, clip),
    rays = cues.flatMap((c) => {
      const layers = c.e.layers.filter(isRay),
        at = round(c.at + gatherOf(c.e));
      return layers.length ? [{ at, ...till(at, Math.max(...layers.map((l) => burns(c.e, l)))), do: "hurt", how: "ray", from: c.from! } as const] : []; // prettier-ignore
    }),
    shots = (clip.shots ?? [])
      .filter((s) => !rays.some((r) => r.from === s.from && Math.abs(r.at - s.at) < 0.002))
      .map(({ at, from }) => ({ at, do: "shot", from }) as const),
    out = [...(strike ? [{ at: clip.hit!, do: "hurt", how: "fan", ...strike } as const] : []), ...rays, ...shots].sort((x, y) => x.at - y.at),
    share = +(1 / out.length).toFixed(3);
  return out.map((h, set) => (h.do === "shot" ? { ...h, share } : { ...h, share, set }));
}
/** All that happens in a move, sorted by time: what plays, what hurts, and when he is free again. */
export function eventsOf(a: Assembly, name: string, clip: Clip, bundle: Played | null = bundleOf(a)): MoveEvent[] {
  const hurts = hurtsOf(a, name, clip, bundle),
    // Who goes on at `free` must not lose the last of his bombs.
    free = clip.free && Math.max(clip.free, ...hurts.map((h) => h.at));
  return [...fxEvents(bundle?.cues ?? [], name), ...hurts, ...(free ? [{ at: free, do: "free" } as const] : [])].sort((x, y) => x.at - y.at);
}
/** The moves of a robot for a game file, each with its events. */
export function gameClips(a: Assembly): AnimationClip[] {
  const clips = clipsOf(a),
    bundle = bundleOf(a);
  return makeClips(a).map((c) => {
    const { events: _, ...facts } = c.userData,
      events = eventsOf(a, c.name, clips[c.name]!, bundle);
    c.userData = { ...facts, ...(events.length && { events }) };
    return c;
  });
}
