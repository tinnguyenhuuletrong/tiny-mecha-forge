// Goes after draw.wgsl. More ways to draw.
/** A joint of a bolt. It jumps to another way 20 times a second. The same lines as bolt() in core.ts. */
fn joint(r: Record, n: u32) -> vec3f {
  let s = f32(n) / f32(JOINTS - 1u);
  let loose = 4.0 * s * (1.0 - s) * length(r.carried); // both ends stay where they are
  let seed = r.seed + bitcast<u32>(view.now) / 3277u * 977u;
  let any = vec3f(lot(seed, n * 3u), lot(seed, n * 3u + 1u), lot(seed, n * 3u + 2u)) - 0.5;
  return r.pos + r.carried * s + loose * (turn(r.rot, vec3f(0.0, 0.0, 1.0)) * 0.3 + any * 0.45);
}
@vertex
fn bolt(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Out {
  let p = shown[order[n]];
  let r = records[p.record];
  let i = v / 2u;
  let at = joint(r, i);
  let way = joint(r, min(i + 1u, JOINTS - 1u)) - joint(r, max(i, 1u) - 1u);
  let side = normalize(cross(way + vec3f(0.0, 1e-5, 0.0), at - view.eye) + vec3f(1e-6, 0.0, 0.0));
  let x = f32(v & 1u) * 2.0 - 1.0;
  var o: Out;
  o.at = view.matrix * vec4f(at + side * x * p.size, 1.0);
  o.uv = vec2f(x, 0.0); // for trailPixel: it is as bright at its end
  o.color = p.color;
  return o;
}
/** The tail of what has a memory: where it was follows from its speed now. The same line as tail() in sim.ts. */
@vertex
fn simTrail(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Out {
  let p = shown[order[n]];
  let back = f32(v / 2u) / f32(JOINTS - 1u);
  let t = min(back * layer.trail, p.k * p.life);
  let at = p.pos - p.vel * t - vec3f(0.0, layer.gravity * t * t / 2.0, 0.0);
  let side = normalize(cross(p.vel + vec3f(0.0, layer.gravity * t + 1e-5, 0.0), at - view.eye) + vec3f(1e-6, 0.0, 0.0));
  let x = f32(v & 1u) * 2.0 - 1.0;
  var o: Out;
  o.at = view.matrix * vec4f(at + side * x * p.size * (1.0 - back), 1.0);
  o.uv = vec2f(x, back);
  o.color = p.color;
  return o;
}
/** A line of light from the emitter along its +z. Its birth says how long it is, and whether something stands at its end. */
@vertex
fn beam(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Out {
  let p = shown[order[n]];
  let r = records[p.record];
  let home = homeOf(r);
  let way = turn(home.rot, vec3f(0.0, 0.0, 1.0));
  let s = f32(v / 2u) / f32(JOINTS - 1u);
  let far = s * r.carried.x;
  let at = home.pos + way * far;
  let x = f32(v & 1u) * 2.0 - 1.0;
  var o: Out;
  o.at = view.matrix * vec4f(at + normalize(cross(way, at - view.eye) + vec3f(1e-6, 0.0, 0.0)) * x * p.size, 1.0);
  o.uv = vec2f(x, far);
  o.color = p.color;
  if (r.carried.y == 0.0) { o.color.a *= 1.0 - smoothstep(0.8, 1.0, s); }
  o.lot = p.lot;
  return o;
}
@fragment
fn beamPixel(i: Out) -> @location(0) vec4f {
  let time = f32(view.now & 0xffffff) / TICKS;
  let x = i.uv.x;
  let edge = 1.0 - x * x;
  // A white heart, and two threads that run round it.
  let heart = exp(-x * x * 60.0);
  let a = abs(x - 0.75 * (noise(vec2f(i.uv.y * 3.0 - time * 17.0, i.lot * 90.0)) - 0.5) * 2.0);
  let b = abs(x - 0.55 * (noise(vec2f(i.uv.y * 5.0 - time * 23.0, i.lot * 90.0 + 7.0)) - 0.5) * 2.0);
  let threads = exp(-a * a * 260.0) + exp(-b * b * 400.0) * 0.7;
  let behind = metres(textureLoad(scene, vec2i(i.at.xy), 0)) - metres(i.at.z);
  let hit = select(0.0, exp(-behind * behind * 120.0), view.soft > 0.0) * edge * edge * 1.6;
  let sum = heart * 1.6 + threads * edge * 0.6 + edge * edge * edge * 0.28 + hit;
  let ends = smoothstep(0.0, 0.12, i.uv.y);
  return blended(vec4f(i.color.rgb + vec3f(1.5 * layer.heat) * (heart + hit * 0.5), i.color.a * sum * ends));
}

struct Bent { @builtin(position) at: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) lot: f32, @location(2) @interpolate(flat) way: vec2f };
@vertex
fn bend(@builtin(vertex_index) v: u32, @builtin(instance_index) n: u32) -> Bent {
  let p = shown[order[n]];
  let m = view.matrix;
  var o: Bent;
  o.uv = vec2f(f32(v & 1u), f32(v >> 1u)) * 2.0 - 1.0;
  o.at = m * vec4f(p.pos + (view.right * o.uv.x + view.up * o.uv.y) * p.size, 1.0);
  o.lot = p.lot;
  // How large it is in shares of the picture. There y goes down.
  let tall = vec2f(length(vec3f(m[0].x, m[1].x, m[2].x)), -length(vec3f(m[0].y, m[1].y, m[2].y)));
  o.way = p.size * tall / (m * vec4f(p.pos, 1.0)).w * 0.5 * layer.push * p.color.a;
  return o;
}
/** No colour: how far the picture behind it is moved. The picture it goes into has half the size, so it looks at each second pixel of the depth. */
@fragment
fn bendPixel(i: Bent) -> @location(0) vec4f {
  let r = length(i.uv);
  let behind = metres(textureLoad(scene, min(vec2i(i.at.xy * 2.0), vec2i(textureDimensions(scene)) - 1), 0)) - metres(i.at.z);
  var way: vec2f;
  if (layer.kind == 2.0) { // a shock: a round wall of thick air
    way = -i.uv / max(r, 1e-3) * smoothstep(0.0, 1.0, 1.0 - abs(r - 0.8) / 0.2);
  } else if (layer.kind == 1.0) { // a lens: the nearer to the middle, the more the light goes round it
    let fade = saturate(1.0 - r);
    way = -i.uv / (r * r) * fade * fade * 0.3 * smoothstep(0.14, 0.17, r); // nothing comes out of the middle
  } else { // hot air: it shakes, and rises
    let q = i.uv * 2.0 + i.lot * 97.0 - vec2f(0.0, f32(view.now & 0xffffff) / TICKS * 1.7);
    way = (vec2f(noise(q), noise(q + 31.7)) - 0.5) * 2.0 * saturate(1.0 - r * r);
  }
  return vec4f(way * i.way * step(0.0, behind), 0.0, 0.0);
}
