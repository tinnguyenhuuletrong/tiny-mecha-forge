// The smallest game round the effects: a floor, a pillar, a sun, bloom. It goes through the passes of plan.ts, as a real game would.
import { Player, aimed } from "../core.ts";
import { type Line, lines } from "../extra/core.ts";
import type { Solid } from "../extra/solids.ts";
import { EXTRA_CODE, EXTRA_PIPELINES, withExtra } from "../extra/gpu.ts";
import { type Skin, type Skinned, scatter } from "../extra/skin.ts";
import { type Effect, check } from "../format.ts";
import { type Camera, PIPELINES, Queue, type Source, cook } from "../frame.ts";
import { type Pass, QUALITY, type Quality, type Step, type Target, plan } from "../plan.ts";
import { onProcessor } from "../processor.ts";
import { CODE, FxRenderer } from "../webgpu.ts";
import type { Vec3 } from "../format.ts";
import toonCode from "./toon.wgsl" with { type: "text" };
import sceneCode from "./host.wgsl" with { type: "text" };

declare global {
  interface Window {
    EFFECTS?: Effect[];
  }
}
/** page.ts puts them there. */
export const EFFECTS: Effect[] = window.EFFECTS ?? [];
/** Where each one plays best. */
export const PLACE: Record<string, Skinned> = {
  muzzle: aimed([-0.9, 0.9, 0], [1, 0.05, 0.15]),
  explosion: aimed([0, 0.12, 0], [0, 1, 0]),
  jet: aimed([0.9, 1.2, 0], [-0.9, -0.35, 0]),
  ink: aimed([-0.9, 0.9, 0], [1, 0.25, 0.15]),
  firework: aimed([0, 0.05, 0], [0, 1, 0]),
  "power-up": aimed([0, 0.05, 0], [0, 1, 0]),
};
/** Somebody who stands in the scene. Its corners are those that scatter() takes: place 3, normal 3, paint 3, group. */
export interface Body {
  corners: Float32Array<ArrayBuffer>;
  skin: Skin;
  /** How many groups it has. */
  groups: number;
}
/** A game that draws its own bodies and its own ground, in its own light. It fills the scene and its depth before the first effect. */
export interface World {
  /** The way to the sun: smoke is bright on that side. */
  sun: Vec3;
  /** Its colours stay as they are, this much brighter, and only what is very bright is pressed together. */
  exposure: number;
  draw(encoder: GPUCommandEncoder, to: { color: GPUTexture; depth: GPUTexture }, cam: Camera, lamps: readonly Float32Array[], line?: Line): void;
}
const BLOCK = new Float32Array(
    Array.from({ length: 36 }, (_, v) => {
      const face = Math.floor(v / 6),
        axis = face % 3,
        side = face < 3 ? 1 : -1,
        q = [[-1, -1], [1, -1], [-1, 1], [1, -1], [1, 1], [-1, 1]][v % 6]!, // prettier-ignore
        p = [0, 0, 0],
        n = [0, 0, 0];
      [p[axis], n[axis], p[(axis + 1) % 3], p[(axis + 2) % 3]] = [side, side, q[0]!, q[1]!];
      return [...p.map((x, i) => x * [0.25, 0.45, 0.25][i]! + [-0.75, 0.45, -1][i]!), ...n, 0.16, 0.19, 0.24, 0];
    }).flat(),
  ),
  /** Nobody else is here? Then this. */
  PILLAR: Body = { corners: BLOCK, groups: 1, skin: { spots: scatter(BLOCK), group: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
for (const { name } of EFFECTS) PLACE[name] ??= aimed([0, 0.6, 0], [0.2, 1, 0]);
for (const { name, layers } of EFFECTS)
  if (layers.some((l) => l.extra?.from)) PLACE[name] = { ...aimed([-0.75, 0.02, -1], [0, 1, 0]), skin: PILLAR.skin };
for (const e of EFFECTS) for (const line of check(e)) console.error(`${e.name}: ${line}`);

type V = Vec3;
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit = (a: V): V => a.map((v) => v / Math.hypot(...a)) as unknown as V;
export function camera(eye: V, target: V, aspect: number, near = 0.1, far = 60): Camera {
  const ahead = unit(sub(target, eye)),
    right = unit(cross(ahead, [0, 1, 0])),
    up = cross(right, ahead),
    f = 1 / Math.tan((38 * Math.PI) / 360),
    z = far / (far - near),
    rows = [
      [...right.map((v) => (v * f) / aspect), (-dot(right, eye) * f) / aspect],
      [...up.map((v) => v * f), -dot(up, eye) * f],
      [...ahead.map((v) => v * z), -dot(ahead, eye) * z - near * z],
      [...ahead, -dot(ahead, eye)],
    ];
  return { matrix: new Float32Array(16).map((_, i) => rows[i % 4]![i >> 2]!), eye, right, up, ahead, near, far, sun: unit([0.5, 0.8, 0.45]) };
}

/** This game draws smoke as a comic, and wants no rings. */
export const comic = (source: Source, on: () => boolean): Source =>
  cook(source, (c) => {
    if (!on() || c.op !== "draw") return c;
    if (c.of?.look === "ring") return null;
    return c.of?.look === "smoke" ? { ...c, pipeline: c.stage === "half" ? "toonHalf" : "toon" } : c;
  });
/** Writes down how many milliseconds the processor works on a frame. */
export const timed = (source: Source, busy: { work: number }): Source => ({
  frame(...a) {
    const from = performance.now(),
      list = source.frame(...a);
    busy.work = performance.now() - from;
    return list;
  },
});

export class Host {
  private queue!: Source;
  private lines: () => Line[] = () => [];
  private body!: { of: Body; corners: GPUBuffer; bones: GPUBuffer };
  /** What stands there: this game tells the particles. */
  solids: readonly Solid[] = [];
  toon = false;
  /** The last line stays when its effect is over: who is ash stays ash. */
  hold = false;
  /** The line goes only over these groups of who stands there: from, to. Left out: over all. */
  only?: readonly [number, number];
  private line?: Line;
  /** Find and sort the living on the processor, as on a computer without compute shaders. */
  processor = false;
  readonly busy = { work: 0 };
  readonly fx: FxRenderer;
  private readonly floor: GPURenderPipeline;
  private readonly figure: GPURenderPipeline;
  private readonly shade: GPURenderPipeline;
  private readonly bright: GPURenderPipeline;
  private out: GPURenderPipeline;
  private readonly finish: (exposure: number) => GPURenderPipeline;
  private world?: World;
  private readonly uniform: GPUBuffer;
  private readonly smooth: GPUSampler;
  private size = "";
  private hdr!: GPUTexture;
  depth!: GPUTexture;
  private small!: GPUTexture;
  private half!: GPUTexture;
  private bent!: GPUTexture;
  private readonly clock?: { set: GPUQuerySet; from: GPUBuffer; to: GPUBuffer };
  /** The passes of the last picture. */
  passes: Pass[] = [];
  private constructor(
    readonly device: GPUDevice,
    private readonly context: GPUCanvasContext,
    format: GPUTextureFormat,
  ) {
    const module = device.createShaderModule({ code: sceneCode }),
      full = (entryPoint: string, target: GPUTextureFormat, constants?: Record<string, number>) =>
        device.createRenderPipeline({
          layout: "auto",
          vertex: { module, entryPoint: "full" },
          fragment: { module, entryPoint, targets: [{ format: target }], constants },
        });
    this.fx = new FxRenderer(device, "rgba16float", "depth32float", {
      code: { ...CODE, ...EXTRA_CODE, draw: CODE.draw + toonCode },
      pipelines: {
        ...PIPELINES,
        ...EXTRA_PIPELINES,
        toon: { ...PIPELINES.sprite, pixel: "toonPixel" },
        toonHalf: { ...PIPELINES.half, pixel: "toonPixel" },
      },
    });
    this.floor = device.createRenderPipeline({
      layout: "auto",
      vertex: { module, entryPoint: "ground" },
      fragment: { module, entryPoint: "groundPixel", targets: [{ format: "rgba16float" }] },
      depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less" },
    });
    const standing = (vertex: string, fragment: string) =>
      device.createRenderPipeline({
        layout: "auto",
        vertex: {
          module,
          entryPoint: vertex,
          buffers: [
            {
              arrayStride: 40,
              attributes: (["float32x3", "float32x3", "float32x3", "float32"] as const).map((format, i) => ({
                shaderLocation: i,
                offset: i * 12,
                format,
              })),
            },
          ],
        },
        fragment: { module, entryPoint: fragment, targets: [{ format: "rgba16float" }] },
        depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less" },
      });
    this.figure = standing("figure", "figurePixel");
    this.shade = standing("shade", "shadePixel");
    this.stand(PILLAR);
    this.bright = full("bright", "rgba16float");
    this.finish = (exposure) => full("finish", format, { exposure });
    this.out = this.finish(0);
    this.uniform = device.createBuffer({ size: 64 + 16 + 16 + 8 * 32 + 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    if (device.features.has("timestamp-query"))
      this.clock = {
        set: device.createQuerySet({ type: "timestamp", count: 32 }),
        from: device.createBuffer({ size: 256, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }),
        to: device.createBuffer({ size: 256, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
      };
    this.use(new Player());
    this.smooth = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  }
  static async create(canvas: HTMLCanvasElement): Promise<Host> {
    const adapter = await navigator.gpu?.requestAdapter();
    if (!adapter) throw new Error("This browser has no WebGPU.");
    const device = await adapter.requestDevice({ requiredFeatures: adapter.features.has("timestamp-query") ? ["timestamp-query"] : [] }),
      context = canvas.getContext("webgpu")!,
      format = navigator.gpu.getPreferredCanvasFormat();
    device.addEventListener("uncapturederror", (e) => console.error((e as GPUUncapturedErrorEvent).error.message));
    context.configure({ device, format });
    return new Host(device, context, format);
  }
  stand(of: Body) {
    this.body?.corners.destroy();
    this.body?.bones.destroy();
    const { VERTEX, STORAGE, COPY_DST } = GPUBufferUsage,
      corners = this.device.createBuffer({ size: of.corners.byteLength, usage: VERTEX | COPY_DST });
    this.device.queue.writeBuffer(corners, 0, of.corners);
    this.body = { of, corners, bones: this.device.createBuffer({ size: of.groups * 64, usage: STORAGE | COPY_DST }) };
  }
  /** From now on this draws all that stands there. */
  show(world: World) {
    this.world = world;
    this.out = this.finish(world.exposure);
  }
  use(player: Player) {
    if (this.queue) this.fx.forget(this.queue);
    const own = new Queue(player),
      chip = withExtra(player, own, () => this.solids),
      here = withExtra(player, onProcessor(player, own), () => this.solids);
    this.lines = () => lines(player);
    this.queue = comic(timed({ frame: (...a) => (this.processor ? here : chip).frame(...a) }, this.busy), () => this.toon);
  }
  draw(from: Camera, quality: Quality = QUALITY.high) {
    const { device, queue, fx, clock, world } = this,
      cam = world ? { ...from, sun: world.sun } : from,
      to = this.context.getCurrentTexture(),
      { width, height } = to;
    if (this.size !== `${width}x${height}`) {
      this.size = `${width}x${height}`;
      const make = (format: GPUTextureFormat, k = 1) =>
        device.createTexture({
          size: [Math.ceil(width / k), Math.ceil(height / k)],
          format,
          usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        });
      for (const old of [this.hdr, this.depth, this.small, this.half, this.bent]) old?.destroy();
      this.hdr = make("rgba16float");
      this.depth = make("depth32float");
      this.small = make("rgba16float", 4);
      this.half = make("rgba16float", 2);
      this.bent = make("rgba16float", 2);
    }
    const encoder = device.createCommandEncoder(),
      time = (i: number) => clock && { querySet: clock.set, beginningOfPassWriteIndex: i * 2, endOfPassWriteIndex: i * 2 + 1 };
    fx.prepare(encoder, queue, cam, quality, time(0), this.depth.createView());
    const { of, bones, corners } = this.body,
      stands = new Float32Array(of.groups * 16);
    for (let i = 0; i < of.groups; i++) stands.set(of.skin.group(i) ?? [], i * 16); // nothing: broken off
    device.queue.writeBuffer(bones, 0, stands);

    const lamps = fx.lights(queue),
      bends = quality.bend && fx.has(queue, "bend"),
      line = (this.line = this.lines()[0] ?? (this.hold ? this.line : undefined));
    device.queue.writeBuffer(
      this.uniform,
      96 + 256,
      new Float32Array([...(line?.color ?? [0, 0, 0]), line?.y ?? 1e9, line?.wide ?? 0, bends ? 1 : 0, ...(this.only ?? [0, 1e9])]),
    );
    device.queue.writeBuffer(this.uniform, 0, new Float32Array([...cam.matrix, ...cam.sun, lamps.length, ...cam.eye, quality.bloom ? 1 : 0, ...lamps.flatMap((l) => [...l])])); // prettier-ignore
    world?.draw(encoder, { color: this.hdr, depth: this.depth }, cam, lamps, line);
    const view: Record<Exclude<Target, "none" | "shadow">, GPUTextureView> = {
        scene: this.hdr.createView(),
        half: this.half.createView(),
        bend: this.bent.createView(),
        bloom: this.small.createView(),
        screen: to.createView(),
      },
      depth = this.depth.createView(),
      bind = (p: GPURenderPipeline, ...views: (GPUTextureView | GPUSampler | GPUBuffer)[]) =>
        device.createBindGroup({
          layout: p.getBindGroupLayout(0),
          entries: views.map((v, binding) => ({ binding, resource: v instanceof GPUBuffer ? { buffer: v } : v })),
        }),
      own = (pass: GPURenderPassEncoder, p: GPURenderPipeline, corners: number, ...views: Parameters<typeof bind>[1][]) => {
        pass.setPipeline(p);
        pass.setBindGroup(0, bind(p, ...views));
        pass.draw(corners);
      },
      /** What this game does in each step. A step that is not here does not run. */
      jobs: Partial<Record<Step, (pass: GPURenderPassEncoder, way: Pass) => void>> = {
        opaque: (pass) => {
          if (!world) own(pass, this.floor, 6, this.uniform);
          for (const p of world ? [] : [this.shade, this.figure]) {
            pass.setPipeline(p);
            pass.setBindGroup(0, bind(p, this.uniform, bones));
            pass.setVertexBuffer(0, corners);
            pass.draw(of.corners.length / 10);
          }
          fx.draw(pass, queue, "opaque");
        },
        ...(fx.has(queue, "half") && { half: (pass) => fx.draw(pass, queue, "half", depth) }),
        ...(fx.has(queue, "transparent") && {
          transparent: (pass, way) => fx.draw(pass, queue, "transparent", way.depth === "read" ? depth : undefined, view.half),
        }),
        ...(bends && { bend: (pass) => fx.draw(pass, queue, "bend", depth) }),
        bloom: (pass) => own(pass, this.bright, 3, this.uniform, view.scene, this.smooth),
        final: (pass) => own(pass, this.out, 3, this.uniform, view.scene, this.smooth, view.bloom, view.bend),
      };
    this.passes = plan(Object.keys(jobs) as Step[], quality, fx.has(queue, "simulate"));
    this.passes.forEach((p, i) => {
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            view: view[p.target as keyof typeof view],
            loadOp: p.clear && !(world && p.target === "scene") ? "clear" : "load",
            storeOp: "store",
            clearValue: p.target === "scene" ? [0.045, 0.06, 0.09, 1] : [0, 0, 0, 0],
          },
        ],
        // The half-size picture has another size than the depth: its shader reads it instead.
        ...(p.target === "scene" && {
          depthStencilAttachment:
            p.depth === "read"
              ? { view: depth, depthReadOnly: true }
              : { view: depth, depthLoadOp: world ? "load" : "clear", depthStoreOp: p.keepDepth ? "store" : "discard", depthClearValue: 1 },
        }),
        timestampWrites: time(i + 1),
      });
      for (const s of p.steps) jobs[s]!(pass, p);
      pass.end();
    });
    if (clock && clock.to.mapState === "unmapped") {
      encoder.resolveQuerySet(clock.set, 0, (this.passes.length + 1) * 2, clock.from, 0);
      encoder.copyBufferToBuffer(clock.from, 0, clock.to, 0, 256);
    }
    device.queue.submit([encoder.finish()]);
  }
  /** Milliseconds on the graphics chip of each pass of the last picture. Null: this one has no clock. */
  async times(): Promise<Record<string, number> | null> {
    if (!this.clock || this.clock.to.mapState !== "unmapped") return null;
    const names = ["simulate + sort", ...this.passes.map((p) => p.steps.join(" + "))]; // the next picture can have others
    await this.clock.to.mapAsync(GPUMapMode.READ);
    const at = new BigUint64Array(this.clock.to.getMappedRange().slice(0));
    this.clock.to.unmap();
    return Object.fromEntries(names.map((n, i) => [n, Number(at[i * 2 + 1]! - at[i * 2]!) / 1e6]));
  }
}
