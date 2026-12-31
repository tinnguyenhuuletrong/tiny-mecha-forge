// Draws a Player with WebGPU. It decides how, never what: all of that is in core.ts.
//
//   births (CPU, new ones only) --> live (compute) --> sort (compute, alpha only) --> drawIndirect
//
// 1. prepare() before your passes. 2. solids() inside your opaque pass. 3. blended() in a later pass that can read the depth.
import { INSTANCE, LAYER, type Pose, RECORD } from "./core.ts";
import { solidMesh } from "./meshes.ts";
import type { Layer, MESHES, Vec3 } from "./format.ts";
import computeCode from "./compute.wgsl" with { type: "text" };
import drawCode from "./draw.wgsl" with { type: "text" };
import motionCode from "./motion.wgsl" with { type: "text" };

export interface Camera {
  /** World to clip, column by column, depth 0 to 1. */
  matrix: Float32Array;
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  ahead: Vec3;
  near: number;
  far: number;
  /** The way to the sun. */
  sun: Vec3;
}
/** The birth records of one layer. A Batch of core.ts is one; a game with its own core fills one by itself. */
export interface Births {
  readonly layer: Pick<Layer, "draw">;
  readonly packed: Float32Array;
  readonly records: Float32Array;
  readonly room: number;
  /** Those from `tail` up to `head` can be alive, modulo `room`. */
  readonly head: number;
  readonly tail: number;
  /** All of them are new in every picture. */
  readonly fresh?: boolean;
}
/** What to draw now. A Player is one. */
export interface Source {
  readonly batches: readonly Births[];
  /** Where the emitters of local layers are. Always the same number of them. */
  readonly poses: readonly Pose[];
  readonly ticks: number;
}
interface Kit {
  view: GPUBuffer;
  records: GPUBuffer;
  living: GPUBuffer;
  order: GPUBuffer;
  args: GPUBuffer;
  common: GPUBindGroup;
  compute: GPUBindGroup;
  draw: GPUBindGroup;
  sent: number;
}
const VIEW = 40,
  /** Where `soft` is in a packed layer. */
  SOFT = 37;

