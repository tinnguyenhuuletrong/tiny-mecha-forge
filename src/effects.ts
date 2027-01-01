// Which effect plays when, and where: the cues of a robot or a creature, and the file a game reads them from.
//
//   module "ink-cannon"  effects: [{ play: "ink-shot", on: "shot" }]  --+
//   mech "tako"          effects: [{ play: "dust", on: "land" }]      --+--> bundleOf(robot) --> tako.fx.json, tako.fxpack
//   his moves            shoot fires at 0.267 from muzzle_hand_R_0    --+
import { INSTANCE, Player } from "../fx/core.ts";
import type { FxEvent } from "../fx/events.ts";
import { type Bundle, type Effect, check, gatherOf, top } from "../fx/format.ts";
import type { Cue as Told } from "../fx/show.ts";
import { type Assembly, type Colors, STOCK, effectName, modulePalette, placesOf } from "./build.ts";
import { CLIPS, type SharedClip } from "./clips.ts";
import { type Clip, FORM_CLIPS, clipsOf } from "./moves.ts";
import { FPS } from "./pose.ts";
import { muzzleName } from "./skeleton.ts";
import { SLOTS, SLOT_TYPES, isGun } from "./slots.ts";
import type { Cue, Mech, Module, Recipe, SlotName } from "./types.ts";

/** An effect, in which move, when and where. With a `clip` it becomes an event of that move, without one the game starts it. */
export interface GameCue {
  play: string;
  /** shot, swing, land, move: the clip says when. always: from the start. hit, break: the game says when and where. */
  on: "shot" | "swing" | "land" | "move" | "always" | "hit" | "break";
  clip?: string;
  /** Seconds in that clip. */
  at?: number;
  /** A shot that gathers first: so many seconds after `at` the gun fires, and its ray goes. */
  gather?: number;
  /** Stop it here, or when the clip is left. Without it, it ends by itself. */
  until?: number;
  /** The node it plays at. */
  from?: string;
  /** hit and break: which weapon or piece. */
  slot?: string;
  size?: number;
}
export type Played = Bundle & { cues: GameCue[] };
/** Up, not near: a flame that goes on for the whole round must not go out a moment before its end. */
const up = (t: number) => Math.ceil(t * 1000 - 1e-6) / 1000;
/** The cues of one move, as a game gets them: on the animation. */
export const fxEvents = (cues: readonly GameCue[], move: string): FxEvent[] =>
  cues.flatMap(({ play, on, clip, at = 0, until, from, size, gather = 0 }) =>
    clip === move && from
      ? [{ at: +at.toFixed(3), do: "fx", play, from, ...(until !== undefined && { until: up(until) }), ...(size && { size }), ...(on === "shot" && { gather }) }] // prettier-ignore
      : [],
  );
/** Those that no move brings: on the top node of the model. */
export const told = (cues: readonly GameCue[]): Told[] => cues.filter((c) => !c.clip).map((c) => c as Told);

