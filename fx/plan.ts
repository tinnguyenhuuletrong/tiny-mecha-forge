// The order of a whole picture: which steps there are, which of them run now, and which share a pass. No graphics API in here.
//
//   simulate > sort > shadow > opaque > decal > sky > half > transparent > bend > bloom > final > ui
//
// The order is the one that Godot, Unity and Unreal have in common: docs/reference/render-order.md. A step that nobody uses is
// not there at all. Two neighbours that draw into the same picture become one pass: that saves the most on a phone.

/** Where a step draws. "none": a compute step. */
export type Target = "none" | "shadow" | "scene" | "half" | "bend" | "bloom" | "screen";
export const STEPS = {
  /** Compute: who is alive, and where. */
  simulate: { target: "none", depth: "none" },
  /** Compute: smoke from far to near. */
  sort: { target: "none", depth: "none" },
  /** The depth as the sun sees it. */
  shadow: { target: "shadow", depth: "write" },
  opaque: { target: "scene", depth: "write" },
  /** Flat things on the ground: tracks, burns. */
  decal: { target: "scene", depth: "test" },
  /** After the solid things, so it costs only where you see it. */
  sky: { target: "scene", depth: "test" },
  /** Smoke with a quarter of the pixels. It is laid over the scene at the start of "transparent". */
  half: { target: "half", depth: "read" },
  transparent: { target: "scene", depth: "test" },
  /** An experiment, fx/extra: how far hot air and shocks move what is behind them. "final" reads it. */
  bend: { target: "bend", depth: "read" },
  bloom: { target: "bloom", depth: "none" },
  /** Bloom, tone, colours: from light to a picture for the screen. */
  final: { target: "screen", depth: "none" },
  ui: { target: "screen", depth: "none" },
} as const satisfies Record<string, { target: Target; depth: "none" | "write" | "test" | "read" }>;
export type Step = keyof typeof STEPS;

/** What a slow computer can do without. */
export interface Quality {
  /** Smoke fades where it meets the ground. It needs the depth of the scene, so a pass of its own. */
  soft: boolean;
  /** Smoke from far to near. */
  sort: boolean;
  /** Smoke with a quarter of the pixels. */
  half: boolean;
  /** Hot air and shocks move what is behind them. */
  bend: boolean;
  bloom: boolean;
  /** How many lamps the effects may have. The brightest stay. */
  lights: number;
  /** 0 to 1: this share of the particles, in layers with many of them. */
  share: number;
}
export const QUALITY = {
  high: { soft: true, sort: true, half: false, bend: true, bloom: true, lights: 8, share: 1 },
  medium: { soft: true, sort: true, half: true, bend: true, bloom: true, lights: 4, share: 0.75 },
  low: { soft: false, sort: false, half: false, bend: false, bloom: false, lights: 1, share: 0.5 },
} as const satisfies Record<string, Quality>;

export interface Pass {
  steps: Step[];
  target: Target;
  /** The first pass into a picture clears it. */
  clear: boolean;
  depth: "none" | "write" | "read";
  /** Somebody needs the depth after this pass. If not, a phone never writes it to memory. */
  keepDepth: boolean;
}
/** `used`: the steps that have something to do in this picture. `keep`: the next picture looks at the depth of this one. */
export function plan(used: Iterable<Step>, quality: Pick<Quality, "soft" | "sort" | "half" | "bend" | "bloom">, keep = false): Pass[] {
  const has = new Set(used),
    steps = (Object.keys(STEPS) as Step[]).filter(
      (s) =>
        has.has(s) &&
        (s !== "sort" || quality.sort) &&
        (s !== "half" || quality.half) &&
        (s !== "bend" || quality.bend) &&
        (s !== "bloom" || quality.bloom),
    ),
    /** It looks at the depth as a picture, so nobody may write there. */
    reads = (s: Step) => s === "half" || s === "bend" || (s === "transparent" && (quality.soft || steps.includes("half"))),
    out: Pass[] = [];
  for (const s of steps) {
    const { target, depth } = STEPS[s],
      last = out.at(-1),
      way = reads(s) ? "read" : depth === "none" ? "none" : "write";
    if (last && last.target === target && last.depth === way) last.steps.push(s);
    else out.push({ steps: [s], target, clear: target !== "none" && !out.some((p) => p.target === target), depth: way, keepDepth: false });
  }
  // "scene", "half" and "bend" look at the same depth; the shadow has its own, and "opaque" always reads it.
  for (const [i, p] of out.entries())
    p.keepDepth = p.target === "shadow" || (p.target === "scene" && (keep || out.slice(i + 1).some((q) => q.depth === "read")));
  return out;
}

/** Bytes for each pixel of the screen: 16 bits a colour in the scene, a quarter of the pixels in "half" and "bend", a sixteenth in "bloom". */
const COLOR: Record<Target, number> = { none: 0, shadow: 0, scene: 8, half: 2, bend: 2, bloom: 0.5, screen: 4 },
  DEPTH = 4;
/** What a phone copies between its chip and its memory for each pixel, to begin and to end these passes. That is what a pass costs there.
 * Not in it: textures that shaders read, the shadow map, and what the phone saves by packing. */
export const traffic = (passes: Pass[]): number =>
  passes.reduce((sum, p) => {
    const depth = p.target === "scene" ? (p.depth === "read" ? DEPTH : 0) + (p.keepDepth ? DEPTH : 0) : 0;
    return sum + COLOR[p.target] * (p.clear ? 1 : 2) + depth;
  }, 0);
