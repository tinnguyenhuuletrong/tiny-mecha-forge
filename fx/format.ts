// The recipe: what a .fx.json file may say. Units are metres, seconds and degrees; +z of the emitter is where it points.
// It has no code and no expressions: each word is a number that every engine can read.

/** One number, or [least, most]: then each particle gets its own. */
export type Value = number | readonly [min: number, max: number];
export type Vec3 = readonly [number, number, number];
/** Over the life of a particle: [share of its life from 0 to 1, value], straight lines between. */
export type Curve = readonly (readonly [at: number, value: number])[];
export type Gradient = readonly (readonly [at: number, color: string])[];

export const SHAPES = ["point", "sphere", "cone", "ring", "box"] as const;
export const DRAWS = ["sprite", "mesh", "trail", "ribbon", "light"] as const;
export const LOOKS = ["soft", "disc", "ring", "star", "smoke", "spark"] as const;
export const MESHES = ["rock", "shard", "box", "card"] as const;
export const FACES = ["camera", "velocity", "axis"] as const;

export interface Layer {
  name: string;
  spawn: {
    /** When it starts, from the start of the effect. */
    at?: number;
    /** So many at once. */
    count?: number;
    /** Or so many in a second, until the effect ends (or for `long` seconds). */
    rate?: number;
    long?: number;
    /** `count` of them where each particle of that layer dies. */
    onDeathOf?: string;
  };
  life: Value;
  /** Where they are born and which way they go. point, sphere: all ways. cone: +z. ring: outward, across z. box: +z. */
  from?: {
    shape: (typeof SHAPES)[number];
    radius?: number;
    angle?: number;
    size?: Vec3;
    fill?: "volume" | "surface";
    /** Evenly round the circle, not by chance. */ even?: boolean;
  };
  speed?: Value;
  move?: {
    /** Metres per second, per second. 9.8 falls, -1 rises. */
    gravity?: number;
    /** 0 flies on, 5 stops soon. */
    drag?: number;
    /** A steady push, in the world. */
    wind?: Vec3;
    /** Round the z of the emitter, degrees per second. */
    orbit?: number;
    /** It sways: how far, and how often in a second. */
    wave?: { size: number; speed: number };
    /** The height in the world that nothing falls through. */
    floor?: number;
    /** How much of the speed of the emitter it takes with it, 0 to 1. */
    inherit?: number;
  };
  size: Value;
  sizeOverLife?: Curve;
  /** One, or two: then each particle gets a mix. */
  color?: string | readonly [string, string];
  colorOverLife?: Gradient;
  alpha?: number;
  alphaOverLife?: Curve;
  /** Times brighter than white paint, for screens with bloom. */
  glow?: number;
  angle?: Value;
  spin?: Value;
  /** world: they stay behind when the emitter moves. local: they move with it. */
  space?: "world" | "local";
  draw:
    | { as: "sprite"; look: (typeof LOOKS)[number]; blend?: "alpha" | "add"; face?: (typeof FACES)[number]; stretch?: number; soft?: number }
    | { as: "mesh"; mesh: (typeof MESHES)[number]; face?: "velocity" }
    /** A tail behind each particle, `long` seconds of its own way. */
    | { as: "trail"; long: number; blend?: "alpha" | "add" }
    /** One sheet through all of them, in the order of their birth: what an edge leaves in the air. The edge lies along z, `size` is half of it. */
    | { as: "ribbon"; blend?: "alpha" | "add" }
    /** A lamp for the game: `size` is how far it shines. */
    | { as: "light" };
  /** Experiments, for engines that have fx/extra. Without this word the layer is a whole layer still: that is what another engine plays. */
  extra?: Extra;
}
export interface Extra {
  /**
   * Born on the skin of who plays it, his armour or his weapon, and it points straight out. "sweep": only where the line is now.
   * "target": at those he means, as the game says; a bolt jumps from him to the first, and on to the next. Nobody said? At the emitter.
   */
  from?: "skin" | "sweep" | "target";
  /** So many metres over the floor, wherever the emitter is: 0.02 lies under somebody, 5 falls on him out of the sky. */
  over?: number;
  /** The births walk over the floor, from the emitter along its +z, `long` metres while it spawns, and each points up. With a `count` they are there at once. `wide`: to both sides. `turn`: the way goes so many degrees beside +z. */
  run?: { long: number; wide?: number; turn?: number };
  /** It leaves as its `speed` says, and bends until it lands on one of those he means. Nobody said? `long` metres along +z. `wide`: so far beside. `whole`: all keep their places to each other, so a body flies as a body. */
  seek?: { long: number; wide?: number; whole?: boolean };
  /** Its colour is times the paint of the skin there. */
  paint?: boolean;
  /** It runs its way backwards, and ends where it would be born. */
  back?: boolean;
  /** Curls in the air: how far they carry it, and how wide one is, in metres. `drift`: how fast they rise. */
  swirl?: { size: number; wide: number; drift?: number };
  /** While it lives it blows the air away from it: so many metres per second at half its size, and less further out. Only what has `sim.air` feels it. */
  blow?: number;
  /** It has a memory: it can bounce, and be pushed and pulled by what is round it. Only for a graphics chip with compute shaders. */
  sim?: Sim;
  /**
   * bolt: lightning to another place on the skin, about `long` metres away. bend: no light, it bends what is behind it, `push` times its size.
   * cloud: smoke with a volume, lit by the sun. With `fire` it burns while it is young: color is then [smoke, fire]. shield: a ball of cells, and a wave from where +z points.
   * gate: a hole in the air, flat across z: color is [rim, what is behind it].
   * mark: a burn on whatever lies across z. With `heat` it has cracks that glow and get cold: color is then [soot, glow]. beam: along +z, `long` metres, and bright where it hits. `heat`: how white its heart is, 1 if left out, 0 for its own colour.
   */
  draw?:
    | { as: "bolt"; long: number }
    | { as: "bend"; push: number }
    | { as: "cloud"; fire?: number }
    | { as: "shield"; cells?: number }
    | { as: "gate" }
    | { as: "mark"; heat?: number }
    | { as: "beam"; long: number; heat?: number };
  /** Nothing is left of it without its extra: leave the whole layer out. */
  only?: boolean;
}
export interface Sim {
  /** Each birth is so many particles. They share its place, and each has its own way. */
  many: number;
  /** How much of its speed it keeps when it hits the scene or the `floor`: 0 lies still, 1 never rests. */
  bounce?: number;
  /** How much a surface holds what slides on it, 0 to 1. */
  grip?: number;
  /** How thick it is, in metres: smoke stops so far from a wall. Then it hits only what the game told, not what the camera sees. */
  body?: number;
  /** How soon it goes with the air, per second: 0 for sparks, 3 for smoke. All who play something and have a skin move the air. It goes round walls, and hits only what the game told, unless you give a `bounce`. */
  air?: number;
  /** Turbulence: a push in metres per second, per second, in curls so wide. `drift`: how fast they rise. */
  curl?: { push: number; wide: number; drift?: number };
  /** To the emitter, weaker with the distance. An orbit there has the speed of the root of `force`, at any distance. `spin` pushes it round. What comes nearer than `hole` is gone. */
  pull?: { force: number; spin?: number; hole?: number };
}
/** A line that goes over the body, from the feet at 0 to the top at 1. What is above it is not there. */
export interface Sweep {
  /** [share of the duration, height]. */
  path: Curve;
  /** The burning edge under it, in metres. */
  wide: number;
  color: string;
  glow?: number;
}
export interface Effect {
  fx: 1;
  name: string;
  /** How long it gives birth. It is over when the last particle is gone. */
  duration: number;
  loop?: boolean;
  /** Drawn in this order. */
  layers: readonly Layer[];
  /** Experiments, like in a layer. */
  extra?: { sweep?: Sweep };
}

