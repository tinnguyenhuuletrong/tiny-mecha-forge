// What a robot or a creature can do in the arena: his forms, how he stands and goes in each, and what each of his moves does to others.
// Nothing here draws, so a test can ask it (tools/arena.test.ts).
import { bundleOf } from "../src/effects.ts";
import type { Assembly } from "../src/build.ts";
import { formOf } from "../src/clips.ts";
import { type Strike, strikeOf } from "../src/facts.ts";
import { type Clip, clipsOf } from "../src/moves.ts";

/** "" is his own body. Else the name of a form: "tank", "ship", "suitcase". */
export type Form = string;
/** How a move hurts: his great move, a ray of light, shots from his guns, or what he holds. Nothing: it only looks good. */
export type Way = "skill" | "beam" | "shots" | "blow" | undefined;
/**
 * What a great move does to others, and when. His effects say it: nobody writes it down twice.
 * target: those he means. line: who stands in the way of what runs over the floor. ray: whom a beam touches as it goes round. round: all who are near.
 */
export type Blow = { at: number } & (
  | { how: "target" }
  | { how: "line"; takes: number; long: number; wide: number; turn: number }
  | { how: "ray"; takes: number; from: string }
  | { how: "round" }
);

export function fighterOf(a: Assembly) {
  const clips = clipsOf(a),
    bundle = bundleOf(a) ?? { fx: 1 as const, effects: [], cues: [] },
    effects = new Map(bundle.effects.map((e) => [e.name, e])),
    shown = new Set(bundle.cues.map((c) => c.clip)),
    strikes = new Map<string, Strike | null>(),
    first = (...names: string[]) => names.find((n) => clips[n]),
    inForm = (form: Form) => Object.keys(clips).filter((n) => (formOf(clips[n]!) ?? "") === form),
    stand = (form: Form) => form || inForm("").find((n) => clips[n]!.loop)!,
    go = (form: Form) => (form ? first(`${form}-drive`, `${form}-hop`, form)! : first("run", "fly", "walk")!),
    /** The cue of a ray that this move brings, and when the ray goes: it may wait a moment. */
    beam = (clip: string) => {
      for (const c of bundle.cues) {
        const layer = c.clip === clip ? effects.get(c.play)!.layers.find((l) => l.extra?.draw?.as === "beam") : undefined;
        if (layer) return { at: (c.at ?? 0) + (layer.spawn.at ?? 0) };
      }
      return undefined;
    },
    skill = a.mech?.skill,
    /** All that his great move does, one after the other. */
    blows = (clip: string): Blow[] => {
      const out: Blow[] = bundle.cues.flatMap((c) => {
        const e = c.clip === clip && effects.get(c.play);
        if (!e) return [];
        return e.layers.flatMap(({ spawn, life, extra: x }): Blow[] => {
          const at = (c.at ?? 0) + (spawn.at ?? 0),
            most = typeof life === "number" ? life : life[1];
          if (x?.run)
            return [{ at, how: "line", takes: spawn.rate ? Math.min(spawn.long ?? 9, e.duration - (spawn.at ?? 0)) : 0, long: x.run.long, wide: x.run.wide ?? 0, turn: x.run.turn ?? 0 }]; // prettier-ignore
          if (x?.seek || x?.from === "target") return [{ at: at + ((x.seek && !x.back) || (x.over ?? 0) > 1 ? most : 0.1), how: "target" }]; // it has to get there first
          return x?.draw?.as === "beam"
            ? [{ at, how: "ray", takes: most + (spawn.rate ? Math.min(spawn.long ?? 9, e.duration - (spawn.at ?? 0)) : 0), from: c.from! }]
            : [];
        });
      });
      // Many layers are one thing: one blow for each way on the floor, and for what flies, three that the eye can tell apart.
      const lines = out.flatMap((b) => (b.how === "line" ? [b] : [])).sort((x, y) => x.wide - y.wide), // the widest of them wins
        ways = new Map(lines.map((b) => [b.turn, b])),
        rays = new Map(out.flatMap((b) => (b.how === "ray" ? [[b.from, b] as const] : []))),
        flies = out.filter((b) => b.how === "target").sort((x, y) => x.at - y.at).reduce<Blow[]>((l, b) => (l.length < 3 && b.at - (l.at(-1)?.at ?? -9) > 0.15 ? [...l, b] : l), []), // prettier-ignore
        all = [...ways.values(), ...rays.values(), ...flies];
      return (all.length ? all : [{ at: clips[clip]!.hit ?? 0, how: "round" } as const]).toSorted((x, y) => x.at - y.at);
    },
    way = (clip: string): Way =>
      clip === skill?.move ? "skill" : beam(clip) ? "beam" : clips[clip]!.shots?.length ? "shots" : clips[clip]!.strikes ? "blow" : undefined,
    /** All he can do in a form, but for standing, going and the change itself. */
    moves = (form: Form) => inForm(form).filter((n) => !clips[n]!.fold && n !== stand(form) && n !== go(form));
  return {
    clips,
    bundle,
    effects,
    forms: ["", ...new Set(Object.values(clips).flatMap((c: Clip) => formOf(c) ?? []))],
    stand,
    go,
    beam,
    way,
    skill,
    blows,
    moves,
    /** Does it bring effects of his own? */
    shows: (clip: string) => shown.has(clip),
    /** His best in this form: his great move, a ray, then his guns, then what has the most effects. */
    best: (form: Form) =>
      moves(form)
        .filter(way)
        .map(
          (n) =>
            [
              n,
              (way(n) === "skill" ? 200 : 0) + (beam(n) ? 100 : 0) + (way(n) === "shots" ? 50 : 0) + bundle.cues.filter((c) => c.clip === n).length,
            ] as const,
        )
        .sort((x, y) => y[1] - x[1])[0]?.[0],
    /** How far a blow reaches, and how wide. Measured once, when somebody asks. */
    strike(clip: string) {
      if (!strikes.has(clip)) strikes.set(clip, strikeOf(a, clips[clip]!));
      return strikes.get(clip)!;
    },
    /** The changes on the way from one form to another. He stands up in between. */
    change: (from: Form, to: Form) => (from === to ? [] : [from && `from-${from}`, to && `to-${to}`].filter(Boolean)),
  };
}
export type Fighter = ReturnType<typeof fighterOf>;