type Owner = Pick<Mech, "palette" | "theme">;
/** The recipe in the colours of who plays it: "@main" becomes the hex of his paint. */
export function dress({ title: _, concept: __, ...recipe }: Recipe, mech: Owner = STOCK, accent?: string): Effect {
  const own = modulePalette({ palette: { main: "@main", second: "@second", accent: "@accent" } }, mech),
    paint = (v: unknown) => {
      if (typeof v !== "string" || v[0] !== "@") return v;
      return (v === "@accent" && accent) || (own[v.slice(1)]?.color ?? v);
    },
    text = JSON.stringify(recipe, (_, v) => paint(v)),
    effect = JSON.parse(text) as Omit<Effect, "fx">;
  return { fx: 1, ...effect, name: dyed(effect.name, accent) };
}
/** The same effect in another colour is another effect for the game. */
const dyed = (name: string, accent?: string) => (accent ? `${name}-${accent.slice(1)}` : name);
const sooner = (at: number, gather: number) => +Math.max(0, at - gather).toFixed(3);
const sized = ({ size = 1 }: Cue) => (size === 1 ? {} : { size });
/** What a game does not have to look for in a move: "chop@hit" is when the blow lands, or the first shot flies. */
const MOMENTS: Record<string, (c: Clip) => readonly [at?: number, until?: number]> = {
  hit: (c) => [c.hit ?? c.shots?.[0]?.at],
  leap: (c) => [c.leap ?? c.fold?.[0]],
  land: (c) => [c.land ?? c.fold?.[1]],
  swing: (c) => (c.danger ? [+(c.danger[0] - 1 / FPS).toFixed(3), c.danger[1]] : []), // a blade goes most of its way in the picture before it hurts
};
/** A move by its name, before anybody plays it. A change of form always has a leap and a landing. */
const MOVES: Record<string, object> = {
  ...CLIPS,
  ...Object.fromEntries(
    Object.entries(FORM_CLIPS).flatMap(([form, own]) => [[`to-${form}`, { fold: 1 }], [`from-${form}`, { fold: 1 }], ...Object.entries(own)]),
  ),
};
/** What a move must have for that moment. */
const HAS: Record<string, readonly string[]> = {
  hit: ["hit", "shots", "fire"],
  leap: ["leap", "fold"],
  land: ["land", "fold"],
  swing: ["danger", "hit"],
};
/** The moves in which a cue plays, when it starts there, and when it stops if it goes on and on. */
const runs = (on: Cue["on"], slot: SlotName | undefined, clips: Record<string, Clip>, twice = false): [string, number, number?][] => {
  const form = slot && SLOT_TYPES[SLOTS[slot].type].form;
  return Object.entries(clips).flatMap(([name, c]): [string, number, number?][] => {
    if (on === "swing" || on === "land") {
      const [at, until] = (on === "swing" ? !slot || !c.strikes?.includes(slot) : name === "to-ship") ? [] : MOMENTS[on]!(c); // a ship stays in the air
      return at === undefined ? [] : [[name, at, until]];
    }
    if (on === "always") return form && c.group === form && !c.fold ? [[name, 0, c.time]] : []; // it is hidden on the robot
    if (!Array.isArray(on) || (form && (c.group !== form || (twice && c.fold)))) return []; // the gun of a ship is hidden while he is a robot
    return (on as readonly string[]).flatMap((said): [string, number, number?][] => {
      const [move, moment] = said.split("@"),
        [at, until] = moment ? (MOMENTS[moment]?.(c) ?? []) : [0, c.time];
      return move === name && at !== undefined ? [[name, at, until]] : [];
    });
  });
};
/** What plays when a piece breaks off, until the mech has its own. */
export const SCRAP = "scrap";
/** What a gun shows until it has its own: a kick out of which nothing comes looks broken. */
export const FLASH = "muzzle";
const cuesOf = (m: Module, effects: Record<string, Recipe>): readonly Cue[] => [
  ...(m.effects ?? []),
  ...(m.muzzles?.length && effects[FLASH] && !m.effects?.some((c) => c.on === "shot") ? [{ play: FLASH, on: "shot", size: 0.7 } as const] : []),
];
/** All that a game needs: the effects of this robot, dressed, and when each plays. Null: he has none. */
export function bundleOf(a: Assembly): Played | null {
  const body = a.mech ?? a.creature,
    big = a.creature?.size ?? 1, // a giant has giant fire. A break is as big as its piece, and the game knows that
    cues: GameCue[] = [],
    clips = clipsOf(a),
    /** The shot is when the ray goes. What gathers first starts sooner. */
    fired = (c: Cue, at: number) => {
      const gather = gatherOf(recipeOf(a.effects, c.play)[0] ?? { layers: [] });
      return gather ? { at: sooner(at, gather), gather } : { at };
    },
    add = (own: readonly Cue[] | undefined, slot?: SlotName, colors?: Colors, twice?: boolean) => {
      const list = own?.map((c) => dye(big === 1 || c.on === "break" ? c : { ...c, size: +((c.size ?? 1) * big).toFixed(3) }, colors));
      for (const c of list ?? []) {
        if (c.on === "hit" || c.on === "break") cues.push({ play: c.play, on: c.on, ...(slot && { slot }), ...sized(c) });
        if (c.on === "shot" && !c.at)
          for (const [clip, { shots = [] }] of Object.entries(clips))
            for (const s of shots)
              if (slot && s.from.startsWith(muzzleName(slot, 0).slice(0, -1)))
                cues.push({ play: c.play, on: "shot", clip, ...fired(c, s.at), from: s.from, ...sized(c) });
      }
      placesOf(list).forEach((c, i) => {
        const from = effectName(slot ?? "body", i),
          rest = { play: c.play, on: Array.isArray(c.on) ? ("move" as const) : (c.on as GameCue["on"]), from, ...sized(c) };
        if (c.on === "shot") {
          for (const [clip, { shots = [] }] of Object.entries(clips))
            for (const at of new Set(shots.filter((s) => slot && s.from.startsWith(muzzleName(slot, 0).slice(0, -1))).map((s) => s.at))) cues.push({ ...rest, clip, ...fired(c, at) }); // prettier-ignore
        } else if (c.on === "always" && !(slot && SLOT_TYPES[SLOTS[slot].type].form)) cues.push(rest);
        else {
          const goesOn = recipeOf(a.effects, c.play)[0]?.loop,
            blow = (clip: string, at: number) => (Array.isArray(c.on) && c.on.includes(`${clip}@hit`) && at ? fired(c, at).at : at);
          for (const [clip, at, until] of runs(c.on, slot, clips, twice))
            cues.push({ ...rest, clip, at: blow(clip, at), ...(goesOn && until && { until }) });
        }
      });
    };
  // The sword that is also the gun of the ship: while he changes, it is the one in his hand.
  for (const c of a.chunks) if (c.module) add(cuesOf(c.module, a.effects), c.slot as SlotName, c.palette, a.chunks.some((o) => o !== c && o.module === c.module && !SLOT_TYPES[SLOTS[o.slot as SlotName].type].form)); // prettier-ignore
  add(body?.effects);
  // Something flies when a piece breaks off, on everybody.
  if (a.effects[SCRAP] && !body?.effects?.some((c) => c.on === "break")) add([{ play: SCRAP, on: "break" }]);
  return made(cues, a.effects, body);
}
/** The same for a weapon by itself: the game knows when it fires. */
export function bundleOfModule(m: Module, effects: Record<string, Recipe>, mech?: Owner): Played | null {
  const colors = modulePalette(m, mech ?? STOCK),
    own = cuesOf(m, effects).map((c) => dye(c, colors)),
    gathers = (c: Cue) => {
      const gather = gatherOf(recipeOf(effects, c.play)[0] ?? { layers: [] });
      return gather ? { gather } : {};
    },
    on = (c: Cue): GameCue["on"] => (Array.isArray(c.on) ? "move" : (c.on as GameCue["on"]));
  return made(
    [
      ...own.flatMap((c): GameCue[] => {
        if (c.on === "hit" || c.on === "break") return [{ play: c.play, on: c.on, ...sized(c) }];
        return c.on === "shot" && !c.at
          ? (m.muzzles ?? []).map((_, i) => ({ play: c.play, on: "shot", from: `muzzle_${i}`, ...gathers(c), ...sized(c) }))
          : [];
      }),
      ...placesOf(own).map((c, i): GameCue => ({ play: c.play, on: on(c), from: `fx_${i}`, ...sized(c) })),
    ],
    effects,
    mech,
  );
}
const dye = (c: Cue, colors?: Colors): Cue => (c.color && colors?.[c.color] ? { ...c, play: dyed(c.play, colors[c.color]!.color) } : c);
/** The recipe of a name in a cue, and the colour in it: streak-ff6a3c. */
export const recipeOf = (effects: Record<string, Recipe>, n: string): [recipe?: Recipe, accent?: string] => {
  const [, name = n, hex] = effects[n] ? [] : (/^(.*)-([0-9a-f]{6})$/i.exec(n) ?? []);
  return [effects[name], hex && `#${hex}`];
};
const made = (cues: GameCue[], effects: Record<string, Recipe>, mech?: Owner): Played | null =>
  cues.length
    ? {
        fx: 1,
        effects: [...new Set(cues.map((c) => c.play))].sort().flatMap((n) => {
          const [recipe, accent] = recipeOf(effects, n);
          return recipe ? [dress(recipe, mech, accent)] : [];
        }),
        cues,
      }
    : null;