/** When an effect plays. Names are nodes of the model and moves in it, so a game needs no other table. */
export interface GameCue {
  play: string;
  /** shot, swing, land, move: the model says when, in `clip` at `at`. always: from the start. hit, break: the game says when and where. */
  on: "shot" | "swing" | "land" | "move" | "always" | "hit" | "break";
  clip?: string;
  /** Seconds in that clip. */
  at?: number;
  /** A shot that gathers first: so many seconds after `at` the gun fires, and its ray goes. Until then it turns with the gun. */
  gather?: number;
  /** Stop it here, or when the clip is left. Without it, it ends by itself. */
  until?: number;
  /** The node it plays at. +z is where it points. */
  from?: string;
  /** hit and break: which weapon or piece. */
  slot?: string;
  size?: number;
}
/** The .fx.json file of a robot, a weapon or one effect. The .fxpack file has the same, packed. */
export interface Bundle {
  fx: 1;
  effects: Effect[];
  cues: GameCue[];
}

/** When a layer is born. What comes out of another layer waits until that one dies. */
export const bornAt = (e: Pick<Effect, "layers">, { spawn }: Layer): number => {
  const from = e.layers.find((l) => l.name === spawn.onDeathOf);
  return from ? bornAt(e, from) + top(from.life) : (spawn.at ?? 0);
};
/** How long an effect gathers before its ray goes. The shot, or the blow, is the moment of the ray: so it has to start that much sooner. */
export const gatherOf = (e: Pick<Effect, "layers">): number => {
  const rays = e.layers.filter((l) => l.extra?.draw?.as === "beam").map((l) => bornAt(e, l));
  return rays.length ? Math.min(...rays) : 0;
};
/** What an engine without fx/extra plays: no layer that is nothing without its extra. The .fxpack file is always this one. */
export const plain = (e: Effect): Effect => ({ ...e, layers: e.layers.filter((l) => !l.extra?.only) });
/** The same without the word "extra" at all, for an engine that stops at a word it does not know. */
export const bare = (b: Bundle): Bundle => ({
  ...b,
  effects: b.effects.map(({ extra: _, ...e }) => ({ ...e, layers: plain(e).layers.map(({ extra: __, ...l }) => l) })),
});
/** A sorted layer sorts in one go on the graphics chip, and this many fit. */
export const MOST = 2048;
/** The most with extra.sim: nobody sorts them. */
export const MOST_SIM = 131072;
export const top = (v: Value) => (typeof v === "number" ? v : v[1]);
/** The most births of a layer in any `span` of seconds. A child is written down when its parent is born, so it waits that life too. */
function mostBorn(e: Effect, l: Layer, span: number): number {
  const { count = 0, rate = 0, long = e.duration, onDeathOf } = l.spawn,
    parent = e.layers.find((p) => p.name === onDeathOf);
  if (parent) return count * mostBorn(e, parent, span + top(parent.life));
  if (rate) return Math.ceil(rate * Math.min(span, e.loop ? Infinity : long)) + 2;
  return count * (e.loop ? Math.ceil(span / e.duration) + 1 : 1);
}
/** The most of a layer that can live, or wait for their birth, at once in one play. */
export const mostAlive = (e: Effect, l: Layer) => mostBorn(e, l, top(l.life));

