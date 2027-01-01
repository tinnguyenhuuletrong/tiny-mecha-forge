// Draws robots and walls on WebGPU with the paint and the light of the hangar: gloss, metal, the room in it, shadows and panel lines.
// It draws first. The effects then come over it from the host of fx/demo.
import * as THREE from "three";
import { type Body, type World } from "../fx/demo/host.ts";
import type { Camera } from "../fx/frame.ts";
import type { Line } from "../fx/extra/core.ts";
import { INK, LIGHT } from "../src/stage.ts";
import type { Room } from "./room.ts";
import code from "./solid.wgsl" with { type: "text" };

/** For each corner of a Body: how rough, how much metal, how much clear coat, how rough that is, how much it shines by itself, and 3 that are 0. */
export const FINISH = 8;
export interface Solid extends Body {
  finish: Uint8Array<ArrayBuffer>;
  /** The panel lines: place 3, group. Two for each line. */
  ink: Float32Array<ArrayBuffer>;
}
const rgb = (color: THREE.ColorRepresentation, k = 1) => new THREE.Color(color).multiplyScalar(k).toArray(),
  way = (from: readonly [number, number, number]) => new THREE.Vector3(...from).normalize().toArray(),
  /** Shadows fall in this part of the world. */
  LIT = new THREE.Box3(new THREE.Vector3(-6.2, -0.1, -4.3), new THREE.Vector3(6.2, 3.4, 4.3));