/** Guns that have only the plain flash, each with the moves that fire it. */
export function plainGuns(a: Assembly): string[] {
  const guns = new Map<string, Set<string>>();
  for (const [clip, { shots = [] }] of Object.entries(clipsOf(a)))
    for (const s of shots) {
      const gun = a.chunks.find((c) => c.module && s.from.startsWith(muzzleName(c.slot as SlotName, 0).slice(0, -1)));
      if (gun && gun.module!.effects?.every((c) => c.on !== "shot") !== false) guns.set(gun.from, (guns.get(gun.from) ?? new Set()).add(clip));
    }
  return [...guns].map(([gun, clips]) => `${gun} (${[...clips].join(", ")})`);
}
/** What plays from the start of a move and is over before its shot or its blow: for a moment nothing happens, and the two look like strangers. */
export function gaps(a: Assembly, bundle: Played): string[] {
  const clips = clipsOf(a),
    long = new Map<string, number>();
  return bundle.cues.flatMap(({ play, clip, on, at, until }, i) => {
    const hit = clips[clip ?? ""]?.hit;
    if (on !== "move" || at !== 0 || until !== undefined || !hit || bundle.cues.findIndex((c) => c.play === play && c.clip === clip) < i) return [];
    if (!long.has(play))
      long.set(play, validateEffect({ title: "-", concept: "-", ...bundle.effects.find((e) => e.name === play)! }).report?.seconds as number);
    const end = long.get(play)!;
    return end < hit - 0.08 ? [`${play} is over at ${end} s in "${clip}", and that hits at ${hit} s`] : [];
  });
}
/** One cue of each kind, in the move that shows it best: for a picture, and for the list of `inspect`. */
export function toShow(bundle: Played): { cue: GameCue; in: string[]; from: string[] }[] {
  const BEST = ["shoot", "slash", "run", "boost", "to-ship", "to-tank", "ship", "tank"],
    plays = (clip?: string) => new Set(bundle.cues.filter((c) => c.clip === clip).map((c) => c.play)).size,
    // Where the fewest others play too. Then the move that everybody knows.
    rank = (c: GameCue) => plays(c.clip) * 100 + (BEST.indexOf(c.clip ?? "") + 1 || 99) + (c.at ?? 0) / 100,
    groups = new Map<string, GameCue[]>();
  for (const c of bundle.cues) {
    // Each cue of a body is one: a fall and a hop may play the same, at two places. But not the two nozzles of a pair.
    const pair = (o: GameCue) => c.on === "move" && o.play === c.play && o.clip === c.clip && o.at === c.at && o.size === c.size,
      from = c.on === "move" ? bundle.cues.find(pair)!.from : c.from?.replace(/_\d+$/, "").replace(/_[LR]$/, ""), // and not the two sides
      key = [c.play, c.on, from].join();
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  return [...groups.values()].map((all) => ({
    cue: all.reduce((a, b) => (rank(b) < rank(a) ? b : a)),
    in: [...new Set(all.flatMap((c) => c.clip ?? []))].map((clip) => {
      const at = [...new Set(all.flatMap((c) => (c.clip === clip && c.at ? +c.at.toFixed(2) : [])))].sort((x, y) => x - y);
      return clip + (at.length ? ` ${at.join(" ")} s` : "");
    }),
    from: [...new Set(all.flatMap((c) => c.from ?? c.slot ?? []))],
  }));
}

// ---- The check ----
const ONS = ["shot", "swing", "land", "always", "hit", "break"];
/** What is wrong with a list of cues. `effects`: those that exist; left out, the names are not looked up. */
export function cueFaults(
  list: unknown,
  owner: Pick<Module, "muzzles" | "palette" | "hold" | "fits"> | null,
  effects?: Record<string, Recipe>,
  /** Of a creature: its own moves, and its bones. */
  creature?: { moves: Record<string, object>; bones: readonly string[] },
): string[] {
  if (list === undefined) return [];
  if (!Array.isArray(list)) return ['"effects" must be a list, such as [{ play: "muzzle", on: "shot" }].'];
  const vec = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every((n) => Number.isFinite(n)),
    out: string[] = [],
    all = creature?.moves ?? MOVES;
  for (const [i, c] of (list as (Cue & { bone?: string })[]).entries()) {
    const id = `effects[${i}] ("${c?.play}")`,
      say = (s: string) => out.push(`${id}: ${s}`),
      known = ["play", "on", "at", "toward", "mirror", "size", owner ? "color" : "bone"];
    for (const k of Object.keys(c ?? {})) if (!known.includes(k)) say(`it has no "${k}". It knows ${known.join(", ")}.`);
    if (typeof c?.play !== "string") {
      say('"play" is the name of a file in effects/.');
      continue;
    }
    const effect = effects?.[c.play];
    if (effects && !effect) {
      say(
        `there is no effects/${c.play}.ts yet. Make it: bun run new effect ${c.play}. Or take one of the ${Object.keys(effects).length} that are there: ls effects`,
      );
      continue;
    }
    const moves = Array.isArray(c.on),
      goesOn = moves || c.on === "always" || c.on === "swing";
    if (moves) {
      const said = (c.on as readonly string[]).map((m) => m.split("@")),
        wrong = said.map(([m]) => m!).filter((m) => !(m in all));
      for (const [move, moment] of said) {
        if (moment === undefined || !(move! in all)) continue;
        const own = Object.keys(HAS).filter((k) => HAS[k]!.some((h) => h in all[move!]!));
        if (!own.includes(moment))
          say(`"${move}" has no "@${moment}". ${own.length ? `It has @${own.join(", @")}` : "It has no such moment: write the move alone"}.`); // prettier-ignore
        else if (effect?.loop && moment !== "swing") say(`it would never end: effects/${c.play}.ts has loop: true, and "@${moment}" is one moment.`);
      }
      if (wrong.length)
        say(`there is no move "${wrong.join('", "')}". ${creature ? `It has ${Object.keys(all).join(", ")}` : "They are in docs/guides/moves.md"}.`);
    } else if (!ONS.includes(c.on as string)) say(`"on" is one of ${ONS.join(", ")}, or a list of moves.`);
    if (c.at !== undefined && !vec(c.at)) say('"at" must be [x, y, z] in u.');
    if (c.toward !== undefined && (!vec(c.toward) || !c.toward.some(Boolean))) say('"toward" must be [x, y, z], and not all 0.');
    if (c.size !== undefined && !(c.size > 0)) say('"size" must be above 0.');
    if (c.color !== undefined && owner && !(c.color in (owner.palette ?? {})))
      say(`"color" is a key of its own palette: ${Object.keys(owner.palette ?? {}).join(", ")}.`);
    if (goesOn && !c.at && owner)
      say(`it needs "at": the place in u where it comes out${c.on === "swing" ? ", such as the middle of the edge" : ""}.`);
    // A gun without a muzzle gets a better line from the checker: it has measured where the muzzle should be.
    if (c.on === "shot" && owner && !isGun(owner) && !c.at && !owner.muzzles?.length)
      say('"shot" plays at a muzzle, and this module has none: muzzles: [[x, y, z]].');
    if ((c.on === "shot" || c.on === "swing") && !owner)
      say(
        creature
          ? `"${c.on}" is for a weapon. A creature plays in its moves, such as on: ["${Object.entries(all).find(([, m]) => "danger" in m)?.[0] ?? Object.keys(all)[0]}@swing"].`
          : `"${c.on}" is for a weapon: write it in its module. A body plays in moves: on: ${c.on === "shot" ? '["shoot", "burst"]' : '["slash", "chop"]'}.`,
      );
    if (creature && c.bone !== undefined && !creature.bones.includes(c.bone))
      say(`there is no bone "${c.bone}". It has ${creature.bones.join(", ")}.`);
    if (c.on === "land" && owner) say('"land" is for a body: write it in the mech.');
    if (effect && Array.isArray(effect.layers)) {
      // The ray goes at the shot, so what gathers needs time before it. And what flies must not come after the kick.
      const gather = gatherOf(effect),
        firsts = Object.entries(all as Record<string, Partial<SharedClip>>).flatMap(([n, m]): [string, number][] => {
          const at = m.shots?.[0] ?? m.hit;
          return at && (c.on === "shot" ? m.shots && owner?.hold && m.needs?.includes(owner.hold) : moves && c.on.includes(`${n}@hit`))
            ? [[n, at]]
            : [];
        }),
        [move, at = Infinity] = firsts.sort((x, y) => x[1] - y[1])[0] ?? [],
        flies = effect.layers.filter((l) => l.draw.as !== "light" && !l.extra?.back && !l.spawn.onDeathOf && top(l.speed ?? 0) >= 5),
        late = Math.min(...flies.map((l) => l.spawn.at ?? 0));
      if (gather > at)
        say(`its ray waits ${gather} s, and "${move}" fires at ${at} s already. Let it gather for ${at} s at most: spawn.at of the ray.`);
      if (c.on === "shot" && !gather && flies.length && late > 0.1 && !effect.layers.some((l) => l.extra?.draw?.as === "beam"))
        say(`what flies out comes ${late} s after the shot, when the gun has kicked already. Let it start at 0. Only a ray may gather first.`);
    }
    if (effect && c.on === "always" && !effect.loop) say(`it goes on and on, so effects/${c.play}.ts needs loop: true.`);
    if (effect?.loop && !goesOn) say(`it would never end: effects/${c.play}.ts has loop: true, and "${String(c.on)}" is one moment.`);
  }
  return out;
}
/** Is the recipe right, and what does it cost? Measured by playing it. */
export function validateEffect(r: Recipe): { errors: string[]; hints: string[]; report: Record<string, unknown> | null } {
  const e = dress(r),
    errors = check(e),
    hints: string[] = [];
  if (new TextEncoder().encode(r.name ?? "").length > 24)
    errors.push('"name" is too long: 24 letters is the most, so that a colour still fits behind it.');
  if (!r.title || !r.concept) errors.push('It needs a "title" and a "concept": one sentence, what is it made of, and what should a player feel?');
  if (errors.length)
    return {
      errors: errors.map((s) => s.replace(/ is "@(\w+)"/, ' is "@$1": the colours of a mech are @main, @second and @accent')),
      hints,
      report: null,
    };
  const p = new Player(1),
    long = e.loop ? 4 : 30,
    play = p.play(e, { pos: [0, 0, 0], rot: [0, 0, 0, 1] }, 1);
  let most = 0,
    cover = 0,
    reach = 0,
    seconds = 0,
    bright = 0;
  const lived = new Set<string>(),
    seen = new Set<string>();
  for (let t = 0; t < long; t += 1 / 60) {
    let n = 0,
      area = 0;
    for (const b of p.batches) {
      const { data, count } = p.instances(b),
        lamp = b.layer.draw.as === "light";
      if (count) lived.add(b.layer.name);
      if (!lamp) n += count;
      for (let i = 0; i < count; i++) {
        const d = data.subarray(i * INSTANCE);
        if (d[7]! < 0.02 || d[3]! < 0.002) continue;
        seen.add(b.layer.name);
        if (lamp) continue;
        reach = Math.max(reach, Math.hypot(d[0]!, d[1]!, d[2]!) + d[3]!);
        if (b.layer.draw.as === "sprite") area += 4 * d[3]! ** 2;
        if ((b.layer.glow ?? 1) > 2) bright = Math.max(bright, d[3]!);
      }
    }
    most = Math.max(most, n);
    cover = Math.max(cover, area);
    if (n) seconds = t;
    else if (t > e.duration + 0.1) break;
    p.step(1 / 60);
  }
  play.stop();
  for (const name of lived) if (!seen.has(name)) errors.push(`Layer "${name}" is never seen: its alpha or its size is 0 all its life.`);
  if (e.layers.every((l) => l.extra?.only))
    errors.push(
      'Every layer has extra.only, so an engine without the experiments shows nothing at all. Give one layer a plain way: leave out its "only".',
    );
  if (seconds > 4 && !e.loop) hints.push(`It lasts ${seconds.toFixed(1)} s. Smoke that stays hides the next blow: 1 to 2 s is enough.`);
  if (most > 300)
    hints.push(
      `${most} particles at once${e.loop ? ", if it goes on. In a swing it is over soon, and there are fewer" : ""}. Good for his big moment: a special, a victory, the end of a boss. What plays all day stays under 100.`,
    );
  if (cover > 60)
    hints.push(
      `Its pictures cover ${cover.toFixed(0)} m2, one over the other, and each layer costs time. Fewer and smaller ones, or a shorter life.`,
    );
  if (!e.loop && bright > 0.3 && !e.layers.some((l) => l.draw.as === "light"))
    // a big flash. Sparks and small flames light nothing
    hints.push('It is bright, but it lights nothing. A layer { draw: { as: "light" } } makes the armour next to it shine.');
  return {
    errors,
    hints,
    report: { layers: e.layers.length, seconds: +seconds.toFixed(2), most, reach: +reach.toFixed(2), cover: +cover.toFixed(1), loop: !!e.loop },
  };
}
