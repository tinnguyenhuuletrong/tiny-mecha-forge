// Pieces that broke off: they fly, spin and roll, and the effect of the break rides on them.
import * as THREE from "three";
import { type Play, type Pose, aimed } from "../fx/core.ts";
import { Events, type Listener, type MoveEvent } from "../fx/events.ts";
import type { Skin, Skinned } from "../fx/extra/skin.ts";
import type { Effect } from "../fx/format.ts";
import { Show } from "../fx/show.ts";
import type { Assembly, BuiltMech } from "../src/build.ts";
import { type Played, fxEvents, told } from "../src/effects.ts";
import type { Clip } from "../src/moves.ts";
import { runtimeName } from "../src/skeleton.ts";
import { slotNames } from "../src/slots.ts";
import type { SlotName } from "../src/types.ts";
import { poseOf } from "./particles.ts";
import { skinOf } from "./skin.ts";

export interface Bit {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  half: number;
  plays: Play[];
}
const dressed = (pose: Pose | undefined, skin?: Skin): Skinned | undefined => pose && { ...pose, skin };
/** Where a node of the model is now, and the skin of what it sits on: a weapon has its own, a body all of it. Undefined: what it sits on was shot off, so nothing plays there any more. */
export const placeIn =
  (mech: BuiltMech, { chunks }: Assembly, skins: Record<string, Skin | undefined> = {}) =>
  (n: string): Skinned | undefined => {
    const node = mech.object.getObjectByName(n),
      slot = slotNames.find((s) => n.includes(`_${runtimeName(s)}_`)),
      under = slot
        ? [slot]
        : chunks.filter((c) => c.kind !== "frame" && c.bones?.some((b) => runtimeName(b) === node?.parent?.name)).map((c) => c.slot);
    return under.length && !under.some((s) => mech.pieces[s]?.mesh.visible)
      ? undefined
      : dressed(poseOf(node), (skins[slot ?? ""] ??= skinOf(mech, slot && [slot])));
  };
/** His effects beside his moves, wired as in a game: the clock says what happens, and the show plays it. */
export function showOf<P extends { play(effect: Effect, pose: Pose): Play; step(dt: number): void }>(
  { effects, cues }: Pick<Played, "effects" | "cues"> = { effects: [], cues: [] },
  clips: Record<string, Clip>,
  player: P,
  node: (name: string) => Pose | undefined,
  /** Who else wants to know, and what: a fight hears of the blows too. */
  others: readonly Listener[] = [],
  eventsOf: (clip: string) => readonly MoveEvent[] = (n) => fxEvents(cues, n),
) {
  const show = new Show(effects, player, node, told(cues)),
    events = new Events(Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, { loop: !!c.loop, events: eventsOf(n) }])), show, ...others);
  return {
    player,
    tell: show.tell.bind(show),
    step(dt: number, clip: string, time: number) {
      events.step(clip, time);
      show.step(dt);
    },
  };
}
export type Shows<P extends { play(effect: Effect, pose: Pose): Play; step(dt: number): void }> = ReturnType<typeof showOf<P>>;
/** Breaks a piece off, with all that it carries. `lot` gives numbers from 0 to 1. */
export function knock(mech: BuiltMech, slot: string, show: { tell(on: "break", pose: Pose, slot: string): Play[] }, lot = Math.random): Bit[] {
  mech.object.updateMatrixWorld(true);
  return mech.detach(slot as SlotName).map((mesh, i) => {
    const size = mesh.geometry.boundingBox!.getSize(new THREE.Vector3()),
      away = mesh.position.clone().sub(mech.object.position).setY(0).normalize(),
      v = away.multiplyScalar(1.8 + 1.4 * lot()).add(new THREE.Vector3(0, 2.8 + 1.2 * lot(), 0.6)),
      spin = new THREE.Vector3(lot() - 0.5, lot() - 0.5, lot() - 0.5).normalize().multiplyScalar(9),
      half = Math.max(0.03, Math.min(size.x, size.y, size.z) / 2),
      scale = THREE.MathUtils.clamp(size.length(), 0.6, 1.8), // the bigger the piece, the bigger the bang: 1 is a piece of a metre from corner to corner
      pose = { ...aimed(mesh.position.toArray(), v.toArray()), scale };
    return { mesh, v, spin, half, plays: i ? [] : show.tell("break", pose, slot) };
  });
}
export function fall(bits: readonly Bit[], dt: number) {
  for (const b of bits) {
    b.v.y -= 9 * dt;
    b.mesh.position.addScaledVector(b.v, dt);
    const w = b.spin.length();
    if (w > 0.01) b.mesh.rotateOnWorldAxis(b.spin.clone().normalize(), w * dt);
    if (b.mesh.position.y < b.half) {
      b.mesh.position.y = b.half;
      b.v.set(b.v.x * 0.55, Math.abs(b.v.y) > 0.5 ? -b.v.y * 0.32 : 0, b.v.z * 0.55);
      b.spin.multiplyScalar(0.5);
    }
    for (const p of b.plays) p.pose = { ...p.pose, pos: b.mesh.position.toArray() };
  }
}
