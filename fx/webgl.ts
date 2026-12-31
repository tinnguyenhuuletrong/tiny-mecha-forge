// The renderer for old phones: WebGL2, which is OpenGL ES 3.0. No compute shader, no storage buffer, no picture with floats. It takes the
// same frame as webgpu.ts, after processor.ts, and draws it in one pass, straight to the screen.
//
//   Queue --> onProcessor --> [.. write living, draw ..] --> here
import type { Camera, Command, Shape, Source } from "./frame.ts";
import { PIPELINES } from "./frame.ts";
import { QUALITY, type Quality } from "./plan.ts";
import common from "./gles/common.glsl" with { type: "text" };
import finish from "./gles/finish.glsl" with { type: "text" };
import pixel from "./gles/pixel.glsl" with { type: "text" };
import vertex from "./gles/vertex.glsl" with { type: "text" };

/** The shader texts. Put your own functions behind `pixel`, or another `finish` in its place. */
export const GLSL = { common, finish, pixel, vertex };
/** A row of the pictures that hold births and poses: 128 x 4 numbers. */
const ROW = 128;
interface Kit {
  frame: Command[];
  buffers: Map<string, WebGLBuffer>;
  pictures: Map<string, WebGLTexture>;
  /** By batch: how the numbers of the living go into the vertex shader. */
  ways: Map<number, WebGLVertexArrayObject>;
  /** By batch: corners, instances, first corner. */
  args: Map<number, Uint32Array>;
}

