// The game of host.ts for an old phone: WebGL2, the particles worked out on the processor, one pass, no bloom.
import type { Player } from "../core.ts";
import { type Camera, PIPELINES, Queue, type Source } from "../frame.ts";
import type { Pass, Quality } from "../plan.ts";
import { onProcessor } from "../processor.ts";
import { GLSL, GlRenderer } from "../webgl.ts";
import { comic, timed } from "./host.ts";
import toon from "./toon.glsl" with { type: "text" };

const VERTEX = `#version 300 es
  uniform mat4 matrix;
  out vec3 world, normal;
  void main() {
    int v = gl_VertexID;
    if (v < 6) {
      vec2 q = vec2[](vec2(-1, -1), vec2(-1, 1), vec2(1, -1), vec2(1, -1), vec2(-1, 1), vec2(1, 1))[v] * 14.0;
      world = vec3(q.x, 0.0, q.y);
      normal = vec3(0.0, 1.0, 0.0);
    } else {
      int face = (v - 6) / 6, axis = face % 3;
      vec2 q = vec2[](vec2(-1, -1), vec2(1, -1), vec2(-1, 1), vec2(1, -1), vec2(1, 1), vec2(-1, 1))[(v - 6) % 6];
      vec3 p = vec3(0.0), n = vec3(0.0);
      p[axis] = n[axis] = face < 3 ? 1.0 : -1.0;
      p[(axis + 1) % 3] = q.x;
      p[(axis + 2) % 3] = q.y;
      world = p * vec3(0.25, 0.45, 0.25) + vec3(-0.75, 0.45, -1.0);
      normal = n;
    }
    gl_Position = matrix * vec4(world, 1.0);
    gl_Position.z = gl_Position.z * 2.0 - gl_Position.w;
  }`,
  PIXEL = `#version 300 es
  precision highp float;
  uniform vec3 sun, eye;
  uniform vec4 lamps[16]; // two for each: place and reach, colour
  uniform int count;
  in vec3 world, normal;
  out vec4 result;
  ${GLSL.finish}
  void main() {
    vec2 g = abs(fract(world.xz) - 0.5);
    float line = world.y < 0.001 ? smoothstep(0.485, 0.495, max(g.x, g.y)) : 0.0;
    vec3 light = vec3(0.35) + 0.6 * max(0.0, dot(normal, sun));
    for (int n = 0; n < count; n++) {
      vec3 to = lamps[n * 2].xyz + vec3(0.0, 0.15, 0.0) - world;
      float d = length(to);
      light += lamps[n * 2 + 1].rgb * pow(max(0.0, 1.0 - d / lamps[n * 2].w), 2.0) * (0.3 + 0.7 * max(0.0, dot(normal, to / d)));
    }
    vec3 base = mix(vec3(0.16, 0.19, 0.24), vec3(0.24, 0.28, 0.34), line) * light;
    result = vec4(finish(mix(vec3(0.045, 0.06, 0.09), base, exp(-length(world - eye) * 0.07))), 1.0);
  }`,
  /** The sky of host.ts after `finish`. */
  SKY = [0.045, 0.06, 0.09].map((c) => ((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14)) ** (1 / 2.2)) as [number, number, number];

export class OldHost {
  toon = false;
  /** It has no other way. */
  readonly processor = true;
  readonly busy = { work: 0 };
  readonly passes: Pass[] = [{ steps: ["opaque", "transparent"], target: "screen", clear: true, depth: "write", keepDepth: false }];
  private player!: Player;
  private source!: Source;
  private readonly fx: GlRenderer;
  private readonly floor: WebGLProgram;
  private constructor(private readonly gl: WebGL2RenderingContext) {
    this.fx = new GlRenderer(gl, {
      code: { ...GLSL, pixel: GLSL.pixel + toon },
      pipelines: { ...PIPELINES, toon: { ...PIPELINES.sprite, pixel: "toonPixel" } },
    });
    this.floor = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, PIXEL],
    ] as const) {
      // prettier-ignore
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(this.floor, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)!);
    }
    gl.linkProgram(this.floor);
  }
  static create(canvas: HTMLCanvasElement): OldHost {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
    if (!gl) throw new Error("This browser has no WebGL2.");
    return new OldHost(gl);
  }
  use(player: Player) {
    this.player = player;
    this.source = comic(timed(onProcessor(player, new Queue(player)), this.busy), () => this.toon);
  }
  draw(cam: Camera, quality: Quality) {
    const { gl, fx, source, floor } = this,
      at = (name: string) => gl.getUniformLocation(floor, name);
    this.player.share = quality.share;
    fx.prepare(source, cam, quality);
    const lamps = fx.lights(source).slice(0, 8);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(...SKY, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(floor);
    gl.uniformMatrix4fv(at("matrix"), false, cam.matrix);
    gl.uniform3fv(at("sun"), cam.sun);
    gl.uniform3fv(at("eye"), cam.eye);
    gl.uniform1i(at("count"), lamps.length);
    if (lamps.length)
      gl.uniform4fv(
        at("lamps"),
        lamps.flatMap((l) => [...l]),
      );
    gl.drawArrays(gl.TRIANGLES, 0, 6 + 36);
    fx.draw(source, "opaque");
    fx.draw(source, "transparent");
  }
  times = async () => null;
}
