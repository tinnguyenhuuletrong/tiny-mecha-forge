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
  if (v < 6u) {
    let q = array(vec2f(-1, -1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(1, 1))[v] * 14.0;
    o.world = vec3f(q.x, 0.0, q.y);
    o.normal = vec3f(0.0, 1.0, 0.0);
  } else {
    let i = v - 6u; let face = i / 6u; let axis = face % 3u;
    let q = array(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, 1), vec2f(-1, 1))[i % 6u];
    let side = select(-1.0, 1.0, face < 3u);
    var p = vec3f(0.0); var n = vec3f(0.0);
    p[axis] = side; n[axis] = side; p[(axis + 1u) % 3u] = q.x; p[(axis + 2u) % 3u] = q.y;
    o.world = p * vec3f(0.25, 0.45, 0.25) + vec3f(-0.75, 0.45, -1.0);
    o.normal = n;
  }
  o.at = s.matrix * vec4f(o.world, 1.0);
  return o;
}
/** fx/extra: a line goes over the pillar. What is above it is not there, what is just under it burns. */
fn burn(p: vec3f) -> vec3f {
  let cell = fract(sin(dot(floor(p / 0.035), vec3f(12.9, 78.2, 37.7))) * 43758.5);
  let under = s.line.w - p.y - cell * s.wide.x;
  if (under < 0.0) { discard; }
  return s.line.rgb * pow(1.0 - min(1.0, under / max(s.wide.x, 1e-4)), 2.0);
}
@fragment fn groundPixel(i: Out) -> @location(0) vec4f {
  let fire = select(vec3f(0.0), burn(i.world), i.world.y > 0.001);
  let g = abs(fract(i.world.xz) - 0.5);
  let line = smoothstep(0.485, 0.495, max(g.x, g.y)) * select(0.0, 1.0, i.world.y < 0.001);
  let base = mix(vec3f(0.16, 0.19, 0.24), vec3f(0.24, 0.28, 0.34), line);
  var light = vec3f(0.35) + 0.6 * saturate(dot(i.normal, s.sun));
  for (var n = 0u; n < u32(s.count); n++) {
    let to = s.lamps[n].pos + vec3f(0.0, 0.15, 0.0) - i.world;
    let d = length(to);
    light += s.lamps[n].color * pow(saturate(1.0 - d / s.lamps[n].reach), 2.0) * (0.3 + 0.7 * saturate(dot(i.normal, to / d)));
  }
  return vec4f(mix(vec3f(0.045, 0.06, 0.09), base * light + fire, exp(-length(i.world - s.eye) * 0.07)), 1.0);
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
@fragment fn finish(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let here = at.xy / vec2f(textureDimensions(picture));
  let uv = here + s.wide.y * textureSampleLevel(bent, smooth_, here, 0.0).xy; // hot air and shocks: look beside it
  let c = textureSampleLevel(picture, smooth_, uv, 0.0).rgb + textureSampleLevel(small, smooth_, uv, 0.0).rgb * 0.35 * s.bloom;
  let m = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return vec4f(pow(saturate(m), vec3f(1.0 / 2.2)), 1.0);
}
