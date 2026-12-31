// The renderer for WebGPU. It goes through the commands of a frame (frame.ts) and decides nothing by itself.
//
// prepare() before your passes, then draw() in each step that plan.ts names: "opaque", "half", "transparent", "bend".
import { INSTANCE } from "./core.ts";
import { BUFFERS, type Camera, type Command, PIPELINES, type Shape, type Source } from "./frame.ts";
import { QUALITY, type Quality } from "./plan.ts";
import computeCode from "./compute.wgsl" with { type: "text" };
import drawCode from "./draw.wgsl" with { type: "text" };
import motionCode from "./motion.wgsl" with { type: "text" };

type Name = (typeof BUFFERS)[number];
/** The shader texts, by the name in `file` of a pipeline. Put your own functions behind one of them, or a text of your own beside them. */
export const CODE: Record<string, string> = { compute: motionCode + computeCode, draw: motionCode + drawCode };
export interface Parts {
  /** For MSAA. The depth of the scene is then not there to read: take a quality without `soft` and `half`. */
  samples?: number;
  code?: Record<string, string>;
  pipelines?: Record<string, Shape>;
}
/** What is on the graphics chip for one source. */
interface Kit {
  frame: Command[];
  /** By name and batch. */
  buffers: Map<string, GPUBuffer>;
  groups: Map<string, GPUBindGroup>;
}
/** The bind groups: which buffers, in the order of their binding. Group 2 is the depth of the scene. */
const COMMON: Name[] = ["view", "layer", "records", "poses"],
  WRITE: Name[] = ["living", "order", "args"],
  MEMORY: Name[] = [...WRITE, "states"],
  READ: Name[] = ["living", "order"];

