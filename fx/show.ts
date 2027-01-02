// Plays the effects of a robot beside his animation. It listens to events.ts, which knows the time.
//
//   events says: "muzzle" at muzzle_hand_R_0  -->  it starts there, and goes with the gun
import type { Play, Pose } from "./core.ts";
import type { FxEvent, Listener, MoveEvent } from "./events.ts";

/** What has no time in a move, on the top node of the model: only the game knows when a blow lands or a piece comes off. */
export interface Cue {
  play: string;
  /** always: from the start, at `from`. The others: when the game says so. */
  on: "hit" | "break" | "always" | "shot" | "swing" | "move";
  from?: string;
  /** Which weapon or piece. */
  slot?: string;
  size?: number;
  gather?: number;
}
/** Player of core.ts, or WasmPlayer of wasm.ts. */
interface Plays<E> {
  play(effect: E, pose: Pose): Play;
  step(dt: number): void;
}
type Starts = Pick<FxEvent, "play" | "size" | "from" | "gather">;
/** After so many seconds the fire of a shot is out. */
const BURNS = 2;
export class Show<E extends { name: string }, P extends Plays<E>> implements Listener {
  /** What goes on and on. Without a play: its node is not there now. */
  private readonly runs = new Map<object, { e: Starts; play?: Play }>();
  /** What plays once in this round of the move, and goes with its node. A shot keeps the way it was fired, `rot`: the barrel kicks up, the shot does not. */
  private once: { e: Starts; play: Play; age: number; rot?: Pose["rot"] }[] = [];
  private readonly effects: Map<string, E>;
  constructor(
    effects: readonly E[],
    readonly player: P,
    /** Where a node of the model is now. Undefined: it is not there, for example shot off. */
    private readonly node: (name: string) => Pose | undefined,
    private readonly on: readonly Cue[] = [],
  ) {
    this.effects = new Map(effects.map((e) => [e.name, e]));
    for (const c of on) if (c.on === "always" && c.from) this.runs.set(c, { e: { ...c, from: c.from } });
  }
  /**
   * Something that only the game knows: play what the robot has for a hit or a break. For a break, +z is the way the piece flies.
   * Give what comes back the place of the piece in each picture: then its fire and smoke are a trail.
   */
  tell(on: "hit" | "break", pose: Pose, slot?: string): Play[] {
    return this.on.filter((c) => c.on === on && (!slot || !c.slot || c.slot === slot)).flatMap((c) => this.play(c, pose) ?? []);
  }
  private sized = (e: { size?: number }, pose: Pose): Pose => ({ ...pose, scale: (pose.scale ?? 1) * (e.size ?? 1) });
  private play(e: { play: string; size?: number }, pose: Pose) {
    const effect = this.effects.get(e.play);
    return effect && this.player.play(effect, this.sized(e, pose));
  }
  begin() {
    this.once = this.once.filter((o) => o.e.gather !== undefined); // a ray may burn on in the next move: it stays at the mouth of the gun
  }
  start(e: MoveEvent) {
    if (e.do !== "fx") return;
    if (e.until !== undefined) return void this.runs.set(e, { e }); // step() starts it
    const pose = this.node(e.from),
      play = pose && this.play(e, pose);
    if (play) this.once.push({ e, play, age: 0, ...(e.gather === 0 && { rot: pose.rot }) });
  }
  stop(e: MoveEvent) {
    this.runs.get(e)?.play?.stop();
    this.runs.delete(e);
  }
  /** After the events, in each picture. */
  step(dt: number) {
    this.once = this.once.filter((o) => o.e.gather === undefined || o.age < BURNS);
    for (const o of this.once) {
      const pose = this.node(o.e.from);
      if (pose) {
        if (o.e.gather !== undefined && o.age >= o.e.gather) o.rot ??= pose.rot;
        o.play.pose = this.sized(o.e, o.rot ? { ...pose, rot: o.rot } : pose);
      }
      o.age += dt;
    }
    for (const r of this.runs.values()) {
      const pose = this.node(r.e.from);
      if (!pose) {
        r.play?.stop();
        r.play = undefined;
      } else if (r.play) r.play.pose = this.sized(r.e, pose);
      else r.play = this.play(r.e, pose);
    }
    this.player.step(dt);
  }
}
