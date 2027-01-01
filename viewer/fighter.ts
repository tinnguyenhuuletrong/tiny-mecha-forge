// What a robot or a creature can do in the arena: his forms, how he stands and goes in each, and what each of his moves does to others.
// Nothing here draws, so a test can ask it (tools/arena.test.ts).
import { bundleOf } from "../src/effects.ts";
import type { Assembly } from "../src/build.ts";
import { formOf } from "../src/clips.ts";
import { type Strike, strikeOf } from "../src/facts.ts";
import { type Clip, clipsOf } from "../src/moves.ts";

/** "" is his own body. Else the name of a form: "tank", "ship", "suitcase". */
export type Form = string;
/** How a move hurts: a ray of light, shots from his guns, or what he holds. Nothing: it only looks good. */
export type Way = "beam" | "shots" | "blow" | undefined;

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
    way = (clip: string): Way => (beam(clip) ? "beam" : clips[clip]!.shots?.length ? "shots" : clips[clip]!.strikes ? "blow" : undefined),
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
    moves,
    /** Does it bring effects of his own? */
    shows: (clip: string) => shown.has(clip),
    /** His great moment in this form: a ray before all, then his guns, then what has the most effects. */
    best: (form: Form) =>
      moves(form)
        .filter(way)
        .map((n) => [n, (beam(n) ? 100 : 0) + (way(n) === "shots" ? 50 : 0) + bundle.cues.filter((c) => c.clip === n).length] as const)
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