export class FxRenderer {
  private readonly kits = new WeakMap<Source, Kit>();
  private readonly layouts: Record<"common" | "write" | "memory" | "read" | "scene" | "small", GPUBindGroupLayout>;
  private readonly pipelines: Record<string, GPUComputePipeline | GPURenderPipeline> = {};
  /** A scene that is far away everywhere. */
  private readonly nothing: GPUTextureView;
  private readonly shapes: Record<string, Shape>;
  constructor(
    private readonly device: GPUDevice,
    color: GPUTextureFormat,
    depth: GPUTextureFormat,
    { samples = 1, code = CODE, pipelines = PIPELINES }: Parts = {},
  ) {
    const { VERTEX, COMPUTE, FRAGMENT } = GPUShaderStage,
      all = VERTEX | FRAGMENT | COMPUTE,
      group = (...types: [number, GPUBufferBindingType][]) =>
        device.createBindGroupLayout({ entries: types.map(([visibility, type], binding) => ({ binding, visibility, buffer: { type } })) }),
      common = group([all, "uniform"], [all, "uniform"], [VERTEX | COMPUTE, "read-only-storage"], [VERTEX | COMPUTE, "read-only-storage"]),
      write = group([COMPUTE, "storage"], [COMPUTE, "storage"], [COMPUTE, "storage"]),
      memory = group([COMPUTE, "storage"], [COMPUTE, "storage"], [COMPUTE, "storage"], [COMPUTE, "storage"]),
      read = group([VERTEX, "read-only-storage"], [VERTEX, "read-only-storage"]),
      scene = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: FRAGMENT | COMPUTE, texture: { sampleType: "depth" } }] }),
      small = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: FRAGMENT, texture: { sampleType: "unfilterable-float" } }] }),
      layout = (...bindGroupLayouts: GPUBindGroupLayout[]) => device.createPipelineLayout({ bindGroupLayouts }),
      files = Object.fromEntries(Object.entries(code).map(([name, text]) => [name, device.createShaderModule({ code: text })])),
      over: GPUBlendComponent = { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" };
    this.shapes = pipelines;
    this.layouts = { common, write, memory, read, scene, small };
    this.nothing = device
      .createTexture({ size: [1, 1], format: "depth32float", usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT })
      .createView();
    for (const [name, p] of Object.entries(pipelines)) {
      const module = files[p.file]!;
      this.pipelines[name] = !p.topology
        ? device.createComputePipeline({
            layout: layout(common, p.memory ? memory : write, ...(p.reads ? [scene] : [])),
            compute: { module, entryPoint: p.entry },
          })
        : device.createRenderPipeline({
            layout: layout(common, read, ...(p.reads ? [scene] : []), ...(p.reads === "small" ? [small] : [])),
            vertex: {
              module,
              entryPoint: p.entry,
              buffers: p.mesh
                ? [{ arrayStride: 24, attributes: [0, 1].map((n) => ({ shaderLocation: n, offset: n * 12, format: "float32x3" as const })) }]
                : [],
            },
            fragment: {
              module,
              entryPoint: p.pixel ?? `${p.entry}Pixel`,
              targets: [{ format: color, ...(p.blend && { blend: { color: over, alpha: over } }) }],
            },
            primitive: { topology: p.topology, cullMode: p.cull },
            ...(p.depth &&
              p.depth !== "none" && {
                depthStencil: { format: depth, depthWriteEnabled: p.depth === "write", depthCompare: p.depth === "off" ? "always" : "less" },
                multisample: { count: samples },
              }),
          });
    }
  }
  private group(kit: Kit, kind: "common" | "write" | "memory" | "read", batch: number): GPUBindGroup {
    const key = kind + batch,
      names = { common: COMMON, write: WRITE, memory: MEMORY, read: READ }[kind];
    if (!kit.groups.has(key))
      kit.groups.set(
        key,
        this.device.createBindGroup({
          layout: this.layouts[kind],
          entries: names.map((n, binding) => ({ binding, resource: { buffer: kit.buffers.get(n + (n === "poses" ? -1 : batch))! } })),
        }),
      );
    return kit.groups.get(key)!;
  }
  private readonly picture = (kind: "scene" | "small", resource: GPUTextureView) =>
    this.device.createBindGroup({ layout: this.layouts[kind], entries: [{ binding: 0, resource }] });
  /** Before any render pass: asks for the frame, sends what is new, and lets the graphics chip find and sort the living.
   * Once for each submit: a second camera (split screen) needs a Queue of its own.
   * `depth`: of the last picture, if you kept it. Only fx/extra asks: what has a memory bounces off that. */
  prepare(
    encoder: GPUCommandEncoder,
    source: Source,
    camera: Camera,
    quality: Quality = QUALITY.high,
    timestampWrites?: GPUComputePassTimestampWrites,
    depth: GPUTextureView = this.nothing,
  ) {
    const kit = this.kits.get(source) ?? { frame: [], buffers: new Map(), groups: new Map() },
      { STORAGE, UNIFORM, INDIRECT, COPY_SRC, COPY_DST, VERTEX } = GPUBufferUsage,
      use = {
        view: UNIFORM,
        layer: UNIFORM,
        records: STORAGE,
        poses: STORAGE,
        living: STORAGE,
        order: STORAGE,
        args: STORAGE | INDIRECT,
        mesh: VERTEX,
        states: STORAGE,
      };
    this.kits.set(source, kit);
    kit.frame = source.frame(camera, quality);
    for (const c of kit.frame) {
      const key = `${c.buffer}${c.batch}`;
      if (c.op === "buffer") kit.buffers.set(key, this.device.createBuffer({ size: c.size, usage: use[c.buffer!] | COPY_DST | COPY_SRC }));
      if (c.op !== "write") continue;
      this.device.queue.writeBuffer(kit.buffers.get(key)!, c.at, c.data as Float32Array<ArrayBuffer>);
    }
    const pass = encoder.beginComputePass({ timestampWrites }); // WebGPU waits between two dispatches by itself
    for (const c of kit.frame) {
      if (c.op !== "dispatch") continue;
      pass.setPipeline(this.pipelines[c.pipeline!] as GPUComputePipeline);
      pass.setBindGroup(0, this.group(kit, "common", c.batch));
      const { memory, reads } = this.shapes[c.pipeline!]!;
      pass.setBindGroup(1, this.group(kit, memory ? "memory" : "write", c.batch));
      if (reads) pass.setBindGroup(2, this.picture("scene", depth));
      pass.dispatchWorkgroups(c.size);
    }
    pass.end();
  }
  /** Nobody asks this one again: its buffers go. */
  forget(source: Source) {
    for (const b of this.kits.get(source)?.buffers.values() ?? []) b.destroy();
    this.kits.delete(source);
  }
  /** Is there something to draw in this step? */
  has = (source: Source, stage: Command["stage"]) => !!this.kits.get(source)?.frame.some((c) => c.stage === stage);
  /** "opaque" in the pass of everything solid, "half" into a half-size picture that starts empty, "transparent" after that.
   * "bend" (only with fx/extra) goes into another half-size picture that starts empty: how far your last step looks beside each pixel.
   * `depth`: the scene, if this pass does not write it. `small`: what "half" has drawn. */
  draw(
    pass: GPURenderPassEncoder,
    source: Source,
    stage: "opaque" | "half" | "transparent" | "bend",
    depth: GPUTextureView = this.nothing,
    small?: GPUTextureView,
  ) {
    const kit = this.kits.get(source);
    if (stage !== "opaque") pass.setBindGroup(2, this.picture("scene", depth));
    for (const c of kit?.frame ?? []) {
      if (c.op !== "draw" || c.stage !== stage) continue;
      pass.setPipeline(this.pipelines[c.pipeline!] as GPURenderPipeline);
      pass.setBindGroup(0, this.group(kit!, "common", c.batch));
      pass.setBindGroup(1, this.group(kit!, "read", c.batch));
      const { reads, mesh } = this.shapes[c.pipeline!]!;
      if (reads === "small") pass.setBindGroup(3, this.picture("small", small!));
      if (mesh) pass.setVertexBuffer(0, kit!.buffers.get("mesh-1")!);
      if (c.size) pass.draw(c.size);
      else pass.drawIndirect(kit!.buffers.get(`args${c.batch}`)!, 0);
    }
  }
  /** A buffer on the graphics chip, for a pass that is all yours. `poses` and `mesh` have the batch -1. */
  buffer = (source: Source, name: Name, batch: number) => this.kits.get(source)?.buffers.get(name + batch);
  /** The lamps of this frame, for the lights of your scene: place 3, how far it shines, colour 3, 0. */
  lights = (source: Source): Float32Array[] =>
    (this.kits.get(source)?.frame ?? []).filter((c) => c.op === "light").map((c) => c.data as Float32Array);
  /** What the graphics chip worked out, for the test: the living, and the order they are drawn in. */
  read = async (source: Source, batch: number) => new Float32Array(await this.copied(source, batch, "living", INSTANCE));
  order = async (source: Source, batch: number) => new Uint32Array(await this.copied(source, batch, "order", 1));
  private async copied(source: Source, batch: number, what: "living" | "order", each: number): Promise<ArrayBuffer> {
    const kit = this.kits.get(source);
    if (!kit?.frame.some((c) => c.op === "dispatch" && c.batch === batch)) return new ArrayBuffer(0);
    const from = this.buffer(source, what, batch)!,
      copy = this.device.createBuffer({ size: from.size + 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
      encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(kit.buffers.get(`args${batch}`)!, 0, copy, 0, 16);
    encoder.copyBufferToBuffer(from, 0, copy, 16, from.size);
    this.device.queue.submit([encoder.finish()]);
    await copy.mapAsync(GPUMapMode.READ);
    const all = copy.getMappedRange().slice(0),
      count = new Uint32Array(all)[1]!;
    copy.destroy();
    return all.slice(16, 16 + count * each * 4);
  }
}