// ---- The check. Each line says which word, and what to write. ----
type Rule = (v: unknown, at: string, say: (s: string) => void) => void;
const num =
    (min = -Infinity, max = Infinity): Rule =>
    (v, at, say) => {
      if (typeof v !== "number" || !Number.isFinite(v)) say(`${at} must be a number, not ${JSON.stringify(v)}.`);
      else if (v < min || v > max) say(`${at} is ${v}: use ${min} to ${max === Infinity ? "any size" : max}.`);
    },
  whole =
    (min: number, max: number): Rule =>
    (v, at, say) =>
      typeof v === "number" && v % 1 ? say(`${at} is ${v}: write a whole number.`) : num(min, max)(v, at, say),
  list =
    (n: number, rule: Rule): Rule =>
    (v, at, say) =>
      Array.isArray(v) && v.length === n ? v.forEach((x, i) => rule(x, `${at}[${i}]`, say)) : say(`${at} must be a list of ${n}.`),
  value =
    (min?: number, max?: number): Rule =>
    (v, at, say) => {
      if (!Array.isArray(v)) return num(min, max)(v, at, say);
      list(2, num(min, max))(v, at, say);
      if (v[0] > v[1]) say(`${at} is [${v}]: write the smaller one first.`);
    },
  word =
    (...words: readonly string[]): Rule =>
    (v, at, say) => {
      if (!words.includes(v as string)) say(`${at} is ${JSON.stringify(v)}: use ${words.join(", ")}.`);
    },
  text: Rule = (v, at, say) => {
    if (typeof v !== "string" || !v) say(`${at} must be a name.`);
  },
  yes: Rule = (v, at, say) => {
    if (typeof v !== "boolean") say(`${at} must be true or false.`);
  },
  hex: Rule = (v, at, say) => {
    if (!/^#[0-9a-f]{6}$/i.test(String(v))) say(`${at} is ${JSON.stringify(v)}: write a colour like "#ff9a2e".`);
  },
  curve =
    (rule: Rule): Rule =>
    (v, at, say) => {
      if (!Array.isArray(v) || v.length < 2) return say(`${at} needs two points or more, like [[0, ...], [1, ...]].`);
      v.forEach((p, i) => {
        if (!Array.isArray(p) || p.length !== 2) return say(`${at}[${i}] must be [share of life, value].`);
        num(0, 1)(p[0], `${at}[${i}][0]`, say);
        rule(p[1], `${at}[${i}][1]`, say);
        if (i && p[0] < v[i - 1][0]) say(`${at}[${i}] goes back in time: put the points in order.`);
      });
    },
  record =
    (must: Record<string, Rule>, may: Record<string, Rule> = {}): Rule =>
    (v, at, say) => {
      if (!v || typeof v !== "object" || Array.isArray(v)) return say(`${at} must be { ... }.`);
      for (const k of Object.keys(must)) if (!(k in v)) say(`${at} needs "${k}".`);
      for (const [k, x] of Object.entries(v)) {
        const rule = must[k] ?? may[k];
        if (rule) rule(x, at ? `${at}.${k}` : k, say);
        else say(`${at || "The effect"} has no word "${k}". It knows: ${[...Object.keys(must), ...Object.keys(may)].join(", ")}.`);
      }
    };
const EXTRA: Record<string, Rule> = {
    bolt: record({ as: text, long: num(0.01) }),
    bend: record({ as: text, push: num() }),
    cloud: record({ as: text }, { fire: num(0) }),
    shield: record({ as: text }, { cells: whole(1, 12) }),
    gate: record({ as: text }),
    mark: record({ as: text }, { heat: num(0) }),
    beam: record({ as: text, long: num(0.01) }, { heat: num(0) }),
  },
  DRAW: Record<string, Rule> = {
    sprite: record({ as: text, look: word(...LOOKS) }, { blend: word("alpha", "add"), face: word(...FACES), stretch: num(0), soft: num(0) }),
    mesh: record({ as: text, mesh: word(...MESHES) }, { face: word("velocity") }),
    trail: record({ as: text, long: num(0.01) }, { blend: word("alpha", "add") }),
    ribbon: record({ as: text }, { blend: word("alpha", "add") }),
    light: record({ as: text }),
  },
  layer = record(
    {
      name: text,
      spawn: record({}, { at: num(0), count: whole(1, MOST), rate: num(0.1), long: num(0), onDeathOf: text }),
      life: value(0.01),
      size: value(0),
      draw: (v, at, say) => (DRAW[(v as { as: string })?.as] ?? record({ as: word(...DRAWS) }))(v, at, say),
    },
    {
      from: record(
        { shape: word(...SHAPES) },
        { radius: num(0), angle: num(0, 180), size: list(3, num(0)), fill: word("volume", "surface"), even: yes },
      ),
      speed: value(),
      move: record(
        {},
        {
          gravity: num(),
          drag: num(0),
          wind: list(3, num()),
          orbit: num(),
          wave: record({ size: num(0), speed: num(0) }),
          floor: num(),
          inherit: num(0, 1),
        },
      ),
      sizeOverLife: curve(num(0)),
      color: (v, at, say) => (Array.isArray(v) ? list(2, hex) : hex)(v, at, say),
      colorOverLife: curve(hex),
      alpha: num(0, 1),
      alphaOverLife: curve(num(0, 1)),
      glow: num(0),
      angle: value(),
      spin: value(),
      space: word("world", "local"),
      extra: record(
        {},
        {
          from: word("skin", "sweep", "target"),
          over: num(0),
          run: record({ long: num(0.01) }, { wide: num(0), turn: num(-180, 180) }),
          seek: record({ long: num(0.01) }, { wide: num(0), whole: yes }),
          paint: yes,
          back: yes,
          swirl: record({ size: num(0), wide: num(0.01) }, { drift: num() }),
          blow: num(0),
          sim: record(
            { many: whole(1, 4096) },
            {
              bounce: num(0, 1),
              grip: num(0, 1),
              body: num(0),
              air: num(0),
              curl: record({ push: num(0), wide: num(0.01) }, { drift: num() }),
              pull: record({ force: num() }, { spin: num(), hole: num(0) }),
            },
          ),
          draw: (v, at, say) => (EXTRA[(v as { as: string })?.as] ?? record({ as: word(...Object.keys(EXTRA)) }))(v, at, say),
          only: yes,
        },
      ),
    },
  );
/** What is wrong with it. Empty: it plays. */
export function check(e: unknown): string[] {
  const out: string[] = [],
    say = (s: string) => out.push(s);
  const { fx, layers } = (e ?? {}) as Effect;
  if (fx !== 1) say(`"fx" is ${JSON.stringify(fx)}: this reader knows version 1.`);
  record(
    { fx: () => {}, name: text, duration: num(0), layers: () => {} },
    {
      loop: yes,
      extra: record({}, { sweep: record({ path: curve(num(-0.5, 1.5)), wide: num(0), color: hex }, { glow: num(0) }) }),
    },
  )(e, "", say);
  if (!Array.isArray(layers) || !layers.length) return [...out, `"layers" needs one layer or more.`];
  layers.forEach((l, i) => layer(l, `layers[${i}]`, say));
  if (out.length) return out;
  if ((e as Effect).duration === 0 && (e as Effect).loop) say(`A loop needs a "duration" over 0.`);
  layers.forEach((l, i) => {
    const { count, rate, onDeathOf, at = 0, long } = l.spawn,
      { duration, loop } = e as Effect,
      { draw } = l,
      name = `Layer "${l.name}"`,
      parent = layers.findIndex((p) => p.name === onDeathOf);
    if (layers.findIndex((p) => p.name === l.name) !== i) say(`${name} is there twice: give each layer its own name.`);
    if (count && rate) say(`${name} has "count" and "rate": make it two layers.`);
    if (!count && !rate) say(`${name} never gives birth: add "count" or "rate" to its spawn.`);
    if (onDeathOf) {
      if (parent < 0 || parent >= i) {
        const why = parent < 0 ? "no layer has that name" : parent === i ? "that is itself" : "put that layer before it";
        say(`${name} waits for "${onDeathOf}": ${why}.`);
        return;
      }
      if (layers[parent]!.extra?.only && !l.extra?.only)
        say(`${name} starts where "${onDeathOf}" dies, and that has "only": give this one "only" too.`);
      if (rate || at) say(`${name} starts on a death, so it takes "count" only: remove "rate" and "at".`);
      if (layers[parent]!.space === "local") say(`"${onDeathOf}" is local, so nobody knows yet where it will die: make it "world".`);
      if (l.space === "local") say(`${name} starts where another one died, and "local" would bring it back to the emitter: leave out "space".`);
    }
    if (at > duration && !loop)
      say(`${name} starts at ${at} s, but the effect is over after ${duration} s: a longer "duration", or an earlier "at".`);
    if (long !== undefined && (count || loop)) say(`${name}: "long" ends a "rate" early in an effect that ends. Here it does nothing: remove it.`);
    if ("stretch" in draw && draw.stretch && draw.face !== "velocity") say(`${name}: "stretch" goes along the way it flies: add face: "velocity".`);
    if (draw.as === "mesh" && (l.alpha !== undefined || l.alphaOverLife))
      say(`${name} is solid and cannot fade: let it shrink with "sizeOverLife", and remove "alpha" and "alphaOverLife".`);
    if (l.from?.even && (!count || !["sphere", "cone", "ring"].includes(l.from.shape)))
      say(`${name}: "even" shares a circle among a "count", so it needs that, and a ring, a cone or a sphere.`);
    if (draw.as === "ribbon") {
      const chance = (["from", "speed", "angle", "spin"] as const).filter((w) => l[w] !== undefined),
        sway = (["orbit", "wave"] as const).filter((w) => l.move?.[w] !== undefined).map((w) => `move.${w}`);
      if (!rate) say(`${name} is one sheet through all that are born one after another: give its spawn a "rate", 900 for a blade.`);
      if (Array.isArray(l.life) || Array.isArray(l.size)) say(`${name} is one sheet: "life" and "size" are one number each.`);
      if (chance.length || sway.length) say(`${name} is one sheet, and ${[...chance, ...sway].join(", ")} would tear it: remove that.`);
      if (l.space === "local") say(`${name} is what stays behind an edge, and "local" would leave nothing behind: leave out "space".`);
    }
    const { from, draw: other, back, paint, sim, swirl, over, run, seek } = l.extra ?? {};
    if (from === "sweep" && !(e as Effect).extra?.sweep) say(`${name} is born on the sweep, and the effect has none: extra: { sweep: { ... } }.`);
    const own = Object.entries({ [`from: "${from}"`]: from, over, run }).flatMap(([word, v]) => (v === undefined ? [] : [word])); // its own place
    if (own[0] && onDeathOf) say(`${name} starts where "${onDeathOf}" dies, so it cannot have "${own[0]}" too: remove one of the two.`);
    if ((own[0] || seek) && l.space === "local") say(`${name} has "${own[0] ?? "seek"}", and "local" goes with the emitter: leave out "space".`);
    if (from && run) say(`${name}: "run" and "from" both say where it is born: remove one of the two.`);
    if (seek && l.move?.inherit) say(`${name}: "seek" knows where it ends, so the speed of the emitter does nothing: remove "inherit".`);
    if (paint && (!from || from === "target")) say(`${name} takes the paint of the skin, so it must be born there: extra: { from: "skin" }.`);
    if (other?.as === "bolt" && (draw.as !== "trail" || !from))
      say(`${name}: a bolt goes from skin to skin, or from target to target. It needs from: "skin" or "target", and draw: { as: "trail" }.`);
    if (other?.as === "bend" && (draw.as !== "sprite" || !["ring", "soft", "disc"].includes(draw.look)))
      say(`${name}: "bend" needs draw: { as: "sprite" } with the look "ring" (a shock), "soft" (hot air) or "disc" (a lens).`);
    if (other?.as === "gate" && (draw.as !== "sprite" || draw.blend === "add" || !Array.isArray(l.color)))
      say(`${name}: a gate covers what is behind it: draw: { as: "sprite", look: "disc", face: "axis" }, and two colours: [rim, behind it].`);
    if ((other?.as === "cloud" || other?.as === "mark") && (draw.as !== "sprite" || draw.blend === "add"))
      say(
        `${name}: a ${other.as} covers what is behind it: draw: { as: "sprite", look: "smoke" }${other.as === "mark" ? ', and face: "axis"' : ""}.`,
      );
    if (other?.as === "mark" && other.heat && !Array.isArray(l.color)) say(`${name}: with "heat" it needs two colours: color: [soot, glow].`);
    if (other?.as === "beam" && (draw.as !== "trail" || draw.blend !== "add"))
      say(`${name}: a beam is a line of light: draw: { as: "trail", blend: "add" }.`);
    if (other?.as === "cloud" && other.fire && !Array.isArray(l.color)) say(`${name}: with "fire" it needs two colours: color: [smoke, fire].`);
    if (other?.as === "shield" && (draw.as !== "sprite" || draw.blend !== "add"))
      say(`${name}: a shield is light: draw: { as: "sprite", blend: "add" }.`);
    if (sim) {
      const not = [back && "back", swirl && "swirl", other && other.as !== "cloud" && "draw", seek && "seek", l.move?.wave && "move.wave", l.from?.even && "from.even", l.space === "local" && 'space: "local"'].filter(Boolean); // prettier-ignore
      if (not.length)
        say(
          `${name} has a memory (extra.sim: each particle keeps its own place), and ${not.join(", ")} is for those without one: remove it. For curls it has sim.curl.`,
        );
      if (layers.some((c) => c.spawn.onDeathOf === l.name))
        say(`${name} has a memory, so nobody knows today where it will die: nothing can start there.`);
      const all = mostAlive(e as Effect, l) * sim.many;
      if (draw.as === "ribbon" || draw.as === "light") say(`${name} has a memory: draw it as a sprite, a mesh or a trail.`);
      else if (draw.as === "mesh" ? all > MOST : draw.blend !== "add" && (draw.as === "trail" || all > MOST))
        say(
          `${name}: ${all} cannot be put in order, so they must be light: blend: "add". Smoke is a sprite, scrap is a mesh, and ${MOST} are the most.`,
        );
      if (all > MOST_SIM) say(`${name} can have ${all} particles at once. The most with "sim" is ${MOST_SIM}: lower "many", "rate" or "life".`);
    }
    if (draw.as === "ribbon" && l.extra) say(`${name} is one sheet, and no extra works on that: remove it.`);
    if (back && layers.some((c) => c.spawn.onDeathOf === l.name)) say(`${name} runs backwards, so nothing can start where it dies: remove "back".`);
    const most = mostAlive(e as Effect, l);
    if (most > MOST) say(`${name} can have ${most} particles at once. The most is ${MOST}: lower "count", "rate" or "life".`);
  });
  return out;
}
