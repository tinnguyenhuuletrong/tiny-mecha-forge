// What happens in a move, and when: event x, at second y, in move z. The model file has them, on each animation.
//
//   robot.glb   animation "tank-fire"   0.1  fx    "muzzle" at muzzle_tank-gun_0
//                                       0.1  shot  from muzzle_tank-gun_0
//                                       0.6  free
//
//   each picture:   events.step("tank-fire", 0.11)   -->   the first two are said to all who listen
//
// Plain data and no graphics, so a game in any language can copy it.

/** An effect starts at a node of the model. Its +z is the way. */
export interface FxEvent {
  do: "fx";
  /** Seconds in the move. */
  at: number;
  /** It goes on and on until here, or until the move is left. Without it, it ends by itself. */
  until?: number;
  /** The name of the effect. */
  play: string;
  from: string;
  /** Times bigger. */
  size?: number;
  /** Only the effect of a shot has it: so many seconds after `at` the gun fires. Until then it turns with the gun, and then it keeps its way. */
  gather?: number;
}
interface Costs {
  /** Its part of what the whole move costs, 0 to 1. */
  share: number;
}
/** A bullet leaves here, along +z of the node. The game flies it. */
export interface ShotEvent extends Costs {
  do: "shot";
  at: number;
  until?: undefined;
  from: string;
}
/** Somebody is hurt. Metres and degrees. */
export type HurtEvent = Costs & {
  do: "hurt";
  at: number;
  /** It hurts until here. Without it: one moment. */
  until?: number;
  /** What has the same number hurts each one only once: two cracks that cross are one blow. */
  set: number;
} & (
    | /** A blade: nearer than `reach`, and in `arc`, degrees from [right, left]. 0 is straight ahead. */ {
        how: "fan";
        reach: number;
        arc: [number, number];
      }
    | /** A ray burns from this node along its +z. */ { how: "ray"; from: string }
    | /** It runs over the floor, `long` metres from `at` to `until`. `turn`: degrees beside where he looks. */ {
        how: "line";
        long: number;
        wide: number;
        turn: number;
      }
    | /** It lands on those whom he means: the places that the game gave the effect as `targets`. */ { how: "target"; reach: number }
    | /** All round him. */ { how: "round"; reach: number }
  );
/** free: from here on the next move may start. hit: only in the file with the shared moves, where nobody knows the weapon: here it strikes or fires. */
export interface Mark {
  do: "free" | "hit";
  at: number;
  until?: undefined;
}
export type MoveEvent = FxEvent | ShotEvent | HurtEvent | Mark;

/** What the file says about one move: the extras of its animation. Seconds and metres. */
export interface Move {
  time: number;
  loop: boolean;
  /** Metres a second, so that the feet do not slide. */
  speed?: number;
  /** What he must carry: one of them is enough. */
  needs?: readonly string[];
  /** Only while he is this: "ship", "tank", "suitcase". */
  form?: string;
  /** When he leaves the ground, and when all parts are home. */
  fold?: readonly number[];
  /** Sorted by `at`. */
  events?: readonly MoveEvent[];
}
/** The moves of a model by name, out of its animations. three.js calls the extras userData. */
export const movesOf = (animations: readonly { name: string; userData: object }[]): Record<string, Move> =>
  Object.fromEntries(animations.map((a) => [a.name, a.userData as Move]));

/** Who wants to know. Show and Fight are two, and a game adds its own. */
export interface Listener {
  /** A move starts, or a new round of it. */
  begin?(move: string): void;
  start?(e: MoveEvent): void;
  /** Only for what has an `until`. `cut`: he left the move before it was over. */
  stop?(e: MoveEvent, cut: boolean): void;
}
/** Looks at the clock of the animation and says what happens. Each event once in each round, also if a slow picture jumps over it. */
export class Events {
  private move = "";
  private before = -1;
  /** What goes on now. */
  private readonly running = new Set<MoveEvent>();
  private readonly all: readonly Listener[];
  constructor(
    readonly moves: Readonly<Record<string, Pick<Move, "loop" | "events">>>,
    ...listeners: Listener[]
  ) {
    this.all = listeners;
  }
  /** After the animation, in each step of the game. `time`: seconds in the move. When it jumps back, the move began again. */
  step(move: string, time: number) {
    const { events = [], loop } = this.moves[move] ?? { loop: false };
    if (move !== this.move || time < this.before) {
      // A new round still owes what comes at the end of the last one. A move that is broken off owes nothing.
      const round = move === this.move && loop;
      if (round) for (const e of events) if (e.at > this.before) this.start(e, Infinity);
      for (const e of this.running) if (!(round && e.do === "fx" && e.at <= time && time < e.until!)) this.stop(e, !round); // a flame burns on
      [this.move, this.before] = [move, -1];
      for (const l of this.all) l.begin?.(move);
    }
    for (const e of this.running) if (e.until! <= time) this.stop(e, false);
    for (const e of events) if (e.at > this.before && e.at <= time && !this.running.has(e)) this.start(e, time);
    this.before = time;
  }
  private start(e: MoveEvent, time: number) {
    for (const l of this.all) l.start?.(e);
    if (e.until === undefined) return;
    this.running.add(e);
    if (e.until <= time) this.stop(e, false);
  }
  private stop(e: MoveEvent, cut: boolean) {
    this.running.delete(e);
    for (const l of this.all) l.stop?.(e, cut);
  }
}