export class FxRenderer {
  private readonly kits = new Map<Births, Kit>();
  private readonly layouts: GPUBindGroupLayout[];
  private readonly live: GPUComputePipeline;
  private readonly sort: GPUComputePipeline;
  private readonly sprite: GPURenderPipeline;
  private readonly trail: GPURenderPipeline;
  private readonly solid: GPURenderPipeline;
  private readonly meshes = new Map<string, { buffer: GPUBuffer; count: number }>();
  private poses?: GPUBuffer;
  /** A scene that is far away everywhere. */
  private readonly nothing: GPUTextureView;
  constructor(
    private readonly device: GPUDevice,
    color: GPUTextureFormat,
    depth: GPUTextureFormat,
    /** For MSAA. The scene is then not there to read, so `soft` does nothing: give blended() no depth. */
    private readonly samples = 1,
  ) {
    const all = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE,
      group = (...types: [number, GPUBufferBindingType][]) =>
        device.createBindGroupLayout({ entries: types.map(([visibility, type], binding) => ({ binding, visibility, buffer: { type } })) }),
      { VERTEX, COMPUTE, FRAGMENT } = GPUShaderStage,
      common = group([all, "uniform"], [all, "uniform"], [VERTEX | COMPUTE, "read-only-storage"], [VERTEX | COMPUTE, "read-only-storage"]),
      write = group([COMPUTE, "storage"], [COMPUTE, "storage"], [COMPUTE, "storage"]),
      read = group([VERTEX, "read-only-storage"], [VERTEX, "read-only-storage"]),
      scene = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: FRAGMENT, texture: { sampleType: "depth" } }] }),
      layout = (...bindGroupLayouts: GPUBindGroupLayout[]) => device.createPipelineLayout({ bindGroupLayouts }),
      compute = device.createShaderModule({ code: motionCode + computeCode }),
      module = device.createShaderModule({ code: motionCode + drawCode }),
      job = (entryPoint: string) => device.createComputePipeline({ layout: layout(common, write), compute: { module: compute, entryPoint } }),
      over: GPUBlendComponent = { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" },
      picture = (name: string) =>
        device.createRenderPipeline({
          layout: layout(common, read, scene),
          vertex: { module, entryPoint: name },
          fragment: { module, entryPoint: `${name}Pixel`, targets: [{ format: color, blend: { color: over, alpha: over } }] },
          primitive: { topology: "triangle-strip" },
          depthStencil: { format: depth, depthWriteEnabled: false, depthCompare: "less" },
          multisample: { count: samples },
        });
    this.layouts = [common, write, read, scene];
    this.nothing = device
      .createTexture({ size: [1, 1], format: "depth32float", usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT })
      .createView();
    this.live = job("live");
    this.sort = job("sort");
    this.sprite = picture("sprite");
    this.trail = picture("trail");
    this.solid = device.createRenderPipeline({
      layout: layout(common, read),
      vertex: {
        module,
        entryPoint: "solid",
        buffers: [{ arrayStride: 24, attributes: [0, 1].map((n) => ({ shaderLocation: n, offset: n * 12, format: "float32x3" as const })) }],
      },
      fragment: { module, entryPoint: "solidPixel", targets: [{ format: color }] },
      primitive: { topology: "triangle-list", cullMode: "back" },
      depthStencil: { format: depth, depthWriteEnabled: true, depthCompare: "less" },
      multisample: { count: samples },
    });
  }
  private buffer(size: number, usage: number, data?: Float32Array): GPUBuffer {
    const b = this.device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST });
    if (data) this.device.queue.writeBuffer(b, 0, data as Float32Array<ArrayBuffer>);
    return b;
  }
  private kit(b: Births): Kit {
    const { STORAGE, UNIFORM, INDIRECT, COPY_SRC } = GPUBufferUsage,
      view = this.buffer(VIEW * 4, UNIFORM),
      layer = this.buffer(LAYER * 4, UNIFORM, this.samples > 1 ? b.packed.map((v, i) => (i === SOFT ? 0 : v)) : b.packed),
      records = this.buffer(b.room * RECORD * 4, STORAGE),
      living = this.buffer(b.room * INSTANCE * 4, STORAGE | COPY_SRC),
      order = this.buffer(b.room * 4, STORAGE | COPY_SRC),
      args = this.buffer(16, STORAGE | INDIRECT | COPY_SRC),
      bind = (layout: GPUBindGroupLayout, ...buffers: GPUBuffer[]) =>
        this.device.createBindGroup({ layout, entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })) }),
      [common, write, read] = this.layouts;
    const kit = {
      view,
      records,
      living,
      order,
      args,
      common: bind(common!, view, layer, records, this.poses!),
      compute: bind(write!, living, order, args),
      draw: bind(read!, living, order),
      sent: 0,
    };
    this.kits.set(b, kit);
    return kit;
  }
  private mesh(name: (typeof MESHES)[number]) {
    if (!this.meshes.has(name)) {
      const data = solidMesh(name);
      this.meshes.set(name, { buffer: this.buffer(data.byteLength, GPUBufferUsage.VERTEX, data), count: data.length / 6 });
    }
    return this.meshes.get(name)!;
  }
  /** Before any render pass: sends the new births, and lets the graphics chip find and sort the living. */
  prepare(encoder: GPUCommandEncoder, player: Source, camera: Camera) {
    const { queue } = this.device;
    this.poses ??= this.buffer(player.poses.length * 32, GPUBufferUsage.STORAGE);
    queue.writeBuffer(this.poses, 0, new Float32Array(player.poses.flatMap((p) => [...p.pos, p.scale ?? 1, ...p.rot])));
    const pass = encoder.beginComputePass();
    for (const b of player.batches) {
      if (b.head === b.tail || b.layer.draw.as === "light") continue;
      const kit = this.kits.get(b) ?? this.kit(b),
        view = new Float32Array(VIEW),
        bits = new Uint32Array(view.buffer),
        { draw } = b.layer;
      view.set([...camera.matrix, ...camera.eye, camera.near, ...camera.right, camera.far, ...camera.up, 0, ...camera.sun, 0, ...camera.ahead, 0]);
      bits[27] = player.ticks >>> 0;
      bits[31] = b.tail % b.room;
      bits[35] = b.room;
      bits[36] = b.head - b.tail;
      queue.writeBuffer(kit.view, 0, view);
      for (let from = b.fresh ? b.tail : Math.max(kit.sent, b.tail); from < b.head;) {
        const at = from % b.room,
          n = Math.min(b.head - from, b.room - at);
        queue.writeBuffer(kit.records, at * RECORD * 4, b.records as Float32Array<ArrayBuffer>, at * RECORD, n * RECORD);
        from += n;
      }
      kit.sent = b.head;
      const vertices = draw.as === "mesh" ? this.mesh(draw.mesh).count : draw.as === "trail" ? 24 : 4;
      queue.writeBuffer(kit.args, 0, new Uint32Array([vertices, 0, 0, 0]));
      pass.setBindGroup(0, kit.common);
      pass.setBindGroup(1, kit.compute);
      pass.setPipeline(this.live);
      pass.dispatchWorkgroups(Math.ceil((b.head - b.tail) / 64));
      if (draw.as === "sprite" && draw.blend !== "add") {
        pass.setPipeline(this.sort);
        pass.dispatchWorkgroups(1);
      }
    }
    pass.end();
  }
  private draw(pass: GPURenderPassEncoder, player: Source, wanted: (as: string) => GPURenderPipeline | null) {
    for (const b of player.batches) {
      const kit = this.kits.get(b),
        { draw } = b.layer,
        pipeline = wanted(draw.as);
      if (!kit || !pipeline || b.head === b.tail) continue;
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, kit.common);
      pass.setBindGroup(1, kit.draw);
      if (draw.as === "mesh") pass.setVertexBuffer(0, this.mesh(draw.mesh).buffer);
      pass.drawIndirect(kit.args, 0);
    }
  }
  /** Rocks and splinters: they belong in the pass of everything that is solid. */
  solids(pass: GPURenderPassEncoder, player: Source) {
    this.draw(pass, player, (as) => (as === "mesh" ? this.solid : null));
  }
  /** Smoke, fire, sparks. The pass must not write the depth, because `depth` is read here. */
  blended(pass: GPURenderPassEncoder, player: Source, depth: GPUTextureView = this.nothing) {
    pass.setBindGroup(2, this.device.createBindGroup({ layout: this.layouts[3]!, entries: [{ binding: 0, resource: depth }] }));
    this.draw(pass, player, (as) => (as === "sprite" ? this.sprite : as === "trail" ? this.trail : null));
  }
  /** What the graphics chip worked out, for the test: the living, and the order they are drawn in. */
  read = async (b: Births) => new Float32Array(await this.copied(b, "living", INSTANCE));
  order = async (b: Births) => new Uint32Array(await this.copied(b, "order", 1));
  private async copied(b: Births, what: "living" | "order", each: number): Promise<ArrayBuffer> {
    const kit = this.kits.get(b);
    if (!kit || b.head === b.tail) return new ArrayBuffer(0);
    const size = b.room * each * 4,
      copy = this.device.createBuffer({ size: size + 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }),
      encoder = this.device.createCommandEncoder();
    encoder.copyBufferToBuffer(kit.args, 0, copy, 0, 16);
    encoder.copyBufferToBuffer(kit[what], 0, copy, 16, size);
    this.device.queue.submit([encoder.finish()]);
    await copy.mapAsync(GPUMapMode.READ);
    const all = copy.getMappedRange().slice(0),
      count = new Uint32Array(all)[1]!;
    copy.destroy();
    return all.slice(16, 16 + count * each * 4);
  }
}
