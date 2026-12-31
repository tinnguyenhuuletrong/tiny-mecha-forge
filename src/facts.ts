// What a game AI must know about a blow: how far it reaches, and how wide. Measured on this robot with this weapon.
import { type AnimationClip, Vector3 } from "three";
import { type Assembly, expand, solidGeometry } from "./build.ts";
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
    ways = ahead.filter((p) => p.far > reach * 0.85).map((p) => Math.round(p.way));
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
/** The moves of a robot for a game file, each with its facts. */
export function gameClips(a: Assembly): AnimationClip[] {
  const clips = clipsOf(a);
  return makeClips(a).map((c) => {
    Object.assign(c.userData, strikeOf(a, clips[c.name]!));
    return c;
  });
}
