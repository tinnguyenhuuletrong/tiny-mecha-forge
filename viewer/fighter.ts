// What a robot or a creature can do in the arena: his forms, how he stands and goes in each, and what each of his moves does to others.
// Nothing here draws, so a test can ask it (tools/arena.test.ts).
import type { HurtEvent, MoveEvent } from "../fx/events.ts";
import { gatherOf } from "../fx/format.ts";
import { bundleOf } from "../src/effects.ts";
import type { Assembly } from "../src/build.ts";
import { formOf } from "../src/clips.ts";
import { ROUND, type Strike, eventsOf, strikeOf } from "../src/facts.ts";
import { type Clip, clipsOf } from "../src/moves.ts";

/** "" is his own body. Else the name of a form: "tank", "ship", "suitcase". */
export type Form = string;
/** How a move hurts: his great move, a ray of light, shots from his guns, or what he holds. Nothing: it only looks good. */
export type Way = "skill" | "beam" | "shots" | "blow" | undefined;
/** The shape of a move on the floor. `there`: round the place where the hand points. Else it starts at him. */
export type Mark =
  | { as: "ring"; long: number; there?: true }
  | { as: "fan"; long: number; from: number; to: number }
  | { as: "strip"; long: number; wide: number; turn: number };
/** How far he slides to somebody to hit him. Metres. */
export const SLIDE = 1.9;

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
        const e = c.clip === clip && effects.get(c.play)!;
        if (e && e.layers.some((l) => l.extra?.draw?.as === "beam")) return { at: (c.at ?? 0) + gatherOf(e) };
      }
      return undefined;
    },
    skill = a.mech?.skill,
    all = new Map<string, MoveEvent[]>(),
    /** All that happens in it: what a game reads from his file. Worked out once, when somebody asks. */
    events = (clip: string): MoveEvent[] => {
      if (!all.has(clip)) all.set(clip, eventsOf(a, clip, clips[clip]!, bundle));
      return all.get(clip)!;
    },
    /** Who is hurt by it, when and where. Without the bullets. */
    hurtsIn = (clip: string): HurtEvent[] => events(clip).filter((h) => h.do === "hurt"),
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
    events,
    /** From here on he may do something else. */
    free: (clip: string): number | undefined => events(clip).find((e) => e.do === "free")?.at,
    hurts: hurtsIn,
    moves,
    /** Does it bring effects of his own? */
    shows: (clip: string) => shown.has(clip),
    /** What the hand sees on the floor before he does it. */
    marks(clip: string): Mark[] {
      const how = way(clip);
      if (how === "blow") {
        const { reach = 1, arc = [-30, 30] } = this.strike(clip) ?? {};
        return [{ as: "fan", long: reach + SLIDE, from: arc[0]!, to: arc[1]! }];
      }
      if (how !== "skill") return how ? [{ as: "strip", long: 11, wide: 0.14, turn: 0 }] : [];
      return hurtsIn(clip).flatMap((b, i, all): Mark[] =>
        b.how === "line"
          ? [{ as: "strip", long: b.long, wide: Math.max(0.5, b.wide), turn: b.turn }]
          : all.findIndex((o) => o.how === b.how) < i
            ? []
            : [b.how === "target" ? { as: "ring", long: 0.9, there: true } : { as: "ring", long: b.how === "ray" ? 5 : ROUND }],
      );
    },
    /** What he does when nobody names a move: a quick shot, else a quick blow. */
    basic(form: Form): string | undefined {
      const quick = (kind: Way) => moves(form).filter((n) => way(n) === kind).sort((x, y) => clips[x]!.time - clips[y]!.time)[0]; // prettier-ignore
      return quick("shots") ?? quick("blow") ?? quick("beam");
    },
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
