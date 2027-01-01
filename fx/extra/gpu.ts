// The experiments on the graphics chip: more shader texts and pipelines, put beside the plain ones.
//
//   new FxRenderer(device, color, depth, { code: { ...CODE, ...EXTRA_CODE }, pipelines: { ...PIPELINES, ...EXTRA_PIPELINES } })
//   withExtra(player, new Queue(player))
//
// Each plain pipeline is there once more for the layers with an extra: the plain layers do not pay for what they do not use.
import { type Camera, type Command, PIPELINES, type Shape, type Source } from "../frame.ts";
import { type Batch, type Player, RECORD } from "../core.ts";
import type { Vec3 } from "../format.ts";
import compute from "../compute.wgsl" with { type: "text" };
import draw from "../draw.wgsl" with { type: "text" };
import motion from "../motion.wgsl" with { type: "text" };
import { Air, BALLS } from "./air.ts";
import { MANY } from "./core.ts";
import { BOXES, type Solid, nearest } from "./solids.ts";
import extraDraw from "./draw.wgsl" with { type: "text" };
import extraMotion from "./motion.wgsl" with { type: "text" };
import sim from "./sim.wgsl" with { type: "text" };
import volume from "./volume.wgsl" with { type: "text" };

const changed = (text: string, from: string, to: string) => {
    if (!text.includes(from)) throw new Error(`fx/motion.wgsl has no "${from}" any more, and fx/extra/gpu.ts builds on it.`);
    return text.replace(from, to);
  },
  both =
    [
      [
        "pixel: f32, soft: f32,",
        "pixel: f32, soft: f32,\n  was: mat4x4f, wasEye: vec3f, then: i32, wasRight: vec3f, spareC: f32, wasUp: vec3f, spareD: f32, wasAhead: vec3f, spareE: f32, balls: array<vec4f, 64>, boxes: array<vec4f, 48>,",
      ],
      [
        "  sizeOver: array<vec4f, 8>,",
        `  sizeOver: array<vec4f, 8>,
  back: f32, paint: f32, swirl: f32, wide: f32,
  drift: f32, push: f32, seek: f32, spareB: f32,
  many: f32, bounce: f32, grip: f32, spread: f32,
  curl: f32, curlWide: f32, curlDrift: f32, pull: f32,
  turns: f32, hole: f32, fire: f32, cells: f32,
  air: f32, heat: f32, body: f32, blow: f32,`,
      ],
      ["fn motion(", "fn plainMotion("],
      ["fn look(", "fn plainLook("],
    ].reduce((text, [from, to]) => changed(text, from!, to!), motion) + extraMotion;
export const EXTRA_CODE = { extraCompute: both + compute, extraDraw: both + draw + extraDraw + volume, sim: both + sim };
const name = (plain: string) => `extra-${plain}`,
  /** It looks for itself what is in front of it, so a cloud can be round somebody. */
  round: Shape = { ...PIPELINES.sprite, file: "extraDraw", entry: "ball", depth: "off" };
