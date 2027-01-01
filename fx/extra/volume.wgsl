// Goes after draw.wgsl. Things that are round: a cloud, a shield, and a mark that lies on what the scene has there. Each is one flat piece in front of a ball, and each pixel
// looks along its own line through that ball. They look for themselves what stands in front of them, so they can be round somebody.
struct Ball { @builtin(position) at: vec4f, @location(0) world: vec3f, @location(1) color: vec4f,
  @location(2) @interpolate(flat) middle: vec4f, @location(3) @interpolate(flat) lot: f32, @location(4) @interpolate(flat) k: f32,
  @location(5) @interpolate(flat) rot: vec4f };
@vertex
fn ball(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Ball {
  let p = shown[order[n]];
  let uv = vec2f(f32(v & 1u), f32(v >> 1u)) * 2.0 - 1.0;
  let to = p.pos - view.eye;
  let far = length(to);
  let x = normalize(cross(to, vec3f(0.0, 1.0, 1e-4)));
  let y = normalize(cross(x, to));
  // From near, a ball covers more than its own width.
  let wide = p.size * min(6.0, 1.0 / sqrt(max(1e-3, 1.0 - p.size * p.size / (far * far))));
  var o: Ball;
  o.world = p.pos + (x * uv.x + y * uv.y) * wide;
  o.at = view.matrix * vec4f(o.world, 1.0);
  o.color = p.color;
  o.middle = vec4f(p.pos, p.size);
  o.lot = p.lot;
  o.k = p.k;
  o.rot = homeOf(records[p.record]).rot;
  return o;
}
/** Along the line of this pixel, counted in radii of the ball: where it goes in, where it comes out, and where the scene stops it. */
struct Line { eye: vec3f, way: vec3f, in: f32, out: f32, stop: f32 };
fn lineOf(i: Ball) -> Line {
  var l: Line;
  l.way = normalize(i.world - view.eye);
  l.eye = (view.eye - i.middle.xyz) / i.middle.w;
  let b = dot(l.eye, l.way);
  let c = b * b - dot(l.eye, l.eye) + 1.0;
  l.stop = metres(textureLoad(scene, min(vec2i(i.at.xy * view.pixel), vec2i(textureDimensions(scene)) - 1), 0)) / (dot(l.way, view.ahead) * i.middle.w);
  if (c < 0.0) { l.in = 1.0; l.out = -1.0; return l; }
  l.in = -b - sqrt(c);
  l.out = -b + sqrt(c);
  return l;
}

fn noise3(p: vec3f) -> f32 {
  let i = vec3u(vec3i(floor(p)) + 4096);
  let f = fract(p);
  let s = f * f * (3.0 - 2.0 * f);
  var h: array<f32, 8>;
  for (var j = 0u; j < 8u; j++) { h[j] = f32(hash(i.x + (j & 1u) + (i.y + ((j >> 1u) & 1u)) * 1031u + (i.z + (j >> 2u)) * 5563u) >> 8u) / 16777216.0; }
  let a = mix(vec4f(h[0], h[2], h[4], h[6]), vec4f(h[1], h[3], h[5], h[7]), s.x);
  let b = mix(a.xz, a.yw, s.y);
  return mix(b.x, b.y, s.z);
}
/** How thick it is here, and how deep in a fold. A cloud is a ball with smaller balls on it: noise with its valleys folded up. */
fn thick(q: vec3f, i: Ball) -> vec2f {
  let r = length(q);
  if (r > 1.0) { return vec2f(0.0); }
  let p = q * 1.9 + i.lot * vec3f(61.0, 37.0, 83.0) - vec3f(0.0, i.k * 1.1, 0.0);
  let a = abs(noise3(p) * 2.0 - 1.0);
  let b = abs(noise3(p * 2.3 + 11.3) * 2.0 - 1.0);
  let c = noise3(p * 5.1 + 3.7);
  let folds = a * 0.55 + b * 0.3 + c * 0.15;
  let eaten = smoothstep(0.45, 1.0, i.k) * 0.7;
  return vec2f(smoothstep(0.0, 0.22, 1.0 - r + folds * 0.95 - 0.5 - eaten), folds);
}
const STEPS = 28;
@fragment
fn cloudPixel(i: Ball) -> @location(0) vec4f {
  let l = lineOf(i);
  let begin = max(l.in, 0.0);
  let to = min(l.out, l.stop);
  if (to <= begin) { discard; }
  let step = 2.0 / f32(STEPS);
  // Each pixel starts at another place, so that nobody sees the steps.
  var t = begin + step * fract(52.9829189 * fract(dot(i.at.xy, vec2f(0.06711056, 0.00583715))));
  var light = vec3f(0.0);
  var clear = 1.0;
  let heat = layer.fire * (1.0 - smoothstep(0.05, 0.55, i.k));
  while (t < to && clear > 0.02) {
    let q = l.eye + l.way * t;
    let here = thick(q, i);
    if (here.x > 0.0) {
      let sun = saturate(0.5 + (here.x - thick(q + view.sun * 0.22, i).x) * 0.8 + q.y * 0.25);
      var c = layer.colorA * mix(0.22, 1.15, sun);
      // The fire shines out of the folds, and out of the middle for longer.
      let hot = saturate(heat * (1.35 - length(q) * 0.55 - here.y * 1.15));
      c += (layer.colorB * 5.0 * hot + vec3f(5.0, 4.0, 2.6) * hot * hot * hot * hot) * hot;
      let cover = 1.0 - exp(-here.x * i.color.a * step * 16.0);
      light += c * cover * clear;
      clear *= 1.0 - cover;
    }
    t += step;
  }
  return vec4f(light, 1.0 - clear);
}

/** How far it is to the border of its cell, 0 to 0.5. A ball cannot be all of six-cornered cells, so it is folded into one piece of a
 * twenty-sided one, and that is flat: 12 cells have five corners, as on a football. */
fn cell(n: vec3f, many: f32) -> f32 {
  let fold = vec3f(-0.5, -0.809017, 0.309017);
  var p = n;
  for (var j = 0; j < 6; j++) {
    p = vec3f(abs(p.xy), p.z);
    p -= 2.0 * min(0.0, dot(p, fold)) * fold;
  }
  p = vec3f(abs(p.xy), p.z);
  let face = vec3f(0.0, 0.356822, 0.934172);
  let v = vec3f(0.866025, -0.467086, 0.178411);
  let flat = vec2f(dot(p, cross(face, v)), dot(p, v)) / dot(p, face) - vec2f(0.0, 0.763932);
  let x = flat * many / 1.323169;
  let r = vec2f(1.0, 1.7320508);
  let a = x - r * floor(x / r) - r / 2.0;
  let b = (x - r / 2.0) - r * floor((x - r / 2.0) / r) - r / 2.0;
  let g = abs(select(b, a, dot(a, a) < dot(b, b)));
  return 0.5 - max(g.x, dot(g, vec2f(0.5, 0.8660254)));
}
/** One of the two walls of the shield that this pixel sees. */
fn wall(n: vec3f, i: Ball, way: vec3f, near: f32) -> f32 {
  let rim = pow(1.0 - abs(dot(n, way)), 3.0);
  let off = cell(n, layer.cells);
  let wide = fwidth(off);
  let lines = (1.0 - smoothstep(0.03, 0.05 + wide * 1.5, off)) * saturate(0.6 / (1.0 + wide * 14.0) + 0.25);
  // A wave runs from where it was hit round to the other side, and lights whole cells.
  let far = acos(clamp(dot(n, turn(i.rot, vec3f(0.0, 0.0, 1.0))), -1.0, 1.0)) / PI;
  let front = i.k * 1.5;
  let wave = smoothstep(0.24, 0.0, abs(far - front)) * (1.0 - far * 0.7);
  let hit = exp(-far * far * 60.0) * (1.0 - smoothstep(0.0, 0.5, i.k));
  let touch = smoothstep(0.05, 0.0, near); // a bright line where it stands in the ground
  return rim * 0.5 + lines * (0.16 + wave * 1.9 + hit * 3.0) + wave * 0.16 + hit * 1.2 + touch * 0.7;
}
@fragment
fn shieldPixel(i: Ball) -> @location(0) vec4f {
  let l = lineOf(i);
  // Outside of the ball too: the width of a line is measured between neighbours.
  let front = normalize(l.eye + l.way * l.in);
  let back = normalize(l.eye + l.way * l.out);
  let a = wall(front, i, l.way, abs(l.stop - l.in) * i.middle.w);
  let b = wall(back, i, l.way, abs(l.stop - l.out) * i.middle.w) * 0.35;
  if (l.out < 0.0 || l.in > l.out) { discard; }
  let sum = select(0.0, a, l.in > 0.0 && l.in < l.stop) + select(0.0, b, l.out < l.stop);
  return blended(vec4f(i.color.rgb, i.color.a * sum));
}

/** A burn on the ground, or on whatever lies across the z of the emitter. The depth says which place each pixel is. */
@fragment
fn markPixel(i: Ball) -> @location(0) vec4f {
  let l = lineOf(i);
  let p = turn(vec4f(-i.rot.xyz, i.rot.w), l.eye + l.way * l.stop);
  let r = length(p.xy);
  if (r > 1.0 || abs(p.z) * i.middle.w > 0.12) { discard; } // his feet stand in it, his knees do not
  let q = p.xy * i.middle.w; // in metres
  let id = i.lot * 71.0;
  let rough = noise(q * 5.0 + id) * 0.6 + noise(q * 13.0 + id) * 0.4;
  let soot = 1.0 - smoothstep(0.25, 0.95, r + (rough - 0.5) * 0.7);
  // Cracks: where a noise goes through its middle.
  let bow = vec2f(noise(q * 4.0 + id + 20.0), noise(q * 4.0 + id + 50.0)) * 0.35;
  let crack = pow(1.0 - abs(noise((q + bow) * 6.0 + id) * 2.0 - 1.0), 14.0) + 0.6 * pow(1.0 - abs(noise((q + bow) * 13.0 + id) * 2.0 - 1.0), 14.0);
  let heat = layer.heat * saturate(1.2 - r * 1.5) * exp(-i.k * 5.0);
  let fire = layer.colorB * 6.0 * crack * heat + layer.colorB * 1.6 * heat * heat * (1.0 - r);
  let a = soot * i.color.a;
  return vec4f(layer.colorA * 0.5 * a + fire * i.color.a, a);
}

/** A hole in the air. What is behind it lies in four depths, so it moves against the rim when the camera goes past. */
@fragment
fn gatePixel(i: Ball) -> @location(0) vec4f {
  let back = vec4f(-i.rot.xyz, i.rot.w);
  let eye = turn(back, (view.eye - i.middle.xyz) / i.middle.w);
  let way = turn(back, normalize(i.world - view.eye));
  let t = -eye.z / way.z;
  let p = eye.xy + way.xy * t;
  let r = length(p);
  if (t < 0.0 || r > 1.0 || t > lineOf(i).stop + 0.02 / i.middle.w) { discard; }
  let time = f32(view.now & 0xffffff) / TICKS;
  let id = i.lot * 71.0;
  let a = atan2(p.y, p.x) + r * 2.5 - time * 3.0;
  let flame = noise(vec2f(cos(a), sin(a)) * 3.0 + id) * 0.65 + noise(vec2f(cos(a * 2.0), sin(a * 2.0)) * 4.0 + id) * 0.35;
  let edge = 0.74 + (flame - 0.5) * 0.3;
  let inside = 1.0 - smoothstep(edge - 0.05, edge, r);
  let rim = exp(-abs(r - edge) * 24.0) + 0.35 * exp(-abs(r - edge) * 7.0) * flame;
  var deep = vec3f(0.0);
  for (var n = 1.0; n < 5.0; n += 1.0) {
    let q = p + way.xy / max(abs(way.z), 0.2) * n * 0.3;
    let b = atan2(q.y, q.x) + length(q) * 4.0 - time * (2.4 - n * 0.4);
    let arms = noise(vec2f(cos(b), sin(b)) * (1.5 + n * 0.5) + id + n * 9.0);
    deep += layer.colorB * (arms * arms * arms * 1.5 + 0.5 * exp(-dot(q, q) * (9.0 - n))) / n;
  }
  let cover = max(inside, saturate(rim)) * i.color.a;
  let open = 1.0 - smoothstep(0.75, 0.98, r); // no corner of the flat piece
  return vec4f((layer.colorA * layer.glow * rim + deep * inside) * i.color.a * open, cover * open);
}
