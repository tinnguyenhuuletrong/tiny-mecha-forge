// The paint of the hangar on WebGPU: what MeshPhysicalMaterial of three.js does with our finishes, and no more.
struct Lamp { pos: vec3f, reach: f32, color: vec3f, pad: f32 };
struct Light { way: vec3f, pad: f32, color: vec3f, pad2: f32 };
struct Scene {
  matrix: mat4x4f, shadow: mat4x4f, eye: vec3f, count: f32, sun: Light, rim: Light,
  sky: vec3f, room: f32, ground: vec3f, shine: f32, ink: vec4f, line: vec4f, wide: vec4f, lamps: array<Lamp, 8>,
};
@group(0) @binding(0) var<uniform> s: Scene;
@group(0) @binding(1) var<storage, read> bones: array<mat4x4f>;
@group(0) @binding(2) var shadow: texture_depth_2d;
@group(0) @binding(3) var nearer: sampler_comparison;
/** What the paint mirrors: the room, all around. Each layer is rougher than the one before. */
@group(0) @binding(4) var room: texture_2d_array<f32>;
@group(0) @binding(5) var round: sampler;
@group(0) @binding(6) var many: texture_depth_multisampled_2d;

/** What a place is made of. */
struct Paint { color: vec3f, rough: f32, metal: f32, coat: f32, coatRough: f32, glow: f32 };

/** fx/extra: a line goes over who stands there. What is above it is not there, what is just under it burns. */
fn burn(p: vec3f, group: f32) -> vec3f {
  if (group < s.wide.y || group >= s.wide.z) { return vec3f(0.0); }
  let cell = fract(sin(dot(floor(p / 0.035), vec3f(12.9, 78.2, 37.7))) * 43758.5);
  let under = s.line.w - p.y - cell * s.wide.x;
  if (under < 0.0) { discard; }
  return s.line.rgb * pow(1.0 - min(1.0, under / max(s.wide.x, 1e-4)), 2.0);
}
/** 1 in the sun, 0 in the shadow, and soft in between. */
fn sunny(p: vec3f, n: vec3f) -> f32 {
  let at = s.shadow * vec4f(p + n * 0.014, 1.0);
  let uv = at.xy * vec2f(0.5, -0.5) + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || at.z > 1.0) { return 1.0; } // the sun sees only the yard
  let dot_ = 1.1 / vec2f(textureDimensions(shadow));
  var sum = 0.0;
  for (var y = -1.5; y < 2.0; y += 1.0) { for (var x = -1.5; x < 2.0; x += 1.0) {
    sum += textureSampleCompareLevel(shadow, nearer, uv + vec2f(x, y) * dot_, at.z);
  } }
  return sum / 16.0;
}
fn around(way: vec3f, rough: f32) -> vec3f {
  let uv = vec2f(atan2(way.z, way.x) / 6.2831853 + 0.5, acos(clamp(way.y, -1.0, 1.0)) / 3.1415927);
  let k = rough * f32(textureNumLayers(room) - 1u);
  let a = textureSampleLevel(room, round, uv, u32(k), 0.0).rgb;
  let b = textureSampleLevel(room, round, uv, min(u32(k) + 1u, textureNumLayers(room) - 1u), 0.0).rgb;
  return mix(a, b, fract(k)) * s.room;
}
fn mirrored(v: vec3f, n: vec3f, rough: f32) -> vec3f {
  return around(normalize(mix(reflect(-v, n), n, rough * rough)), rough);
}
/** The shine of one light. With a ceiling: see CEILING in src/stage.ts. */
fn shine(l: vec3f, v: vec3f, n: vec3f, f0: vec3f, rough: f32, light: vec3f) -> vec3f {
  let h = normalize(l + v);
  let nl = saturate(dot(n, l)); let nv = saturate(dot(n, v)); let nh = saturate(dot(n, h));
  let a = rough * rough; let a2 = a * a;
  let f = f0 + (1.0 - f0) * exp2((-5.55473 * saturate(dot(v, h)) - 6.98316) * saturate(dot(v, h)));
  let g = 0.5 / max(nl * sqrt(a2 + (1.0 - a2) * nv * nv) + nv * sqrt(a2 + (1.0 - a2) * nl * nl), 1e-6);
  let d = nh * nh * (a2 - 1.0) + 1.0;
  return min(nl * light * f * g * a2 / (3.1415927 * d * d), vec3f(s.shine));
}
/** How much of the room a surface mirrors: x with its colour, y white. */
fn mirrors(n: vec3f, v: vec3f, rough: f32) -> vec2f {
  let r = rough * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
  return vec2f(-1.04, 1.04) * (min(r.x * r.x, exp2(-9.28 * saturate(dot(n, v)))) * r.x + r.y) + r.zw;
}
fn lit(p: vec3f, n: vec3f, m: Paint) -> vec3f {
  let v = normalize(s.eye - p);
  // A far edge is smaller than a pixel: there the shine gets wider, or it would flicker.
  let bend = max(abs(dpdx(n)), abs(dpdy(n)));
  let more = max(bend.x, max(bend.y, bend.z));
  let rough = min(1.0, max(m.rough, 0.0525) + more);
  let coatRough = min(1.0, max(m.coatRough, 0.0525) + more);
  let f0 = mix(vec3f(0.04), m.color, m.metal);
  let base = m.color * (1.0 - m.metal);
  let sun = s.sun.color * sunny(p, n);
  var far = sun * saturate(dot(n, s.sun.way)) + s.rim.color * saturate(dot(n, s.rim.way)) + mix(s.ground, s.sky, n.y * 0.5 + 0.5);
  for (var i = 0u; i < u32(s.count); i++) {
    let to = s.lamps[i].pos + vec3f(0.0, 0.15, 0.0) - p;
    let d = length(to);
    far += 3.1415927 * s.lamps[i].color * pow(saturate(1.0 - d / s.lamps[i].reach), 2.0) * (0.3 + 0.7 * saturate(dot(n, to / d)));
  }
  // What the room gives: some of it goes round on the skin once more before it comes out.
  let k = mirrors(n, v, rough);
  let once = f0 * k.x + k.y;
  let lost = 1.0 - k.x - k.y;
  let mean = f0 + (1.0 - f0) * 0.047619;
  let again = once * mean / (1.0 - lost * mean) * lost;
  let all = once + again;
  let soft = around(n, 1.0);
  var c = base * (far / 3.1415927 + soft * (1.0 - max(all.r, max(all.g, all.b)))) + mirrored(v, n, rough) * once + soft * again
    + shine(s.sun.way, v, n, f0, rough, sun) + shine(s.rim.way, v, n, f0, rough, s.rim.color) + m.color * m.glow;
  if (m.coat > 0.0) {
    let clear = vec3f(0.04);
    let nv = saturate(dot(n, v));
    let q = mirrors(n, v, coatRough);
    let top = mirrored(v, n, coatRough) * (0.04 * q.x + q.y)
      + shine(s.sun.way, v, n, clear, coatRough, sun) + shine(s.rim.way, v, n, clear, coatRough, s.rim.color);
    c = c * (1.0 - m.coat * (0.04 + 0.96 * exp2((-5.55473 * nv - 6.98316) * nv))) + top * m.coat;
  }
  return c;
}

