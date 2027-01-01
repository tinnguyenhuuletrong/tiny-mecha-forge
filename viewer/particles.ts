// Draws a Player of fx/core.ts with three.js, for the hangar and the pictures. No compute shader here: core.ts works out
// every particle, and each layer is one instanced draw call. So this is also the simplest kind of port. fx/webgpu.ts is the fast one.
import * as THREE from "three";
import { CELLS, FIRE, HEAT, PUSH, bolt } from "../fx/extra/core.ts";
import { Air } from "../fx/extra/air.ts";
import { type Solid, nearest } from "../fx/extra/solids.ts";
import type { Vec3 } from "../fx/format.ts";
import { Sim, hits, tail } from "../fx/extra/sim.ts";
import type { Skinned } from "../fx/extra/skin.ts";
import { type Batch, INSTANCE, type Player, type Pose, RECORD, before, edge, motion } from "../fx/core.ts";
import { solidMesh } from "../fx/meshes.ts";
import { BENDS } from "../src/stage.ts";

const JOINTS = 12,
  /** Names of the numbers in a packed layer that the shaders need. */
  AT = { alpha: 31, glow: 35, add: 36, stretch: 38, face: 39, look: 40, long: 41, moves: 27, colorA: 28, colorB: 32 };
const COMMON = /* glsl */ `
  attribute vec4 place; attribute vec4 paint; attribute vec4 way; attribute vec4 more; attribute vec4 home;
  varying vec2 at; varying vec4 color; varying float id, k; varying vec3 lit;
  uniform float stretch, face;
  vec3 turn(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }`;
const SPRITE = /* glsl */ `${COMMON}
  void main() {
    vec3 x = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float tall = 1.0;
    if (face == 1.0) {
      y = normalize(way.xyz + vec3(0.0, 1e-5, 0.0));
      x = normalize(cross(y, place.xyz - cameraPosition) + vec3(1e-6, 0.0, 0.0));
      tall += stretch * length(way.xyz) / max(place.w, 1e-4);
    } else {
      if (face == 2.0) { x = turn(home, vec3(1.0, 0.0, 0.0)); y = turn(home, vec3(0.0, 1.0, 0.0)); }
      float c = cos(way.w), s = sin(way.w);
      vec3 u = x * c + y * s; y = y * c - x * s; x = u;
    }
    at = position.xy; color = paint; k = more.x; id = more.y; lit = (viewMatrix * vec4(0.45, 0.8, 0.4, 0.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz + (x * at.x + y * at.y * tall) * place.w, 1.0);
  }`;
const END = /* glsl */ `
    gl_FragColor = vec4(c.rgb * c.a, c.a * (1.0 - add)); // as light: stage.show() lets it glow and makes the screen colours
  }`;
// The looks of fx/draw.wgsl, line by line.
const NOISE = /* glsl */ `
  varying vec2 at; varying vec4 color; varying float id, k; varying vec3 lit; uniform float add, look;
  uint hash(uint n) { uint v = n * 747796405u + 2891336453u; uint w = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return (w >> 22u) ^ w; }
  float spot(ivec2 q) { return float(hash(uint(q.x + 512) + uint(q.y + 512) * 1031u) >> 8u) / 16777216.0; }
  float noise(vec2 p) {
    ivec2 i = ivec2(floor(p)); vec2 f = fract(p), s = f * f * (3.0 - 2.0 * f);
    return mix(mix(spot(i), spot(i + ivec2(1, 0)), s.x), mix(spot(i + ivec2(0, 1)), spot(i + ivec2(1, 1)), s.x), s.y);
  }`;
