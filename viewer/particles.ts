// Draws a Player of fx/core.ts with three.js, for the hangar and the pictures. No compute shader here: core.ts works out
// every particle, and each layer is one instanced draw call. So this is also the simplest kind of port. fx/webgpu.ts is the fast one.
import * as THREE from "three";
import { PUSH, bolt } from "../fx/extra/core.ts";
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
    at = position.xy; color = paint; k = 0.0; id = 0.0; lit = vec3(0.0);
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
    else { vec2 q = at * 2.0 + id * 97.0 - vec2(0.0, now * 1.7); d = clamp(1.0 - r * r, 0.0, 1.0); way = (vec2(noise(q), noise(q + 31.7)) - 0.5) * 2.0 * d; }
    gl_FragColor = vec4(way * wide * push * color.a, 0.0, 0.0);
  }`;
const SHADERS = { bend: [BEND, BEND_PIXEL], sprite: [SPRITE, PICTURE], trail: [TRAIL, TRAIL_PIXEL], ribbon: [RIBBON, RIBBON_PIXEL] } as const;

interface Drawn {
  object: THREE.Mesh;
  data: Record<string, THREE.InstancedBufferAttribute | THREE.BufferAttribute>;
  own: Float32Array<ArrayBuffer>;
}
export class Particles {
  readonly group = new THREE.Group();
  private readonly drawn = new Map<Batch, Drawn>();
  /** The lamps of the effects. A few are enough: the brightest win. */
  private readonly lamps = Array.from({ length: 3 }, () => new THREE.PointLight("#fff", 0, 1, 1.5));
  constructor() {
    this.group.add(...this.lamps);
  }
  private make(b: Batch): Drawn {
    const { draw } = b.layer,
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
      object = new THREE.InstancedMesh(solid, glow ? new THREE.MeshBasicMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.5 }), b.room);
      object.castShadow = !glow;
    } else {
      const strip = draw.as !== "sprite",
        joints = draw.as === "trail" ? JOINTS : 2,
        bends = b.layer.extra?.draw?.as === "bend" && !!b.part,
        [vertexShader, fragmentShader] = SHADERS[bends ? "bend" : draw.as],
        corners: number[] = [],
        index: number[] = [];
      for (let j = 0; j < joints; j++) {
        const y = strip ? j / (joints - 1) : j * 2 - 1;
        corners.push(-1, y, 0, 1, y, 0);
        if (j) index.push(j * 2 - 2, j * 2 - 1, j * 2, j * 2, j * 2 - 1, j * 2 + 1);
      }
      if (strip) {
        // Each joint of each strip has a place of its own, so this one is a plain mesh.
        const many = b.room * joints * 2,
          at = new Float32Array(many * 3),
          all: number[] = [];
        for (let i = 0; i < b.room; i++) {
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
        for (const n of ["place", "paint", "way", "more", "home"]) data[n] = new THREE.InstancedBufferAttribute(new Float32Array(b.room * 4), 4);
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
            bolt: { value: b.part && b.layer.extra?.draw?.as === "bolt" ? 1 : 0 },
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
      if (bends) object.layers.set(BENDS);
    }
    object.frustumCulled = false;
    object.renderOrder = 10 + b.index;
    object.raycast = () => {};
    this.group.add(object);
    const made = { object, data, own: new Float32Array(b.room * INSTANCE) };
    this.drawn.set(b, made);
    return made;
  }
  /** Before each picture. */
  update(player: Player, eye: THREE.Vector3) {
    for (const b of player.batches) {
      if (b.layer.draw.as === "light") continue;
      const d = this.drawn.get(b) ?? this.make(b),
        { count } = player.instances(b, d.own);
      d.object.visible = count > 0;
      if (!count) continue;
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
        (d.object.material as THREE.ShaderMaterial).uniforms.now!.value = player.now;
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
    const { place, paint, way } = data,
      bits = new Uint32Array(b.records.buffer);
    rows.forEach((r, i) => {
      const o = new Uint32Array(r.buffer, r.byteOffset)[14]! * RECORD,
        home = this.home(b, r, player);
      const at = b.part && b.layer.extra?.draw?.as === "bolt" ? Array.from({ length: JOINTS }, (_, j) => bolt(b.records, o / RECORD, j, player.ticks)) : undefined; // prettier-ignore
      for (let j = 0; j < JOINTS; j++) {
        const { pos, vel } = at ? { pos: at[j]!, vel: at[Math.min(j + 1, JOINTS - 1)]!.map((v, i) => v - at[Math.max(0, j - 1)]![i]!) } : (b.part?.motion ?? motion)(b.packed, bits[o + 11]!, Math.max(0, r[12]! * r[15]! - (j / (JOINTS - 1)) * b.packed[AT.long]!), home, [b.records[o + 8]!, b.records[o + 9]!, b.records[o + 10]!], b.records[o + 15]!); // prettier-ignore
        for (const side of [0, 1]) {
          const v = ((i * JOINTS + j) * 2 + side) * 4;
          place!.array.set([...pos, r[3]!], v);
          paint!.array.set(r.subarray(4, 8), v);
          way!.array.set(vel, v);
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