struct Floor { @builtin(position) at: vec4f, @location(0) world: vec3f };
@vertex fn ground(@builtin(vertex_index) v: u32) -> Floor {
  let q = array(vec2f(-1, -1), vec2f(-1, 1), vec2f(1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(1, 1))[v] * 16.0;
  var o: Floor;
  o.world = vec3f(q.x, 0.0, q.y);
  o.at = s.matrix * vec4f(o.world, 1.0);
  return o;
}
@fragment fn groundPixel(i: Floor) -> @location(0) vec4f {
  let g = abs(fract(i.world.xz) - 0.5);
  let far = fwidth(i.world.xz);
  let line = max(smoothstep(0.49 - far.x, 0.49, g.x), smoothstep(0.49 - far.y, 0.49, g.y));
  let color = mix(vec3f(0.056, 0.069, 0.088), vec3f(0.078, 0.095, 0.12), line);
  return vec4f(lit(i.world, vec3f(0.0, 1.0, 0.0), Paint(color, 0.85, 0.0, 0.0, 1.0, 0.0)), 1.0);
}

struct Figure {
  @builtin(position) at: vec4f, @location(0) world: vec3f, @location(1) normal: vec3f, @location(2) paint: vec3f,
  @location(3) finish: vec4f, @location(4) glow: f32, @location(5) @interpolate(flat) group: f32,
};
@vertex fn figure(@location(0) pos: vec3f, @location(1) normal: vec3f, @location(2) paint: vec3f, @location(3) group: f32, @location(4) finish: vec4f, @location(5) glow: vec4f) -> Figure {
  let m = bones[u32(group)];
  var o: Figure;
  o.world = (m * vec4f(pos, 1.0)).xyz;
  o.normal = (m * vec4f(normal, 0.0)).xyz;
  o.paint = paint;
  o.finish = finish;
  o.glow = glow.x;
  o.group = group;
  o.at = s.matrix * vec4f(o.world, 1.0);
  return o;
}
@fragment fn figurePixel(i: Figure) -> @location(0) vec4f {
  let paint = Paint(i.paint, i.finish.x, i.finish.y, i.finish.z, i.finish.w, i.glow);
  let c = lit(i.world, normalize(i.normal), paint); // before burn: what is thrown away has no neighbours to compare with
  let fire = burn(i.world, i.group);
  return vec4f(mix(c, s.line.rgb, saturate(max(fire.r, max(fire.g, fire.b)) / max(1e-4, max(s.line.r, max(s.line.g, s.line.b))))), 1.0);
}

struct Thin { @builtin(position) at: vec4f, @location(0) world: vec3f, @location(1) @interpolate(flat) group: f32 };
fn placed(pos: vec3f, group: f32, eye: mat4x4f) -> Thin {
  var o: Thin;
  o.world = (bones[u32(group)] * vec4f(pos, 1.0)).xyz;
  o.group = group;
  o.at = eye * vec4f(o.world, 1.0);
  return o;
}
/** Panel lines along every hard edge. */
@vertex fn ink(@location(0) pos: vec3f, @location(1) group: f32) -> Thin { return placed(pos, group, s.matrix); }
@fragment fn inkPixel(i: Thin) -> @location(0) vec4f {
  _ = burn(i.world, i.group);
  return s.ink;
}
/** As the sun sees them. */
@vertex fn dark(@location(0) pos: vec3f, @location(3) group: f32) -> Thin { return placed(pos, group, s.shadow); }
@fragment fn darkPixel(i: Thin) { _ = burn(i.world, i.group); }

/** Four depths for each pixel become one: the effects ask for that. */
@vertex fn full(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f { return vec4f(f32(v & 1u) * 4.0 - 1.0, f32(v >> 1u) * 4.0 - 1.0, 0.0, 1.0); }
@fragment fn one(@builtin(position) at: vec4f) -> @builtin(frag_depth) f32 { return textureLoad(many, vec2i(at.xy), 0); }