const PICTURE = /* glsl */ `${NOISE}
  void main() {
    float r = length(at), edge = fwidth(r); vec2 p;
    if (look == 0.0) { float s = clamp(1.0 - r * r, 0.0, 1.0); p = vec2(s * s, 1.0); }
    else if (look == 1.0) p = vec2(1.0 - smoothstep(1.0 - 2.0 * edge, 1.0, r), 1.0);
    else if (look == 2.0) { float d = clamp(1.0 - abs(r - 0.84) / 0.16, 0.0, 1.0); p = vec2(d * d, 1.0); }
    else if (look == 3.0) {
      float gap = 3.14159265 / (3.0 + floor(id * 3.0)), turn = atan(at.y, at.x) / gap, ray = floor(turn + 0.5), off = (turn - ray) * gap;
      float along = r * cos(off) / mix(1.0, 0.62, mod(ray, 2.0)), thin = clamp(1.0 - abs(r * sin(off)) / max(0.12 * (1.0 - along), 1e-4), 0.0, 1.0), core = clamp(1.0 - r / 0.42, 0.0, 1.0);
      p = vec2(min(1.0, thin * 1.6 + core * core * 2.0), 1.0 + 2.0 * core);
    } else if (look == 4.0) {
      vec2 q = at * 2.3 + id * 97.0;
      float bumps = noise(q) * 0.65 + noise(q * 2.1) * 0.35, body = 1.0 - r + (bumps - 0.5) * 0.55, eaten = smoothstep(0.45, 1.0, k) * 0.7;
      vec3 ball = normalize(vec3(at + (bumps - 0.5) * 0.8, sqrt(max(0.05, 1.0 - r * r))));
      p = vec2(smoothstep(eaten + 0.1, eaten + 0.22, body), mix(0.55, 1.05, smoothstep(-0.15, 0.25, dot(ball, lit))));
    } else {
      float y = at.y * 0.5 + 0.5, w = clamp(1.0 - abs(at.x) / max(0.04, sqrt(y) * (1.0 - smoothstep(0.8, 1.0, y))), 0.0, 1.0);
      p = vec2(w * y, 1.0 + w * y);
    }
    vec4 c = vec4(color.rgb * p.y, color.a * p.x);${END}`;
const TRAIL = /* glsl */ `${COMMON}
  uniform float bolt;
  void main() {
    vec3 side = normalize(cross(way.xyz + vec3(0.0, 1e-5, 0.0), place.xyz - cameraPosition) + vec3(1e-6, 0.0, 0.0));
    at = position.xy; color = paint; k = length(way.xyz); id = 0.0; lit = vec3(0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz + side * at.x * place.w * (1.0 - at.y * (1.0 - bolt)), 1.0);
  }`;
const TRAIL_PIXEL = /* glsl */ `
  varying vec2 at; varying vec4 color; uniform float add, bolt;
  void main() { float across = max(0.0, 1.0 - at.x * at.x); vec4 c = vec4(color.rgb * (1.0 + across), color.a * across * (1.0 - at.y * (1.0 - bolt)));${END}`;
/** It gives no colour: how far the picture behind it is moved, in shares of the picture. */
const BEND = /* glsl */ `${COMMON}
  varying vec2 wide;
  void main() {
    vec4 middle = projectionMatrix * viewMatrix * vec4(place.xyz, 1.0);
    at = position.xy; color = paint; k = more.x; id = more.y; lit = vec3(0.0);
    wide = place.w * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / middle.w * 0.5;
    gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * at.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * at.y) * place.w, 1.0);
  }`;
const RIBBON = /* glsl */ `${COMMON}
  void main() { at = position.xy; color = paint; k = place.w; id = 0.0; lit = vec3(0.0); gl_Position = projectionMatrix * viewMatrix * vec4(place.xyz, 1.0); }`;
const RIBBON_PIXEL = /* glsl */ `${NOISE}
  uniform vec3 colorA, colorB;
  void main() {
    float x = at.x * 0.5 + 0.5, lines = noise(vec2(x * 17.0, 0.5)) * 0.6 + noise(vec2(x * 41.0, 7.5)) * 0.4, tip = smoothstep(0.86, 0.94, x) * (1.0 - k * k);
    float body = smoothstep(0.0, 0.7, x) * mix(1.0, smoothstep(k - 0.15, k + 0.15, lines), smoothstep(0.0, 0.3, k));
    vec4 c = vec4(mix(colorB, colorA, tip) * color.rgb, color.a * max(body, tip) * (1.0 - smoothstep(0.97, 1.0, x)));${END}`;