export const EXTRA_PIPELINES: Record<string, Shape> = {
  ...Object.fromEntries(
    Object.entries(PIPELINES as Record<string, Shape>)
      .filter(([n]) => n !== "combine" && n !== "ribbon")
      .map(([n, p]) => [name(n), { ...p, file: p.file === "compute" ? "extraCompute" : "extraDraw" }]),
  ),
  bolt: { ...PIPELINES.trail, file: "extraDraw", entry: "bolt", pixel: "trailPixel" },
  bend: { ...PIPELINES.half, stage: "bend", file: "extraDraw", entry: "bend" },
  cloud: { ...round, pixel: "cloudPixel" },
  halfCloud: { ...PIPELINES.half, file: "extraDraw", entry: "ball", pixel: "cloudPixel" },
  shield: { ...round, pixel: "shieldPixel" },
  gate: { ...round, pixel: "gatePixel" },
  mark: { ...round, pixel: "markPixel" },
  beam: { ...PIPELINES.trail, file: "extraDraw", entry: "beam" },
  sim: { stage: "simulate", file: "sim", entry: "sim", reads: "scene", memory: true },
  simTrail: { ...PIPELINES.trail, file: "extraDraw", entry: "simTrail", pixel: "trailPixel" },
};
/** Which pipeline draws it. */
function drawn({ layer: { extra, draw } }: Batch, c: Command, soft: boolean): Pick<Command, "pipeline" | "stage"> {
  const as = extra?.draw?.as,
    { stage } = c;
  if (as === "bend") return { pipeline: "bend", stage: "bend" };
  if ((as === "cloud" || as === "shield" || as === "mark" || as === "gate") && !soft) return { pipeline: name(c.pipeline!), stage }; // without the depth: the plain way
  if (as === "mark" || as === "gate") return { pipeline: as, stage: "transparent" };
  if (as === "cloud") return { pipeline: stage === "half" ? "halfCloud" : "cloud", stage };
  if (extra?.sim && draw.as === "trail") return { pipeline: "simTrail", stage };
  return { pipeline: as ?? name(c.pipeline!), stage };
}
/** The frame, with the right pipeline for each layer that has an extra. What bends is a stage of its own, the last one. */
export function withExtra(
  player: { readonly batches: readonly Batch[]; readonly ticks: number; readonly playing: Player["playing"] },
  source: Source,
  /** What stands in your game now. Without it, sparks hit only what the camera sees. */
  solids: () => readonly Solid[] = () => [],
): Source {
  const air = new Air(),
    still = new Float32Array(BALLS * 8);
  let was: { camera: Camera; ticks: number } | undefined;
  return {
    frame(camera, quality) {
      const { camera: w, ticks } = was ?? { camera, ticks: player.ticks },
        old = new Float32Array([
          ...w.matrix,
          ...w.eye,
          0,
          ...w.right,
          0,
          ...w.up,
          0,
          ...w.ahead,
          0,
          ...(player.batches.some((b) => b.packed[MANY]) ? air.step(player) : still),
        ]),
        stands = solids(),
        list = source.frame(camera, quality).flatMap((c): Command | Command[] => {
          const b = player.batches[c.batch];
          if (!b?.part || c.pipeline === "combine") return c;
          const { sim } = b.layer.extra!,
            many = sim ? b.packed[MANY]! : 1;
          if (c.op === "draw") return { ...c, ...drawn(b, c, quality.soft) };
          if (c.op === "dispatch")
            return sim && c.pipeline === "live"
              ? { ...c, pipeline: "sim", size: Math.ceil(((b.head - b.tail) * many) / 64) }
              : { ...c, pipeline: name(c.pipeline!) };
          if (c.buffer === "view") {
            if (c.op === "buffer") return { ...c, size: c.size + old.byteLength + BOXES * 32 };
            const o = ((b.head - 1) % b.room) * RECORD, // round the youngest: that is where it plays
              boxes = nearest(sim ? stands : [], b.records.subarray(o, o + 3) as unknown as Vec3),
              data = new Float32Array([...c.data!, ...old, ...boxes]);
            const bits = new Int32Array(data.buffer);
            bits.set(new Int32Array(c.data!.buffer, c.data!.byteOffset, c.data!.length)); // some are whole numbers: bit by bit
            if (["mark", "gate"].includes(b.layer.extra!.draw?.as ?? "")) data[37] = 1; // it covers, but in the whole picture: it is sharp
            bits[c.data!.length + 19] = ticks;
            return { ...c, data, size: data.byteLength };
          }
          if (c.op !== "buffer" || !sim) return c;
          if (c.buffer === "living")
            return [
              { ...c, size: c.size * many },
              { ...c, buffer: "states", size: b.room * many * 32 },
            ];
          return c.buffer === "order" ? { ...c, size: c.size * many } : c;
        }),
        bends = (c: Command) => c.stage === "bend";
      was = { camera, ticks: player.ticks };
      // First what lies on the ground, then the smoke of the half-size picture and all else, and last what bends.
      const order = (c: Command) => (bends(c) ? 2 : c.pipeline === "mark" ? 0 : 1),
        half = list.some((c) => c.stage === "half");
      return [
        ...list.filter((c) => c.op !== "draw"),
        ...[0, 1, 2].flatMap((n) =>
          list.filter((c) => c.op === "draw" && order(c) === n && (n < 2 || quality.bend) && (half || c.pipeline !== "combine")),
        ),
      ];
    },
  };
}