/** The sun looks at all of LIT. */
function sunEye(): THREE.Matrix4 {
  const sun = new THREE.Object3D();
  sun.position.set(...LIGHT.key.from);
  const look = new THREE.Matrix4()
      .lookAt(sun.position, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))
      .setPosition(sun.position)
      .invert(),
    { min, max } = LIT.clone().applyMatrix4(look);
  return new THREE.Matrix4().makeOrthographic(min.x, max.x, max.y, min.y, -max.z, -min.z, THREE.WebGPUCoordinateSystem).multiply(look);
}
export class Solids implements World {
  readonly exposure = LIGHT.exposure;
  readonly sun = way(LIGHT.key.from);
  /** As `only` of the host: the line goes over these groups. */
  only: readonly [number, number] = [0, 0];
  private of?: Solid;
  private buffers: Record<"corners" | "finish" | "ink" | "bones", GPUBuffer> | undefined;
  private readonly scene: GPUBuffer;
  private readonly pipes: Record<"ground" | "figure" | "ink" | "dark", GPURenderPipeline>;
  private readonly one: GPURenderPipeline;
  private readonly dark: GPUTexture;
  private readonly room: GPUTexture;
  private readonly samplers: [GPUSampler, GPUSampler];
  private readonly eye = sunEye().elements;
  private many?: { color: GPUTexture; depth: GPUTexture };
  /** `samples`: 4 makes the edges smooth, 1 is for a phone: its pixels are small. */
  constructor(
    private readonly device: GPUDevice,
    room: Room,
    private readonly samples: 1 | 4 = 4,
  ) {
    const module = device.createShaderModule({ code }),
      { VERTEX, FRAGMENT } = GPUShaderStage,
      all = device.createBindGroupLayout({
        entries: [
          { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
          { binding: 1, visibility: VERTEX, buffer: { type: "read-only-storage" } },
          { binding: 2, visibility: FRAGMENT, texture: { sampleType: "depth" } },
          { binding: 3, visibility: FRAGMENT, sampler: { type: "comparison" } },
          { binding: 4, visibility: FRAGMENT, texture: { viewDimension: "2d-array" } },
          { binding: 5, visibility: FRAGMENT, sampler: {} },
        ],
      }),
      few = device.createBindGroupLayout({
        entries: [
          { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} },
          { binding: 1, visibility: VERTEX, buffer: { type: "read-only-storage" } },
        ],
      }),
      corner: GPUVertexBufferLayout = {
        arrayStride: 40,
        attributes: (["float32x3", "float32x3", "float32x3", "float32"] as const).map((format, i) => ({ shaderLocation: i, offset: i * 12, format })),
      },
      finish: GPUVertexBufferLayout = {
        arrayStride: FINISH,
        attributes: [4, 5].map((shaderLocation, i) => ({ shaderLocation, offset: i * 4, format: "unorm8x4" as const })),
      },
      line: GPUVertexBufferLayout = {
        arrayStride: 16,
        attributes: [
          { shaderLocation: 0, offset: 0, format: "float32x3" },
          { shaderLocation: 1, offset: 12, format: "float32" },
        ],
      },
      pipe = (
        name: string,
        buffers: GPUVertexBufferLayout[],
        more: Partial<GPURenderPipelineDescriptor> = {},
        depth: Partial<GPUDepthStencilState> = {},
      ) =>
        device.createRenderPipeline({
          layout: device.createPipelineLayout({ bindGroupLayouts: [name === "dark" ? few : all] }),
          vertex: { module, entryPoint: name, buffers },
          fragment: {
            module,
            entryPoint: `${name}Pixel`,
            targets:
              name === "dark"
                ? []
                : [
                    {
                      format: "rgba16float",
                      ...(name === "ink" && {
                        blend: {
                          color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha" },
                          alpha: { srcFactor: "zero", dstFactor: "one" },
                        },
                      }),
                    },
                  ],
          },
          multisample: { count: name === "dark" ? 1 : samples },
          depthStencil: { format: "depth32float", depthWriteEnabled: name !== "ink", depthCompare: "less-equal", ...depth },
          ...more,
        });
    this.pipes = {
      ground: pipe("ground", []),
      figure: pipe("figure", [corner, finish], { primitive: { cullMode: "back" } }, { depthBias: 1, depthBiasSlopeScale: 0.5 }), // as in inkLines
      ink: pipe("ink", [line], { primitive: { topology: "line-list" } }),
      dark: pipe("dark", [corner], {}, { depthBias: 1, depthBiasSlopeScale: 1.5 }),
    };
    this.one = device.createRenderPipeline({
      layout: "auto",
      vertex: { module, entryPoint: "full" },
      fragment: { module, entryPoint: "one", targets: [] },
      depthStencil: { format: "depth32float", depthWriteEnabled: true, depthCompare: "always" },
    });
    const wide = samples === 4 ? 2048 : 1024;
    this.dark = device.createTexture({
      size: [wide, wide],
      format: "depth32float",
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const size = [room.width, room.height, room.layers];
    this.room = device.createTexture({ size, format: "rgba16float", usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    device.queue.writeTexture({ texture: this.room }, room.texels, { bytesPerRow: room.width * 8, rowsPerImage: room.height }, size);
    this.samplers = [
      device.createSampler({ compare: "less", magFilter: "linear", minFilter: "linear" }),
      device.createSampler({ addressModeU: "repeat", magFilter: "linear", minFilter: "linear" }),
    ];
    this.scene = device.createBuffer({ size: 544, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  }
  stand(of: Solid) {
    for (const b of Object.values(this.buffers ?? {})) b.destroy();
    const { VERTEX, STORAGE, COPY_DST } = GPUBufferUsage,
      fill = (data: Float32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>) => {
        const b = this.device.createBuffer({ size: Math.max(16, data.byteLength), usage: VERTEX | COPY_DST });
        this.device.queue.writeBuffer(b, 0, data);
        return b;
      };
    this.of = of;
    this.buffers = {
      corners: fill(of.corners),
      finish: fill(of.finish),
      ink: fill(of.ink),
      bones: this.device.createBuffer({ size: of.groups * 64, usage: STORAGE | COPY_DST }),
    };
  }
  draw(encoder: GPUCommandEncoder, to: { color: GPUTexture; depth: GPUTexture }, cam: Camera, lamps: readonly Float32Array[], line?: Line) {
    const { device, of, buffers, pipes, samples } = this;
    if (!of || !buffers) return;
    const { key, rim, fill, room, shine } = LIGHT,
      bones = new Float32Array(of.groups * 16),
      make = (format: GPUTextureFormat, usage = 0) =>
        device.createTexture({ size: [to.color.width, to.color.height], format, sampleCount: 4, usage: GPUTextureUsage.RENDER_ATTACHMENT | usage });
    for (let i = 0; i < of.groups; i++) bones.set(of.skin.group(i) ?? [], i * 16); // nothing: broken off
    device.queue.writeBuffer(buffers.bones, 0, bones);
    device.queue.writeBuffer(
      this.scene,
      0,
      new Float32Array([
        ...[...cam.matrix, ...this.eye, ...cam.eye, lamps.length],
        ...[...this.sun, 0, ...rgb(key.color, key.strength), 0, ...way(rim.from), 0, ...rgb(rim.color, rim.strength), 0],
        ...[...rgb(fill.sky, fill.strength), room, ...rgb(fill.ground, fill.strength), shine, ...rgb(INK.color), INK.opacity],
        ...[...(line?.color ?? [0, 0, 0]), line?.y ?? 1e9, line?.wide ?? 0, ...this.only, 0],
        ...lamps.flatMap((l) => [...l]),
      ]),
    );
    if (samples === 4 && (this.many?.color.width !== to.color.width || this.many.color.height !== to.color.height)) {
      this.many?.color.destroy();
      this.many?.depth.destroy();
      this.many = { color: make("rgba16float"), depth: make("depth32float", GPUTextureUsage.TEXTURE_BINDING) };
    }
    const bind = (p: GPURenderPipeline, resources: GPUBindingResource[], first = 0) =>
        device.createBindGroup({ layout: p.getBindGroupLayout(0), entries: resources.map((resource, i) => ({ binding: first + i, resource })) }),
      few = [{ buffer: this.scene }, { buffer: buffers.bones }],
      corners = of.corners.length / 10,
      dark = encoder.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view: this.dark.createView(), depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1 },
      });
    dark.setPipeline(pipes.dark);
    dark.setBindGroup(0, bind(pipes.dark, few));
    dark.setVertexBuffer(0, buffers.corners);
    dark.draw(corners);
    dark.end();
    const color = to.color.createView(),
      depth = to.depth.createView(),
      pass = encoder.beginRenderPass({
        colorAttachments: [
          this.many
            ? { view: this.many.color.createView(), resolveTarget: color, loadOp: "clear", storeOp: "discard", clearValue: [0.1, 0.12, 0.16, 1] }
            : { view: color, loadOp: "clear", storeOp: "store", clearValue: [0.1, 0.12, 0.16, 1] },
        ],
        depthStencilAttachment: { view: this.many?.depth.createView() ?? depth, depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1 },
      });
    pass.setBindGroup(
      0,
      bind(pipes.figure, [...few, this.dark.createView(), this.samplers[0], this.room.createView({ dimension: "2d-array" }), this.samplers[1]]),
    );
    pass.setPipeline(pipes.ground);
    pass.draw(6);
    pass.setPipeline(pipes.figure);
    pass.setVertexBuffer(0, buffers.corners);
    pass.setVertexBuffer(1, buffers.finish);
    pass.draw(corners);
    pass.setPipeline(pipes.ink);
    pass.setVertexBuffer(0, buffers.ink);
    pass.draw(of.ink.length / 4);
    pass.end();
    if (!this.many) return;
    const last = encoder.beginRenderPass({
      colorAttachments: [],
      depthStencilAttachment: { view: depth, depthLoadOp: "clear", depthStoreOp: "store", depthClearValue: 1 },
    });
    last.setPipeline(this.one);
    last.setBindGroup(0, bind(this.one, [this.many.depth.createView()], 6));
    last.draw(3);
    last.end();
  }
}
