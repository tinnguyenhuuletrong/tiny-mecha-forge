// The smallest game round the effects: a floor, a pillar, a sun, bloom. It shows the three calls a real game makes.
import { type Pose, Player, aimed } from "../core.ts";
import { type Effect, check } from "../format.ts";
import { type Camera, FxRenderer } from "../webgpu.ts";
import type { Vec3 } from "../format.ts";
import sceneCode from "./host.wgsl" with { type: "text" };

declare global {
  interface Window {
    EFFECTS: Effect[];
  }
}
/** page.ts puts them there. */
export const { EFFECTS } = window;
/** Where each one plays best. */
export const PLACE: Record<string, Pose> = {
  muzzle: aimed([-0.9, 0.9, 0], [1, 0.05, 0.15]),
  explosion: aimed([0, 0.12, 0], [0, 1, 0]),
  jet: aimed([0.9, 1.2, 0], [-0.9, -0.35, 0]),
  ink: aimed([-0.9, 0.9, 0], [1, 0.25, 0.15]),
  firework: aimed([0, 0.05, 0], [0, 1, 0]),
  "power-up": aimed([0, 0.05, 0], [0, 1, 0]),
};
for (const { name } of EFFECTS) PLACE[name] ??= aimed([0, 0.6, 0], [0.2, 1, 0]);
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

export class Host {
  readonly player = new Player();
  readonly fx: FxRenderer;
  private readonly floor: GPURenderPipeline;
  private readonly half: GPURenderPipeline;
  private readonly out: GPURenderPipeline;
  private readonly uniform: GPUBuffer;
  private readonly smooth: GPUSampler;
  private size = "";
  private hdr!: GPUTexture;
  private depth!: GPUTexture;
  private small!: GPUTexture;
  private constructor(
    readonly device: GPUDevice,
    private readonly context: GPUCanvasContext,
    format: GPUTextureFormat,
  ) {
    const module = device.createShaderModule({ code: sceneCode }),
      full = (entryPoint: string, target: GPUTextureFormat) =>
        device.createRenderPipeline({
          layout: "auto",
          vertex: { module, entryPoint: "full" },
          fragment: { module, entryPoint, targets: [{ format: target }] },
        });
    this.fx = new FxRenderer(device, "rgba16float", "depth32float");
    this.floor = device.createRenderPipeline({
      layout: "auto",
      vertex: { module, entryPoint: "ground" },
      fragment: { module, entryPoint: "groundPixel", targets: [{ format: "rgba16float" }] },
      depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "less" },
    });
    this.half = full("bright", "rgba16float");
    this.out = full("finish", format);
    this.uniform = device.createBuffer({ size: 64 + 16 + 16 + 8 * 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.smooth = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  }
  static async create(canvas: HTMLCanvasElement): Promise<Host> {
    const adapter = await navigator.gpu?.requestAdapter();
    if (!adapter) throw new Error("This browser has no WebGPU.");
    const device = await adapter.requestDevice(),
      context = canvas.getContext("webgpu")!,
      format = navigator.gpu.getPreferredCanvasFormat();
    device.addEventListener("uncapturederror", (e) => console.error((e as GPUUncapturedErrorEvent).error.message));
    context.configure({ device, format });
    return new Host(device, context, format);
  }
  draw(cam: Camera) {
    const { device, player, fx } = this,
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
      this.hdr = make("rgba16float");
      this.depth = make("depth32float");
      this.small = make("rgba16float", 4);
    }
    const lamps = player.lamps().slice(0, 8);
    device.queue.writeBuffer(this.uniform, 0, new Float32Array([...cam.matrix, ...cam.sun, lamps.length, ...cam.eye, 0, ...lamps.flatMap((l) => [...l.pos, l.reach, ...l.color, 0])])); // prettier-ignore
    const encoder = device.createCommandEncoder(),
      [hdr, depth, small] = [this.hdr, this.depth, this.small].map((t) => t.createView()) as [GPUTextureView, GPUTextureView, GPUTextureView],
      bind = (p: GPURenderPipeline, ...views: (GPUTextureView | GPUSampler | GPUBuffer)[]) =>
        device.createBindGroup({
          layout: p.getBindGroupLayout(0),
          entries: views.map((v, binding) => ({ binding, resource: v instanceof GPUBuffer ? { buffer: v } : v })),
        });

    fx.prepare(encoder, player, cam); // 1

    const solid = encoder.beginRenderPass({
      colorAttachments: [{ view: hdr, loadOp: "clear", storeOp: "store", clearValue: [0.045, 0.06, 0.09, 1] }],
      depthStencilAttachment: { view: depth, depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1 },
    });
    solid.setPipeline(this.floor);
    solid.setBindGroup(0, bind(this.floor, this.uniform));
    solid.draw(6 + 36);
    fx.solids(solid, player); // 2
    solid.end();

    const blended = encoder.beginRenderPass({
      colorAttachments: [{ view: hdr, loadOp: "load", storeOp: "store" }],
      depthStencilAttachment: { view: depth, depthReadOnly: true },
    });
    fx.blended(blended, player, depth); // 3
    blended.end();

    for (const [pipe, view, group] of [
      [this.half, small, () => bind(this.half, this.uniform, hdr, this.smooth)],
      [this.out, to.createView(), () => bind(this.out, this.uniform, hdr, this.smooth, small)],
    ] as const) {
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: "clear", storeOp: "store" }] });
      pass.setPipeline(pipe);
      pass.setBindGroup(0, group());
      pass.draw(3);
      pass.end();
    }
    device.queue.submit([encoder.finish()]);
  }
}
