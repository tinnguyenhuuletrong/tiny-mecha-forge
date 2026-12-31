// The experiments on the graphics chip: more shader texts and pipelines, put beside the plain ones.
//
//   new FxRenderer(device, color, depth, { code: { ...CODE, ...EXTRA_CODE }, pipelines: { ...PIPELINES, ...EXTRA_PIPELINES } })
//   withExtra(player, new Queue(player))
//
// Each plain pipeline is there once more for the layers with an extra: the plain layers do not pay for what they do not use.
import { type Command, PIPELINES, type Shape, type Source, cook } from "../frame.ts";
import type { Batch } from "../core.ts";
import compute from "../compute.wgsl" with { type: "text" };
import draw from "../draw.wgsl" with { type: "text" };
import motion from "../motion.wgsl" with { type: "text" };
import extraDraw from "./draw.wgsl" with { type: "text" };
import extraMotion from "./motion.wgsl" with { type: "text" };

const changed = (text: string, from: string, to: string) => {
    if (!text.includes(from)) throw new Error(`fx/motion.wgsl has no "${from}" any more, and fx/extra/gpu.ts builds on it.`);
    return text.replace(from, to);
  },
  both =
    [
      [
        "  sizeOver: array<vec4f, 8>,",
        "  sizeOver: array<vec4f, 8>,\n  back: f32, paint: f32, swirl: f32, wide: f32,\n  drift: f32, push: f32, spareA: f32, spareB: f32,",
      ],
      ["fn motion(", "fn plainMotion("],
      ["fn look(", "fn plainLook("],
    ].reduce((text, [from, to]) => changed(text, from!, to!), motion) + extraMotion;
export const EXTRA_CODE = { extraCompute: both + compute, extraDraw: both + draw + extraDraw };
const name = (plain: string) => `extra-${plain}`;
export const EXTRA_PIPELINES: Record<string, Shape> = {
  ...Object.fromEntries(
    Object.entries(PIPELINES as Record<string, Shape>)
      .filter(([n]) => n !== "combine" && n !== "ribbon")
      .map(([n, p]) => [name(n), { ...p, file: p.file === "compute" ? "extraCompute" : "extraDraw" }]),
  ),
  bolt: { ...PIPELINES.trail, file: "extraDraw", entry: "bolt", pixel: "trailPixel" },
  bend: { ...PIPELINES.half, stage: "bend", file: "extraDraw", entry: "bend" },
};
/** The frame, with the right pipeline for each layer that has an extra. What bends is a stage of its own, the last one. */
export function withExtra(player: { readonly batches: readonly Batch[] }, source: Source): Source {
  const cooked = cook(source, (c): Command => {
    const b = player.batches[c.batch];
    if (!b?.part || c.pipeline === "combine") return c;
    const as = c.op === "draw" ? b.layer.extra?.draw?.as : undefined;
    return as === "bend" ? { ...c, pipeline: "bend", stage: "bend" } : { ...c, pipeline: as ?? name(c.pipeline!) };
  });
  return {
    frame(camera, quality) {
      const list = cooked.frame(camera, quality),
        bends = (c: Command) => c.stage === "bend";
      return list.some(bends) ? [...list.filter((c) => !bends(c)), ...(quality.bend ? list.filter(bends) : [])] : list;
    },
  };
}