export class GlRenderer {
  private readonly kits = new WeakMap<Source, Kit>();
  private readonly programs = new Map<string, WebGLProgram>();
  private readonly pipelines: Record<string, Shape>;
  private readonly code: typeof GLSL;
  constructor(
    private readonly gl: WebGL2RenderingContext,
    { code = GLSL, pipelines = PIPELINES }: { code?: typeof GLSL; pipelines?: Record<string, Shape> } = {},
  ) {
    this.pipelines = pipelines;
    this.code = code;
  }
  private program(name: string): WebGLProgram {
    const { gl, code } = this,
      had = this.programs.get(name);
    if (had) return had;
    const { entry, pixel = `${entry}Pixel` } = this.pipelines[name]!,
      p = gl.createProgram();
    for (const [type, text, main] of [
      [gl.VERTEX_SHADER, code.vertex, entry],
      [gl.FRAGMENT_SHADER, code.finish + code.pixel, pixel],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, `#version 300 es\n${code.common}${text}void main() { ${main}(); }`);
      gl.compileShader(s);
      gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(s)}`);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    gl.useProgram(p);
    for (const [i, block] of ["View", "Layer"].entries()) {
      const at = gl.getUniformBlockIndex(p, block);
      if (at !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, at, i); // the compiler drops what a shader does not read
    }
    for (const [i, picture] of ["records", "poses"].entries()) gl.uniform1i(gl.getUniformLocation(p, picture), i);
    this.programs.set(name, p);
    return p;
  }
  /** Asks for the frame and sends what is new. What this renderer cannot do, it does not ask for. */
  prepare(source: Source, camera: Camera, quality: Quality = { ...QUALITY.low, sort: true }) {
    const { gl } = this,
      kit: Kit = this.kits.get(source) ?? { frame: [], buffers: new Map(), pictures: new Map(), ways: new Map(), args: new Map() };
    this.kits.set(source, kit);
    kit.frame = source.frame(camera, { ...quality, soft: false, half: false });
    gl.bindVertexArray(null);
    for (const { op, buffer, batch, at, size, data } of kit.frame) {
      if (op === "dispatch") throw new Error("WebGL has no compute shaders. Give it onProcessor(player, queue) of processor.ts.");
      if (buffer === "order" || (op === "buffer" && buffer === "args")) continue; // the living are in order already
      const key = `${buffer}${batch}`,
        kind = buffer === "view" || buffer === "layer" ? gl.UNIFORM_BUFFER : gl.ARRAY_BUFFER;
      if (buffer === "records" || buffer === "poses") {
        if (op === "buffer") {
          const t = gl.createTexture()!;
          kit.pictures.set(key, t);
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, ROW, Math.ceil(size / 16 / ROW));
          for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
          continue;
        }
        const bits = new Uint32Array(data!.buffer, data!.byteOffset, data!.length);
        gl.bindTexture(gl.TEXTURE_2D, kit.pictures.get(key)!);
        for (let done = 0; done < size / 16;) {
          const from = at / 16 + done,
            n = Math.min(size / 16 - done, ROW - (from % ROW));
          gl.texSubImage2D(gl.TEXTURE_2D, 0, from % ROW, Math.floor(from / ROW), n, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, bits, done * 4);
          done += n;
        }
      } else if (op === "buffer") {
        const b = gl.createBuffer()!;
        kit.buffers.set(key, b);
        gl.bindBuffer(kind, b);
        gl.bufferData(kind, size, gl.DYNAMIC_DRAW);
      } else if (op === "write" && buffer === "args") kit.args.set(batch, data as Uint32Array);
      else if (op === "write") {
        gl.bindBuffer(kind, kit.buffers.get(key)!);
        // All new, so the driver need not wait for the last picture.
        if (buffer === "living") gl.bufferData(kind, data!, gl.STREAM_DRAW);
        else gl.bufferSubData(kind, at, data!);
      }
    }
  }
  private way(kit: Kit, batch: number, mesh: boolean): WebGLVertexArrayObject {
    const { gl } = this,
      had = kit.ways.get(batch);
    if (had) return had;
    const way = gl.createVertexArray()!;
    gl.bindVertexArray(way);
    if (mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, kit.buffers.get("mesh-1")!);
      for (const i of [0, 1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, kit.buffers.get(`living${batch}`)!);
    for (const i of [0, 1, 2, 3]) {
      gl.enableVertexAttribArray(2 + i);
      gl.vertexAttribDivisor(2 + i, 1);
      if (i < 3) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 64, i * 16);
      else gl.vertexAttribIPointer(2 + i, 4, gl.UNSIGNED_INT, 64, i * 16); // one of them is a whole number
    }
    kit.ways.set(batch, way);
    return way;
  }
  /** "opaque" after your solid things, "transparent" after your sky, both in the same pass. It leaves blend and cull off, depth on. */
  draw(source: Source, stage: "opaque" | "transparent") {
    const { gl } = this,
      kit = this.kits.get(source);
    for (const c of kit?.frame ?? []) {
      const [corners, count, first] = kit!.args.get(c.batch) ?? [];
      if (c.op !== "draw" || c.stage !== stage || !count) continue;
      const { topology, cull, depth, blend, mesh } = this.pipelines[c.pipeline!]!;
      gl.useProgram(this.program(c.pipeline!));
      gl.bindVertexArray(this.way(kit!, c.batch, !!mesh));
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, kit!.buffers.get(`view${c.batch}`)!);
      gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, kit!.buffers.get(`layer${c.batch}`)!);
      for (const [i, key] of [`records${c.batch}`, "poses-1"].entries()) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, kit!.pictures.get(key)!);
      }
      (cull === "back" ? gl.enable : gl.disable).call(gl, gl.CULL_FACE);
      (blend ? gl.enable : gl.disable).call(gl, gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LESS);
      gl.depthMask(depth === "write");
      gl.drawArraysInstanced(topology === "triangle-list" ? gl.TRIANGLES : gl.TRIANGLE_STRIP, first!, corners!, count);
    }
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }
  /** The lamps of this frame: place 3, how far it shines, colour 3, 0. */
  lights = (source: Source): Float32Array[] =>
    (this.kits.get(source)?.frame ?? []).filter((c) => c.op === "light").map((c) => c.data as Float32Array);
}
