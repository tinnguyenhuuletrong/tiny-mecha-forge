// Plays the cues of a robot beside his animation. A game copies these few lines into its own animation code.
//
//   each picture:   show.step(dt, "shoot", 0.31)  -->  a cue at 0.267 starts, at the node muzzle_hand_R_0
import type { Play, Pose } from "./core.ts";
import type { GameCue } from "./format.ts";

/** Player of core.ts, or WasmPlayer of wasm.ts. */
interface Plays<E> {
  play(effect: E, pose: Pose): Play;
  step(dt: number): void;
}
/** After so many seconds the fire of a shot is out. */
const BURNS = 2;
export class Show<E extends { name: string }, P extends Plays<E>> {
  private readonly runs = new Map<GameCue, Play>();
  /** What plays once in this round of the clip, and goes with its node. A shot keeps the way it was fired, `rot`: the barrel kicks up, the shot does not. */
  private once: { cue: GameCue; play: Play; age: number; rot?: Pose["rot"] }[] = [];
  private readonly effects: Map<string, E>;
  private clip = "";
  private time = 0;
  constructor(
    readonly bundle: { effects: readonly E[]; cues: readonly GameCue[] },
    readonly player: P,
    /** Where a node of the model is now. Undefined: it is not there, for example shot off. */
    private readonly node: (name: string) => Pose | undefined,
  ) {
    this.effects = new Map(bundle.effects.map((e) => [e.name, e]));
  }
  /**
   * Something that only the game knows: play what the robot has for a hit or a break. For a break, +z is the way the piece flies.
   * Give what comes back the place of the piece in each picture: then its fire and smoke are a trail.
   */
  tell(on: "hit" | "break", pose: Pose, slot?: string): Play[] {
    return this.bundle.cues.filter((c) => c.on === on && (!slot || !c.slot || c.slot === slot)).flatMap((c) => this.start(c, pose) ?? []);
  }
  private sized = (c: GameCue, pose: Pose): Pose => ({ ...pose, scale: (pose.scale ?? 1) * (c.size ?? 1) });
  private start(c: GameCue, pose: Pose) {
    const e = this.effects.get(c.play);
    return e && this.player.play(e, this.sized(c, pose));
  }
  /** `time` is the clock of the clip that plays. When it jumps back, the clip began again. */
  step(dt: number, clip = this.clip, time = this.time + dt) {
    const again = clip !== this.clip || time < this.time,
      before = again ? -1 : this.time,
      last = again && clip === this.clip ? this.time : Infinity; // a new round: what the last one still owes comes too
    // A ray may burn on in the next move: it stays at the mouth of the gun.
    this.once = this.once.filter((o) => (o.cue.on === "shot" ? (o.age += dt) < BURNS : !again));
    for (const o of this.once) {
      const pose = this.node(o.cue.from!);
      if (!pose) continue;
      if (o.cue.on === "shot" && o.age >= (o.cue.gather ?? 0)) o.rot ??= pose.rot;
      o.play.pose = this.sized(o.cue, o.rot ? { ...pose, rot: o.rot } : pose);
    }
    for (const c of this.bundle.cues) {
      const pose = c.from === undefined ? undefined : this.node(c.from),
        now = c.clip === undefined ? c.on === "always" : c.clip === clip && c.until !== undefined && time >= c.at! && time < c.until;
      const run = this.runs.get(c);
      if (run) {
        if (pose) run.pose = this.sized(c, pose);
        if (!now || !pose) {
          run.stop();
          this.runs.delete(c);
        }
      } else if (now && pose) this.runs.set(c, this.start(c, pose)!);
      if (c.until === undefined && c.clip === clip && pose && ((c.at! > before && c.at! <= time) || c.at! > last)) {
        const play = this.start(c, pose);
        if (play) this.once.push({ cue: c, play, age: 0, ...(c.on === "shot" && !c.gather && { rot: pose.rot }) });
      }
    }
    [this.clip, this.time] = [clip, time];
    this.player.step(dt);
  }
}