const BEND_PIXEL = /* glsl */ `${NOISE}
  varying vec2 wide; uniform float push, now;
  void main() {
    float r = length(at), d; vec2 way;
    if (look == 2.0) { d = clamp(1.0 - abs(r - 0.8) / 0.2, 0.0, 1.0); way = -at / max(r, 1e-3) * d * d * (3.0 - 2.0 * d); }
    else if (look == 1.0) { d = clamp(1.0 - r, 0.0, 1.0); way = -at / (r * r) * d * d * 0.3 * smoothstep(0.14, 0.17, r); }
    else { vec2 q = at * 2.0 + id * 97.0 - vec2(0.0, now * 1.7); d = clamp(1.0 - r * r, 0.0, 1.0); way = (vec2(noise(q), noise(q + 31.7)) - 0.5) * 2.0 * d; }
    gl_FragColor = vec4(way * wide * push * color.a, 0.0, 0.0);
  }`;
// The two round ones of fx/extra/volume.wgsl. Here nobody knows what stands in front of them, so a cloud is cut where its middle is,
// and of the shield there is only the wall in front.
const BALL = /* glsl */ `${COMMON}
  varying vec3 world; varying vec4 middle; varying vec4 rot;
  void main() {
    vec3 to = place.xyz - cameraPosition; float far = length(to);
    vec3 x = normalize(cross(to, vec3(0.0, 1.0, 1e-4))), y = normalize(cross(x, to));
    at = position.xy; color = paint; k = more.x; id = more.y; lit = normalize(vec3(0.45, 0.8, 0.4)); middle = place; rot = home;
    world = place.xyz + (x * at.x + y * at.y) * place.w * min(6.0, 1.0 / sqrt(max(1e-3, 1.0 - place.w * place.w / (far * far))));
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }`;
const LINE = /* glsl */ `${NOISE}
  varying vec3 world; varying vec4 middle; varying vec4 rot;`;
const CLOUD_PIXEL = /* glsl */ `${LINE}
  uniform vec3 colorA, colorB; uniform float fire;
  float noise3(vec3 p) {
    uvec3 i = uvec3(ivec3(floor(p)) + 4096); vec3 f = fract(p), s = f * f * (3.0 - 2.0 * f); float h[8];
    for (uint j = 0u; j < 8u; j++) h[j] = float(hash(i.x + (j & 1u) + (i.y + ((j >> 1u) & 1u)) * 1031u + (i.z + (j >> 2u)) * 5563u) >> 8u) / 16777216.0;
    vec4 a = mix(vec4(h[0], h[2], h[4], h[6]), vec4(h[1], h[3], h[5], h[7]), s.x); vec2 b = mix(a.xz, a.yw, s.y); return mix(b.x, b.y, s.z);
  }
  vec2 thick(vec3 q) {
    float r = length(q); if (r > 1.0) return vec2(0.0);
    vec3 p = q * 1.9 + id * vec3(61.0, 37.0, 83.0) - vec3(0.0, k * 1.1, 0.0);
    float folds = abs(noise3(p) * 2.0 - 1.0) * 0.55 + abs(noise3(p * 2.3 + 11.3) * 2.0 - 1.0) * 0.3 + noise3(p * 5.1 + 3.7) * 0.15;
    return vec2(smoothstep(0.0, 0.22, 1.0 - r + folds * 0.95 - 0.5 - smoothstep(0.45, 1.0, k) * 0.7), folds);
  }
  void main() {
    vec3 way = normalize(world - cameraPosition), eye = (cameraPosition - middle.xyz) / middle.w;
    float b = dot(eye, way), d = b * b - dot(eye, eye) + 1.0; if (d < 0.0) discard;
    float stride = 2.0 / 28.0, end = -b + sqrt(d), t = max(-b - sqrt(d), 0.0) + stride * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float open = 1.0, heat = fire * (1.0 - smoothstep(0.05, 0.55, k)); vec3 light = vec3(0.0);
    for (int n = 0; n < 28 && t < end && open > 0.02; n++, t += stride) {
      vec3 q = eye + way * t; vec2 here = thick(q); if (here.x <= 0.0) continue;
      float sun = clamp(0.5 + (here.x - thick(q + lit * 0.22).x) * 0.8 + q.y * 0.25, 0.0, 1.0), hot = clamp(heat * (1.35 - length(q) * 0.55 - here.y * 1.15), 0.0, 1.0);
      vec3 c = colorA * mix(0.22, 1.15, sun) + (colorB * 5.0 * hot + vec3(5.0, 4.0, 2.6) * hot * hot * hot * hot) * hot;
      float cover = 1.0 - exp(-here.x * color.a * stride * 16.0); light += c * cover * open; open *= 1.0 - cover;
    }
    gl_FragColor = vec4(light, 1.0 - open);
  }`;
