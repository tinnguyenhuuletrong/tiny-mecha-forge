struct Lamp { pos: vec3f, reach: f32, color: vec3f, pad: f32 };
struct Scene { matrix: mat4x4f, sun: vec3f, count: f32, eye: vec3f, bloom: f32, lamps: array<Lamp, 8>, line: vec4f, wide: vec4f };
@group(0) @binding(0) var<uniform> s: Scene;
@group(0) @binding(1) var picture: texture_2d<f32>;
@group(0) @binding(2) var smooth_: sampler;
@group(0) @binding(3) var small: texture_2d<f32>;
@group(0) @binding(4) var bent: texture_2d<f32>;
struct Out { @builtin(position) at: vec4f, @location(0) world: vec3f, @location(1) normal: vec3f };
@vertex fn ground(@builtin(vertex_index) v: u32) -> Out {
  var o: Out;
  let q = array(vec2f(-1, -1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(1, 1))[v] * 14.0;
  o.world = vec3f(q.x, 0.0, q.y);
  o.normal = vec3f(0.0, 1.0, 0.0);
  o.at = s.matrix * vec4f(o.world, 1.0);
  return o;
}
/** fx/extra: a line goes over who stands there. What is above it is not there, what is just under it burns. */
fn burn(p: vec3f, group: f32) -> vec3f {
  if (group < s.wide.z || group >= s.wide.w) { return vec3f(0.0); }
  let cell = fract(sin(dot(floor(p / 0.035), vec3f(12.9, 78.2, 37.7))) * 43758.5);
  let under = s.line.w - p.y - cell * s.wide.x;
  if (under < 0.0) { discard; }
  return s.line.rgb * pow(1.0 - min(1.0, under / max(s.wide.x, 1e-4)), 2.0);
}
fn lamps(p: vec3f, normal: vec3f) -> vec3f {
  var light = vec3f(0.0);
  for (var n = 0u; n < u32(s.count); n++) {
    let to = s.lamps[n].pos + vec3f(0.0, 0.15, 0.0) - p;
    let d = length(to);
    light += s.lamps[n].color * pow(saturate(1.0 - d / s.lamps[n].reach), 2.0) * (0.3 + 0.7 * saturate(dot(normal, to / d)));
  }
  return light;
}
const AIR = vec3f(0.045, 0.06, 0.09);
fn aired(c: vec3f, p: vec3f) -> vec4f { return vec4f(mix(AIR, c, exp(-length(p - s.eye) * 0.07)), 1.0); }
fn floorAt(p: vec3f, sun: f32) -> vec4f {
  let g = abs(fract(p.xz) - 0.5);
  let base = mix(vec3f(0.16, 0.19, 0.24), vec3f(0.24, 0.28, 0.34), smoothstep(0.485, 0.495, max(g.x, g.y)));
  let up = vec3f(0.0, 1.0, 0.0);
  return aired(base * (0.35 + 0.6 * sun * s.sun.y + lamps(p, up)), p);
}
@fragment fn groundPixel(i: Out) -> @location(0) vec4f { return floorAt(i.world, 1.0); }

@group(0) @binding(1) var<storage, read> bones: array<mat4x4f>;
struct Figure { @builtin(position) at: vec4f, @location(0) world: vec3f, @location(1) normal: vec3f, @location(2) paint: vec3f, @location(3) @interpolate(flat) group: f32 };
fn standing(pos: vec3f, normal: vec3f, paint: vec3f, group: f32) -> Figure {
  let m = bones[u32(group)];
  var o: Figure;
  o.world = (m * vec4f(pos, 1.0)).xyz;
  o.normal = (m * vec4f(normal, 0.0)).xyz;
  o.paint = paint;
  o.group = group;
  o.at = s.matrix * vec4f(o.world, 1.0);
  return o;
}
@vertex fn figure(@location(0) pos: vec3f, @location(1) normal: vec3f, @location(2) paint: vec3f, @location(3) group: f32) -> Figure {
  return standing(pos, normal, paint, group);
}
@fragment fn figurePixel(i: Figure) -> @location(0) vec4f {
  let fire = burn(i.world, i.group);
  let n = normalize(i.normal);
  let rim = pow(1.0 - saturate(dot(n, normalize(s.eye - i.world))), 4.0) * 0.12;
  return aired(i.paint * (0.3 + 0.12 * n.y + 0.75 * saturate(dot(n, s.sun)) + lamps(i.world, n)) + rim * vec3f(0.6, 0.75, 1.0) + fire, i.world);
}
/** His shadow: himself, laid flat on the floor along the sun. */
@vertex fn shade(@location(0) pos: vec3f, @location(1) normal: vec3f, @location(2) paint: vec3f, @location(3) group: f32) -> Figure {
  var o = standing(pos, normal, paint, group);
  o.at = s.matrix * vec4f(o.world - s.sun * (o.world.y / s.sun.y) + vec3f(0.0, 0.002, 0.0), 1.0);
  return o;
}
@fragment fn shadePixel(i: Figure) -> @location(0) vec4f {
  _ = burn(i.world, i.group);
  return floorAt(i.world - s.sun * (i.world.y / s.sun.y), 0.0);
}
@vertex fn full(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f { return vec4f(f32(v & 1u) * 4.0 - 1.0, f32(v >> 1u) * 4.0 - 1.0, 0.0, 1.0); }
/** What is brighter than white, spread out. In the small picture: the same blur at full size costs 16 times as much. */
@fragment fn bright(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let size = vec2f(textureDimensions(picture));
  var glow = vec3f(s.bloom * 0.0); var sum = 0.0;
  for (var y = -4; y <= 4; y++) { for (var x = -4; x <= 4; x++) {
    let w = exp(-f32(x * x + y * y) / 9.0); sum += w;
    let c = textureSampleLevel(picture, smooth_, (at.xy + vec2f(f32(x), f32(y)) * 1.1) * 4.0 / size, 0.0).rgb;
    glow += w * max(vec3f(0.0), min(c, vec3f(12.0)) - 1.0);
  } }
  return vec4f(glow / sum, 1.0);
}
/** 0: the curve of a film. Else this much brighter, and colours stay what they are until they are almost white: "neutral" of Khronos. */
override exposure = 0.0;
fn neutral(light: vec3f) -> vec3f {
  let x = min(light.r, min(light.g, light.b));
  let c = light - select(0.04, x - 6.25 * x * x, x < 0.08);
  let peak = max(c.r, max(c.g, c.b));
  if (peak < 0.76) { return c; }
  let most = 1.0 - 0.0576 / (peak - 0.52);
  return mix(c * most / peak, vec3f(most), 1.0 - 1.0 / (0.15 * (peak - most) + 1.0));
}
@fragment fn finish(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let here = at.xy / vec2f(textureDimensions(picture));
  let way = s.wide.y * textureSampleLevel(bent, smooth_, here, 0.0).xy; // hot air and shocks: look beside it
  let uv = here + way;
  var c = textureSampleLevel(picture, smooth_, uv, 0.0).rgb;
  // Thick air is a prism too: red goes a little less far than blue.
  c.r = textureSampleLevel(picture, smooth_, here + way * 0.86, 0.0).r;
  c.b = textureSampleLevel(picture, smooth_, here + way * 1.14, 0.0).b;
  c += textureSampleLevel(small, smooth_, uv, 0.0).rgb * 0.35 * s.bloom;
  if (exposure > 0.0) {
    let n = saturate(neutral(c * exposure));
    return vec4f(select(1.055 * pow(n, vec3f(1.0 / 2.4)) - 0.055, n * 12.92, n <= vec3f(0.0031308)), 1.0);
  }
  let m = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return vec4f(pow(saturate(m), vec3f(1.0 / 2.2)), 1.0);
}
