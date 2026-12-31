// Goes after motion.wgsl. The looks: all of them are drawn by a few lines, so an effect needs no picture file.
@group(1) @binding(0) var<storage, read> shown: array<Instance>;
@group(1) @binding(1) var<storage, read> order: array<u32>;
@group(2) @binding(0) var scene: texture_depth_2d;
@group(3) @binding(0) var small: texture_2d<f32>;

struct Out {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
  @location(1) color: vec4f,
  @location(2) @interpolate(flat) lot: f32,
  @location(3) k: f32,
  @location(4) normal: vec3f,
};
/** Metres in front of the camera, from a depth of 0 to 1. */
fn metres(depth: f32) -> f32 { return view.near * view.far / (view.far - depth * (view.far - view.near)); }

@vertex
fn sprite(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Out {
  let p = shown[order[n]];
  let uv = vec2f(f32(v & 1u), f32(v >> 1u)) * 2.0 - 1.0;
  var x = view.right;
  var y = view.up;
  var long = 1.0;
  if (layer.face == 1.0) { // along its way
    let seen = p.pos - view.eye;
    y = normalize(p.vel + vec3f(0.0, 1e-5, 0.0));
    x = normalize(cross(y, seen) + vec3f(1e-6, 0.0, 0.0));
    long += layer.stretch * length(p.vel) / max(p.size, 1e-4);
  } else {
    if (layer.face == 2.0) { // flat across the way of the emitter
      let q = homeOf(records[p.record]).rot;
      x = turn(q, vec3f(1.0, 0.0, 0.0));
      y = turn(q, vec3f(0.0, 1.0, 0.0));
    }
    let c = cos(p.angle);
    let s = sin(p.angle);
    let u = x * c + y * s;
    y = y * c - x * s;
    x = u;
  }
  var o: Out;
  o.at = view.matrix * vec4f(p.pos + (x * uv.x + y * uv.y * long) * p.size, 1.0);
  o.uv = uv;
  o.color = p.color;
  o.lot = p.lot;
  o.k = p.k;
  o.normal = view.sun.x * view.right + view.sun.y * view.up;
  return o;
}
fn noise(p: vec2f) -> f32 {
  let i = vec2i(floor(p));
  let f = fract(p);
  let s = f * f * (3.0 - 2.0 * f);
  let at = array(vec2i(0, 0), vec2i(1, 0), vec2i(0, 1), vec2i(1, 1));
  var h: array<f32, 4>;
  for (var j = 0; j < 4; j++) { let q = i + at[j]; h[j] = f32(hash(u32(q.x + 512) + u32(q.y + 512) * 1031u) >> 8u) / 16777216.0; }
  return mix(mix(h[0], h[1], s.x), mix(h[2], h[3], s.x), s.y);
}
/** How much of the colour is here, and how bright: the built-in pictures. */
fn picture(uv: vec2f, id: f32, k: f32) -> vec2f {
  let r = length(uv);
  let edge = fwidth(r);
  switch u32(layer.kind) {
    case 0u: { let s = saturate(1.0 - r * r); return vec2f(s * s, 1.0); }
    case 1u: { return vec2f(1.0 - smoothstep(1.0 - 2.0 * edge, 1.0, r), 1.0); }
    case 2u: { let d = saturate(1.0 - abs(r - 0.84) / 0.16); return vec2f(d * d, 1.0); }
    case 3u: { // a hot core and 6, 8 or 10 thin rays: the lot says how many. Each second ray is short
      let gap = 3.14159265 / (3.0 + floor(id * 3.0));
      let turn = atan2(uv.y, uv.x) / gap;
      let ray = floor(turn + 0.5);
      let off = (turn - ray) * gap;
      let along = r * cos(off) / select(0.62, 1.0, fract(ray * 0.5) < 0.25);
      let thin = saturate(1.0 - abs(r * sin(off)) / max(0.12 * (1.0 - along), 1e-4));
      let core = saturate(1.0 - r / 0.42);
      return vec2f(min(1.0, thin * 1.6 + core * core * 2.0), 1.0 + 2.0 * core);
    }
    case 4u: { // a puff: round, with bumps, and holes that eat it at the end
      let q = uv * 2.3 + id * 97.0;
      let bumps = noise(q) * 0.65 + noise(q * 2.1) * 0.35;
      let body = 1.0 - r + (bumps - 0.5) * 0.55;
      let eaten = smoothstep(0.45, 1.0, k) * 0.7;
      let round = normalize(vec3f(uv + (bumps - 0.5) * 0.8, sqrt(max(0.05, 1.0 - r * r))));
      let sun = vec3f(dot(view.sun, view.right), dot(view.sun, view.up), -dot(view.sun, view.ahead));
      let lit = smoothstep(-0.15, 0.25, dot(round, sun)); // two tones, like a drawing
      return vec2f(smoothstep(eaten + 0.1, eaten + 0.22, body), mix(0.55, 1.05, lit));
    }
    default: { let y = uv.y * 0.5 + 0.5; let w = saturate(1.0 - abs(uv.x) / max(0.04, sqrt(y) * (1.0 - smoothstep(0.8, 1.0, y)))); return vec2f(w * y, 1.0 + w * y); }
  }
}
/** One blend state for both ways: with add = 1 it covers nothing, it only brings light. */
fn blended(color: vec4f) -> vec4f { return vec4f(color.rgb * color.a, color.a * (1.0 - layer.add)); }
/** How much of a sprite the scene lets through here: 0 behind a wall, less than 1 close in front of one. */
fn seen(at: vec4f) -> f32 {
  let soft = layer.soft * view.soft;
  if (soft <= 0.0 && view.pixel <= 1.0) { return 1.0; }
  let behind = metres(textureLoad(scene, vec2i(at.xy * view.pixel), 0)) - metres(at.z);
  return select(step(0.0, behind), saturate(behind / soft), soft > 0.0); // no hard line where it cuts the ground
}
@fragment
fn spritePixel(i: Out) -> @location(0) vec4f {
  let p = picture(i.uv, i.lot, i.k);
  return blended(vec4f(i.color.rgb * p.y, i.color.a * p.x * seen(i.at)));
}

@vertex
fn combine(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
  return vec4f(f32(v & 1u) * 4.0 - 1.0, f32(v >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}
/** The four small pixels round this one. Those at another depth count little: so smoke behind a robot does not bleed over his edge. */
@fragment
fn combinePixel(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let here = metres(textureLoad(scene, vec2i(at.xy), 0));
  let p = at.xy / 2.0 - 0.5;
  let f = fract(p);
  let last = vec2i(textureDimensions(small)) - 1;
  let deep = vec2i(textureDimensions(scene)) - 1;
  var sum = vec4f(0.0);
  var all = 0.0;
  for (var j = 0; j < 4; j++) {
    let side = vec2i(j & 1, j >> 1);
    let q = clamp(vec2i(floor(p)) + side, vec2i(0), last);
    let far = abs(metres(textureLoad(scene, min(q * 2 + 1, deep), 0)) - here);
    let w = mix(1.0 - f.x, f.x, f32(side.x)) * mix(1.0 - f.y, f.y, f32(side.y)) / (0.02 + far / here) + 1e-5;
    sum += w * textureLoad(small, q, 0);
    all += w;
  }
  return sum / all;
}

const JOINTS = 12u;
@vertex
fn trail(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Out {
  let p = shown[order[n]];
  let r = records[p.record];
  let back = f32(v / 2u) / f32(JOINTS - 1u);
  // No history: where it was is asked for, like where it is.
  let m = motion(r.seed, max(0.0, p.k * p.life - back * layer.trail), homeOf(r), r.carried, r.round);
  let side = normalize(cross(m.vel + vec3f(0.0, 1e-5, 0.0), m.pos - view.eye) + vec3f(1e-6, 0.0, 0.0));
  let x = f32(v & 1u) * 2.0 - 1.0;
  var o: Out;
  o.at = view.matrix * vec4f(m.pos + side * x * p.size * (1.0 - back), 1.0);
  o.uv = vec2f(x, back);
  o.color = p.color;
  o.k = p.k;
  o.lot = p.lot;
  return o;
}
@fragment
fn trailPixel(i: Out) -> @location(0) vec4f {
  let across = max(0.0, 1.0 - i.uv.x * i.uv.x); // thinner than a pixel, it is asked for beside itself
  return blended(vec4f(i.color.rgb * (1.0 + across), i.color.a * across * (1.0 - i.uv.y)));
}

/** From the edge of this birth to that of the one before it. */
@vertex
fn ribbon(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Out {
  let p = shown[order[n]];
  var r = records[p.record];
  let last = records[r.before];
  if (v > 1u && r.slot == last.slot && r.birth - last.birth >= 0) { r = last; } // if not, its place in the ring has a new owner
  let age = min(ageOf(r), p.life); // the last edge is as old as it can be
  let k = age / p.life;
  let home = homeOf(r);
  let m = motion(r.seed, age, home, r.carried, r.round);
  let x = f32(v & 1u); // 1: the tip. It shrinks towards that
  var o: Out;
  o.at = view.matrix * vec4f(m.pos + turn(home.rot, vec3f(0.0, 0.0, home.scale * layer.size.x * (1.0 - 2.0 * (1.0 - x) * sizeOver(k)))), 1.0);
  o.uv = vec2f(x, 0.0);
  o.color = paintOver(k) * vec4f(vec3f(layer.glow), layer.alpha);
  o.k = k;
  return o;
}
/** A bright line where the tip was, and behind it lines that tear apart as they get old. The first colour is the tip, the second the rest. */
fn sheet(x: f32, k: f32) -> vec2f {
  let lines = noise(vec2f(x * 17.0, 0.5)) * 0.6 + noise(vec2f(x * 41.0, 7.5)) * 0.4;
  let body = smoothstep(0.0, 0.7, x) * mix(1.0, smoothstep(k - 0.15, k + 0.15, lines), smoothstep(0.0, 0.3, k));
  let tip = smoothstep(0.86, 0.94, x) * (1.0 - k * k);
  return vec2f(max(body, tip) * (1.0 - smoothstep(0.97, 1.0, x)), tip);
}
@fragment
fn ribbonPixel(i: Out) -> @location(0) vec4f {
  let p = sheet(i.uv.x, i.k);
  return blended(vec4f(mix(layer.colorB, layer.colorA, p.y) * i.color.rgb, i.color.a * p.x * seen(i.at)));
}

@vertex
fn solid(@builtin(instance_index) n: u32, @location(0) corner: vec3f, @location(1) normal: vec3f) -> Out {
  let p = shown[order[n]];
  var q: vec4f;
  if (layer.face == 1.0) { // its y along its way
    let y = normalize(p.vel + vec3f(0.0, 1e-5, 0.0));
    q = normalize(vec4f(y.z, 0.0, -y.x, 1.0001 + y.y));
  } else {
    let z = p.lot * 2.0 - 1.0;
    let a = p.lot * 157.0;
    q = vec4f(vec3f(sqrt(1.0 - z * z) * vec2f(cos(a), sin(a)), z) * sin(p.angle / 2.0), cos(p.angle / 2.0));
  }
  var o: Out;
  o.at = view.matrix * vec4f(p.pos + turn(q, corner) * p.size, 1.0);
  o.normal = turn(q, normal);
  o.color = p.color;
  return o;
}
@fragment
fn solidPixel(i: Out) -> @location(0) vec4f {
  let light = mix(0.42 + 0.75 * saturate(dot(normalize(i.normal), view.sun)), 1.0, saturate(layer.glow - 1.0));
  return vec4f(i.color.rgb * light, 1.0);
}