const SHIELD_PIXEL = /* glsl */ `${LINE}
  uniform float cells; uniform mat4 projectionMatrix;
  vec3 turn(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
  float cell(vec3 p) {
    const vec3 fold = vec3(-0.5, -0.809017, 0.309017), face = vec3(0.0, 0.356822, 0.934172), v = vec3(0.866025, -0.467086, 0.178411);
    for (int j = 0; j < 6; j++) { p.xy = abs(p.xy); p -= 2.0 * min(0.0, dot(p, fold)) * fold; }
    p.xy = abs(p.xy);
    vec2 x = (vec2(dot(p, cross(face, v)), dot(p, v)) / dot(p, face) - vec2(0.0, 0.763932)) * cells / 1.323169, r = vec2(1.0, 1.7320508);
    vec2 a = mod(x, r) - r / 2.0, b = mod(x - r / 2.0, r) - r / 2.0, g = abs(dot(a, a) < dot(b, b) ? a : b);
    return 0.5 - max(g.x, dot(g, vec2(0.5, 0.8660254)));
  }
  void main() {
    vec3 way = normalize(world - cameraPosition), eye = (cameraPosition - middle.xyz) / middle.w;
    float b = dot(eye, way), d = b * b - dot(eye, eye) + 1.0, t = -b - sqrt(max(d, 0.0)); vec3 n = normalize(eye + way * t);
    float off = cell(n), wide = fwidth(off), rim = pow(1.0 - abs(dot(n, way)), 3.0);
    if (d < 0.0 || t < 0.0) discard;
    float lines = (1.0 - smoothstep(0.03, 0.05 + wide * 1.5, off)) * clamp(0.6 / (1.0 + wide * 14.0) + 0.25, 0.0, 1.0);
    float far = acos(clamp(dot(n, turn(rot, vec3(0.0, 0.0, 1.0))), -1.0, 1.0)) / 3.14159265, wave = (1.0 - smoothstep(0.0, 0.24, abs(far - k * 1.5))) * (1.0 - far * 0.7);
    float hit = exp(-far * far * 60.0) * (1.0 - smoothstep(0.0, 0.5, k)), sum = rim * 0.5 + lines * (0.16 + wave * 1.9 + hit * 3.0) + wave * 0.16 + hit * 1.2;
    vec4 front = projectionMatrix * viewMatrix * vec4(cameraPosition + way * t * middle.w, 1.0); gl_FragDepth = front.z / front.w * 0.5 + 0.5;
    vec4 c = vec4(color.rgb, color.a * sum);${END}`;
const MARK_PIXEL = /* glsl */ `${LINE}
  uniform vec3 colorA, colorB; uniform float heat; uniform mat4 projectionMatrix;
  vec3 turn(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
  void main() {
    vec4 back = vec4(-rot.xyz, rot.w); vec3 eye = turn(back, (cameraPosition - middle.xyz) / middle.w), way = turn(back, normalize(world - cameraPosition));
    float t = -eye.z / way.z, r = length(eye.xy + way.xy * t); if (t < 0.0 || r > 1.0) discard;
    vec2 q = (eye.xy + way.xy * t) * middle.w; float own = id * 71.0;
    float rough = noise(q * 5.0 + own) * 0.6 + noise(q * 13.0 + own) * 0.4, soot = 1.0 - smoothstep(0.25, 0.95, r + (rough - 0.5) * 0.7);
    vec2 bow = vec2(noise(q * 4.0 + own + 20.0), noise(q * 4.0 + own + 50.0)) * 0.35;
    float crack = pow(1.0 - abs(noise((q + bow) * 6.0 + own) * 2.0 - 1.0), 14.0) + 0.6 * pow(1.0 - abs(noise((q + bow) * 13.0 + own) * 2.0 - 1.0), 14.0);
    float hot = heat * clamp(1.2 - r * 1.5, 0.0, 1.0) * exp(-k * 5.0), a = soot * color.a;
    vec4 front = projectionMatrix * viewMatrix * vec4(cameraPosition + normalize(world - cameraPosition) * (t * middle.w - 0.01), 1.0); gl_FragDepth = front.z / front.w * 0.5 + 0.5;
    gl_FragColor = vec4(colorA * 0.5 * a + (colorB * 6.0 * crack * hot + colorB * 1.6 * hot * hot * (1.0 - r)) * color.a, a);
  }`;
const GATE_PIXEL = /* glsl */ `${LINE}
  uniform vec3 colorA, colorB; uniform float now, glow; uniform mat4 projectionMatrix;
  vec3 turn(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
  void main() {
    vec4 back = vec4(-rot.xyz, rot.w); vec3 eye = turn(back, (cameraPosition - middle.xyz) / middle.w), way = turn(back, normalize(world - cameraPosition));
    float t = -eye.z / way.z; vec2 p = eye.xy + way.xy * t; float r = length(p), own = id * 71.0; if (t < 0.0 || r > 1.0) discard;
    float a = atan(p.y, p.x) + r * 2.5 - now * 3.0, flame = noise(vec2(cos(a), sin(a)) * 3.0 + own) * 0.65 + noise(vec2(cos(a * 2.0), sin(a * 2.0)) * 4.0 + own) * 0.35;
    float edge = 0.74 + (flame - 0.5) * 0.3, inside = 1.0 - smoothstep(edge - 0.05, edge, r), rim = exp(-abs(r - edge) * 24.0) + 0.35 * exp(-abs(r - edge) * 7.0) * flame;
    vec3 deep = vec3(0.0);
    for (float n = 1.0; n < 5.0; n += 1.0) {
      vec2 q = p + way.xy / max(abs(way.z), 0.2) * n * 0.3; float b = atan(q.y, q.x) + length(q) * 4.0 - now * (2.4 - n * 0.4), arms = noise(vec2(cos(b), sin(b)) * (1.5 + n * 0.5) + own + n * 9.0);
      deep += colorB * (arms * arms * arms * 1.5 + 0.5 * exp(-dot(q, q) * (9.0 - n))) / n;
    }
    float cover = max(inside, clamp(rim, 0.0, 1.0)) * color.a, open = 1.0 - smoothstep(0.75, 0.98, r);
    vec4 front = projectionMatrix * viewMatrix * vec4(cameraPosition + normalize(world - cameraPosition) * (t * middle.w - 0.01), 1.0); gl_FragDepth = front.z / front.w * 0.5 + 0.5;
    gl_FragColor = vec4((colorA * glow * rim + deep * inside) * color.a * open, cover * open);
  }`;
const BEAM_PIXEL = /* glsl */ `${NOISE}
  uniform float now, heat;
  void main() {
    float x = at.x, edge = 1.0 - x * x, y = at.y * k, heart = exp(-x * x * 60.0);
    float a = abs(x - 1.5 * (noise(vec2(y * 3.0 - now * 17.0, 0.5)) - 0.5)), b = abs(x - 1.1 * (noise(vec2(y * 5.0 - now * 23.0, 7.5)) - 0.5));
    float sum = heart * 1.6 + (exp(-a * a * 260.0) + exp(-b * b * 400.0) * 0.7) * edge * 0.6 + edge * edge * edge * 0.28;
    vec4 c = vec4(color.rgb + vec3(1.5 * heat) * heart, color.a * sum * smoothstep(0.0, 0.12, y));${END}`;
/** The processor does the sums here, so each layer with a memory has at most so many. On a graphics chip there are all of them. */
const MOST = 6000;
const SHADERS = {
  cloud: [BALL, CLOUD_PIXEL],
  shield: [BALL, SHIELD_PIXEL],
  bend: [BEND, BEND_PIXEL],
  mark: [BALL, MARK_PIXEL],
  gate: [BALL, GATE_PIXEL],
  beam: [TRAIL, BEAM_PIXEL],
  sprite: [SPRITE, PICTURE],
  trail: [TRAIL, TRAIL_PIXEL],
  ribbon: [RIBBON, RIBBON_PIXEL],
} as const;

interface Drawn {
  object: THREE.Mesh;
  data: Record<string, THREE.InstancedBufferAttribute | THREE.BufferAttribute>;
  own: Float32Array<ArrayBuffer>;
  sim?: Sim;
  count?: number;
}
export class Particles {
  readonly group = new THREE.Group();
  private readonly drawn = new Map<Batch, Drawn>();
  private readonly air = new Air();
  /** What stands there: sparks and smoke hit it. */
  around: readonly Solid[] = [];
  /** The lamps of the effects. A few are enough: the brightest win. */
  private readonly lamps = Array.from({ length: 3 }, () => new THREE.PointLight("#fff", 0, 1, 1.5));
  constructor() {
    this.group.add(...this.lamps);
  }
  private make(b: Batch): Drawn {
    const { draw } = b.layer,
      as = b.part && b.layer.extra?.draw?.as,
      sim = b.part && b.layer.extra?.sim ? new Sim(b, MOST) : undefined,
      room = sim?.room ?? b.room,
      g = new THREE.InstancedBufferGeometry(),
      number = (i: number) => ({ value: b.packed[i]! }),
      color = (i: number) => ({ value: new THREE.Vector3(...b.packed.subarray(i, i + 3)) }),
      data: Drawn["data"] = {};
    let object: THREE.Mesh;
    if (draw.as === "light") throw new Error("A lamp has no shape.");
    if (draw.as === "mesh") {
      const xyz = new THREE.InterleavedBuffer(solidMesh(draw.mesh), 6),
        solid = new THREE.BufferGeometry(),
        glow = b.packed[AT.glow]! > 1;
      solid.setAttribute("position", new THREE.InterleavedBufferAttribute(xyz, 3, 0));
      solid.setAttribute("normal", new THREE.InterleavedBufferAttribute(xyz, 3, 3));
      object = new THREE.InstancedMesh(solid, glow ? new THREE.MeshBasicMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.5 }), room);
      object.castShadow = !glow;
    } else {
      const strip = draw.as !== "sprite",
        joints = draw.as === "trail" ? JOINTS : 2,
        [vertexShader, fragmentShader] = SHADERS[as && as !== "bolt" ? as : draw.as],
        corners: number[] = [],
        index: number[] = [];
      for (let j = 0; j < joints; j++) {
        const y = strip ? j / (joints - 1) : j * 2 - 1;
        corners.push(-1, y, 0, 1, y, 0);
        if (j) index.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2, j * 2 - 1, j * 2 + 1);
      }
      if (strip) {
        // Each joint of each strip has a place of its own, so this one is a plain mesh.
        const many = room * joints * 2,
          at = new Float32Array(many * 3),
          all: number[] = [];
        for (let i = 0; i < room; i++) {
          at.set(corners, i * corners.length);
          all.push(...index.map((v) => v + i * joints * 2));
        }
        g.setAttribute("position", new THREE.BufferAttribute(at, 3));
        g.setIndex(all);
        g.instanceCount = 1;
        for (const n of ["place", "paint", "way"]) data[n] = new THREE.BufferAttribute(new Float32Array(many * 4), 4);
      } else {
        g.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
        g.setIndex(index);
        for (const n of ["place", "paint", "way", "more", "home"]) data[n] = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
      }
      for (const [n, a] of Object.entries(data)) g.setAttribute(n, a.setUsage(THREE.DynamicDrawUsage));
      object = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms: {
            colorA: color(AT.colorA),
            colorB: color(AT.colorB),
            stretch: number(AT.stretch),
            face: number(AT.face),
            add: number(AT.add),
            look: number(AT.look),
            push: { value: b.packed[PUSH] ?? 0 },
            now: { value: 0 },
            bolt: { value: as === "bolt" || as === "beam" ? 1 : 0 },
            heat: { value: b.packed[HEAT] ?? 0 },
            fire: { value: b.packed[FIRE] ?? 0 },
            glow: number(AT.glow),
            cells: { value: b.packed[CELLS] ?? 0 },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          premultipliedAlpha: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        }),
      );
      if (as === "bend") object.layers.set(BENDS);
    }
    object.frustumCulled = false;
    object.renderOrder = 10 + b.index;
    object.raycast = () => {};
    this.group.add(object);
    const made = { object, data, own: new Float32Array(room * INSTANCE), sim };
    this.drawn.set(b, made);
    return made;
  }
  /** Those with a memory go on, up to now. update() does it too: call this only when time passes and nobody makes a picture. */
  step(player: Player) {
    const skins = new Set(player.playing.flatMap(({ pose }) => (pose as Skinned).skin ?? []));
    let walls: ReturnType<typeof hits>[] | undefined, balls: ReturnType<Air["step"]> | undefined;
    for (const b of player.batches) {
      if (!b.part || !b.layer.extra?.sim || b.head === b.tail) continue;
      const d = this.drawn.get(b) ?? this.make(b);
      balls ??= this.air.step(player);
      walls ??= [...skins].map(hits);
      const o = ((b.head - 1) % b.room) * RECORD;
      d.count = d.sim!.step(
        player,
        {
          hit: (p) => walls!.reduce<ReturnType<ReturnType<typeof hits>>>((h, w) => h ?? w(p), undefined),
          balls,
          boxes: nearest(this.around, b.records.subarray(o, o + 3) as unknown as Vec3),
        },
        d.own,
      ).count;
    }
  }
  /** Before each picture. */
  update(player: Player, eye: THREE.Vector3) {
    this.step(player);
    for (const b of player.batches) {
      if (b.layer.draw.as === "light") continue;
      const d = this.drawn.get(b) ?? this.make(b),
        count = d.sim ? (b.head > b.tail ? d.count! : 0) : player.instances(b, d.own).count;
      d.object.visible = count > 0;
      if (!count) continue;
      const { now } = (d.object.material as Partial<THREE.ShaderMaterial>).uniforms ?? {};
      if (now) now.value = player.now;
      const rows = Array.from({ length: count }, (_, i) => d.own.subarray(i * INSTANCE, i * INSTANCE + INSTANCE)),
        far = (r: Float32Array) => (r[0]! - eye.x) ** 2 + (r[1]! - eye.y) ** 2 + (r[2]! - eye.z) ** 2;
      if (b.layer.draw.as === "sprite" && !b.packed[AT.add]) rows.sort((x, y) => far(y) - far(x));
      if (b.layer.draw.as === "mesh") this.solids(d.object as THREE.InstancedMesh, rows, b);
      else if (b.layer.draw.as === "trail") this.trails(d, rows, b, player);
      else if (b.layer.draw.as === "ribbon") this.ribbon(d, rows, b, player);
      else {
        const { place, paint, way, more, home } = d.data;
        rows.forEach((r, i) => {
          place!.array.set(r.subarray(0, 4), i * 4);
          paint!.array.set(r.subarray(4, 8), i * 4);
          way!.array.set(r.subarray(8, 12), i * 4);
          more!.array.set(r.subarray(12, 14), i * 4);
          home!.array.set(this.home(b, r, player).rot, i * 4);
        });
        (d.object.geometry as THREE.InstancedBufferGeometry).instanceCount = count;
      }
      for (const a of Object.values(d.data)) a.needsUpdate = true;
    }
    const lit = player.lamps().sort((a, b) => Math.max(...b.color) * b.reach - Math.max(...a.color) * a.reach);
    this.lamps.forEach((l, i) => {
      const s = lit[i];
      l.intensity = s ? 1 : 0;
      if (!s) return;
      l.position.set(...s.pos);
      l.color.setRGB(...s.color);
      l.distance = s.reach;
    });
  }
  /** Where the emitter of a particle is, or was. */
  private home(b: Batch, r: Float32Array, player: Player): Pose {
    const o = new Uint32Array(r.buffer, r.byteOffset)[14]! * RECORD,
      { records } = b;
    if (b.packed[AT.moves]) return player.poses[new Int32Array(records.buffer)[o + 13]!]!;
    return {
      pos: [records[o]!, records[o + 1]!, records[o + 2]!],
      rot: [records[o + 4]!, records[o + 5]!, records[o + 6]!, records[o + 7]!],
      scale: records[o + 12]!,
    };
  }
  private solids(object: THREE.InstancedMesh, rows: Float32Array[], b: Batch) {
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0);
    rows.forEach((r, i) => {
      if (b.packed[AT.face]) q.setFromUnitVectors(up, new THREE.Vector3(r[8], r[9], r[10]).normalize());
      else {
        const z = r[13]! * 2 - 1,
          a = r[13]! * 157,
          s = Math.sqrt(1 - z * z);
        q.setFromAxisAngle(new THREE.Vector3(s * Math.cos(a), s * Math.sin(a), z), r[11]!);
      }
      object.setMatrixAt(i, m.compose(new THREE.Vector3(r[0], r[1], r[2]), q, new THREE.Vector3().setScalar(r[3]!)));
      object.setColorAt(i, new THREE.Color(r[4]!, r[5]!, r[6]!));
    });
    object.count = rows.length;
    object.instanceMatrix.needsUpdate = true;
    object.instanceColor!.needsUpdate = true;
  }
  private trails({ object, data }: Drawn, rows: Float32Array[], b: Batch, player: Player) {
    const { place, paint, way: along } = data,
      bits = new Uint32Array(b.records.buffer);
    rows.forEach((r, i) => {
      const o = new Uint32Array(r.buffer, r.byteOffset)[14]! * RECORD,
        home = this.home(b, r, player);
      const at = b.part && b.layer.extra?.draw?.as === "bolt" ? Array.from({ length: JOINTS }, (_, j) => bolt(b.records, o / RECORD, j, player.ticks)) : undefined; // prettier-ignore
      const way = b.part && b.layer.extra?.draw?.as === "beam" && new THREE.Vector3(0, 0, b.records[o + 8]!).applyQuaternion(new THREE.Quaternion(...home.rot)).toArray(); // prettier-ignore
      for (let j = 0; j < JOINTS; j++) {
        const { pos, vel } = way ? { pos: home.pos.map((c, n) => c + (way[n]! * j) / (JOINTS - 1)), vel: way } : at ? { pos: at[j]!, vel: at[Math.min(j + 1, JOINTS - 1)]!.map((v, i) => v - at[Math.max(0, j - 1)]![i]!) } : b.part && b.layer.extra?.sim ? { pos: tail(b.packed, r, j / (JOINTS - 1), r[12]! * r[15]!), vel: r.subarray(8, 11) } : (b.part?.motion ?? motion)(b.packed, bits[o + 11]!, Math.max(0, r[12]! * r[15]! - (j / (JOINTS - 1)) * b.packed[AT.long]!), home, [b.records[o + 8]!, b.records[o + 9]!, b.records[o + 10]!], b.records[o + 15]!); // prettier-ignore
        for (const side of [0, 1]) {
          const v = ((i * JOINTS + j) * 2 + side) * 4;
          place!.array.set([...pos, r[3]!], v);
          paint!.array.set(r.subarray(4, 8), v);
          if (way && !b.records[o + 9]) paint!.array[v + 3]! *= 1 - THREE.MathUtils.smoothstep(j / (JOINTS - 1), 0.8, 1); // nothing stands at its end
          along!.array.set(vel, v);
        }
      }
    });
    object.geometry.setDrawRange(0, rows.length * (JOINTS - 1) * 6);
  }
  private ribbon({ object, data }: Drawn, rows: Float32Array[], b: Batch, player: Player) {
    const { place, paint } = data,
      light = b.packed[AT.glow]!;
    rows.forEach((r, i) => {
      const own = new Uint32Array(r.buffer, r.byteOffset)[14]!;
      for (const [j, at] of [own, before(b.records, own)].entries()) {
        const { tip, end, k, paint: p } = edge(b.packed, b.records, at, player.ticks);
        for (const [side, pos] of [end, tip].entries()) {
          const v = ((i * 2 + j) * 2 + side) * 4;
          place!.array.set([...pos, k], v);
          paint!.array.set([p[0]! * light, p[1]! * light, p[2]! * light, p[3]! * b.packed[AT.alpha]!], v);
        }
      }
    });
    object.geometry.setDrawRange(0, rows.length * 6);
  }
  /** Is there something now that bends the picture? */
  get bends() {
    return [...this.drawn.values()].some((d) => d.object.visible && d.object.layers.mask === 1 << BENDS);
  }
  dispose() {
    this.group.removeFromParent();
    for (const { object } of this.drawn.values()) {
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    }
  }
}
/** Where a node is, for a cue. Its size is not the size of the effect: a tank makes its gun big, and hides the hands. */
export function poseOf(o: THREE.Object3D | undefined): Pose | undefined {
  if (!o) return undefined;
  const pos = new THREE.Vector3(),
    rot = new THREE.Quaternion(),
    scale = new THREE.Vector3();
  o.updateWorldMatrix(true, false);
  o.matrixWorld.decompose(pos, rot, scale);
  if (Math.abs(scale.x) < 0.01) return undefined; // folded away, like the hands of a ship. Below 0 it is a mirrored piece
  return { pos: pos.toArray(), rot: [rot.x, rot.y, rot.z, rot.w] };
}
