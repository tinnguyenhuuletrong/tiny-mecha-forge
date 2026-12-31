// Goes after motion.wgsl of this folder. The same lines as sim.ts, and what they hit is the depth of the last picture.
struct Draw { vertices: u32, instances: atomic<u32>, firstVertex: u32, firstInstance: u32 };
/** What a particle remembers. */
struct State { pos: vec3f, id: u32, vel: vec3f, gone: u32 };
@group(1) @binding(0) var<storage, read_write> living: array<Instance>;
@group(1) @binding(1) var<storage, read_write> order: array<u32>;
@group(1) @binding(2) var<storage, read_write> draw: Draw;
@group(1) @binding(3) var<storage, read_write> states: array<State>;
@group(2) @binding(0) var scene: texture_depth_2d;

struct Hit { pos: vec3f, there: bool, out: vec3f };
fn metresAt(at: vec2i, size: vec2i) -> f32 {
  let d = textureLoad(scene, clamp(at, vec2i(0), size - 1), 0);
  return view.near * view.far / (view.far - d * (view.far - view.near));
}
/** The place in the world of a pixel of the last picture. */
fn worldAt(at: vec2i, size: vec2i, tall: vec2f) -> vec3f {
  let ndc = (vec2f(at) + 0.5) / vec2f(size) * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0);
  return view.wasEye + (view.wasAhead + view.wasRight * ndc.x / tall.x + view.wasUp * ndc.y / tall.y) * metresAt(at, size);
}
/** Behind what the camera has seen, but not far behind: then it may be in the back of it, and nobody knows. */
fn hitAt(p: vec3f) -> Hit {
  var h = Hit(p, false, vec3f(0.0));
  let size = vec2i(textureDimensions(scene));
  let clip = view.was * vec4f(p, 1.0);
  if (size.x < 2 || clip.w < view.near) { return h; }
  let ndc = clip.xy / clip.w;
  if (any(abs(ndc) >= vec2f(1.0))) { return h; }
  let at = vec2i((ndc * vec2f(0.5, -0.5) + 0.5) * vec2f(size));
  let deep = clip.w - metresAt(at, size);
  if (deep < 0.0 || deep > 0.3) { return h; }
  let m = view.was;
  let tall = vec2f(length(vec3f(m[0].x, m[1].x, m[2].x)), length(vec3f(m[0].y, m[1].y, m[2].y)));
  let here = worldAt(at, size, tall);
  // The nearer neighbour on each side: over an edge, the other one is on another thing.
  let r = worldAt(at + vec2i(1, 0), size, tall) - here;
  let l = here - worldAt(at - vec2i(1, 0), size, tall);
  let d = worldAt(at + vec2i(0, 1), size, tall) - here;
  let u = here - worldAt(at - vec2i(0, 1), size, tall);
  let flat = cross(select(l, r, dot(r, r) < dot(l, l)), select(u, d, dot(d, d) < dot(u, u)));
  if (dot(flat, flat) < 1e-14) { return h; }
  var out = normalize(flat);
  if (dot(out, view.wasEye - here) < 0.0) { out = -out; }
  h.there = true;
  h.out = out;
  h.pos = p - out * min(0.0, dot(p - here, out)); // straight out of it
  return h;
}
/** wind() of air.ts. */
fn windAt(p: vec3f) -> vec3f {
  var sum = vec3f(0.0);
  for (var i = 0; i < 32; i++) {
    let ball = view.balls[i * 2];
    let u = view.balls[i * 2 + 1].xyz;
    let blow = view.balls[i * 2 + 1].w;
    if (ball.w <= 0.0) { continue; }
    let d = p - ball.xyz;
    let r = max(1e-4, length(d));
    let far = ball.w / max(r, ball.w);
    sum += blow * far * far * d / max(r, ball.w);
    sum += select(far * far * far * (3.0 * dot(d, u) / r * d / r - u) / 2.0, u, r < ball.w);
  }
  return sum;
}
struct Struck { t: f32, pos: vec3f, out: vec3f, vel: vec3f };
fn round(v: vec3f, c: f32, s: f32) -> vec3f { return vec3f(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
/** strike() and bump() of solids.ts: the first box or body on the way from a to b. t = 2: nothing. */
fn struck(a: vec3f, b: vec3f) -> Struck {
  var best = Struck(2.0, b, vec3f(0.0), vec3f(0.0));
  let way = b - a;
  for (var i = 0; i < 24; i++) {
    let box = view.boxes[i * 2];
    if (view.boxes[i * 2 + 1].x == 0.0) { continue; }
    let half = view.boxes[i * 2 + 1].xyz + layer.body;
    let c = cos(box.w);
    let s = sin(box.w);
    let p = round(a - box.xyz, c, -s);
    let w = round(way, c, -s);
    if (all(abs(p) < half)) {
      var gaps = half - abs(p);
      if (p.y < 0.0) { gaps.y = 1e9; } // never down into the ground
      let side = select(vec3f(0.0, 0.0, 1.0), select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), gaps.x <= gaps.y), min(gaps.x, gaps.y) <= gaps.z);
      let out = side * select(vec3f(1.0), vec3f(-1.0), p < vec3f(0.0));
      return Struck(0.0, box.xyz + round(mix(p, out * half, side), c, s), round(out, c, s), vec3f(0.0));
    }
    let safe = select(w, vec3f(1e-9), abs(w) < vec3f(1e-9));
    let x = (-half - p) / safe;
    let y = (half - p) / safe;
    let low = min(x, y);
    let near = max(low.x, max(low.y, low.z));
    let high = max(x, y);
    if (near > min(high.x, min(high.y, high.z)) || near < 0.0 || near > 1.0 || near >= best.t) { continue; }
    let side = select(vec3f(0.0, 0.0, 1.0), select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), low.x >= low.y), max(low.x, low.y) >= low.z);
    best = Struck(near, a + way * near, round(side * select(vec3f(1.0), vec3f(-1.0), w > vec3f(0.0)), c, s), vec3f(0.0));
  }
  for (var i = 0; i < 32 && layer.air == 0.0; i++) {
    let ball = view.balls[i * 2];
    let u = view.balls[i * 2 + 1];
    if (ball.w <= 0.0 || u.w > 0.0) { continue; } // nobody, or only wind
    let r = ball.w + layer.body;
    let p = a - ball.xyz;
    let aa = max(1e-12, dot(way, way));
    let bb = dot(p, way);
    let cc = dot(p, p) - r * r;
    let root = bb * bb - aa * cc;
    if (cc <= 0.0 || root < 0.0) { continue; }
    let t = (-bb - sqrt(root)) / aa;
    if (t < 0.0 || t > 1.0 || t >= best.t) { continue; }
    let pos = a + way * t;
    best = Struck(t, pos, (pos - ball.xyz) / r, u.xyz);
  }
  return best;
}
fn bounced(vel: vec3f, out: vec3f) -> vec3f {
  let into = dot(vel, out);
  if (into >= 0.0) { return vel; }
  return (vel - out * into) * (1.0 - layer.grip) - out * into * max(0.0, layer.bounce);
}

@compute @workgroup_size(64)
fn sim(@builtin(global_invocation_id) id: vec3u) {
  let many = u32(layer.many);
  if (id.x >= view.count * many) { return; }
  let at = (view.first + id.x / many) % view.room;
  let r = records[at];
  let seed = hash(r.seed + id.x % many * 7877u);
  let life = (lifeOf(r.seed) - layer.spread) * select(1.0, 0.6 + 0.4 * lot(seed, 0u), many > 1u);
  let age = ageOf(r) - layer.spread * lot(seed, 9u);
  if (age < 0.0 || age >= life) { return; }
  let mine = at * many + id.x % many;
  let home = homeOf(r);
  var s = states[mine];
  var dt = min(0.05, f32(view.now - view.then) / TICKS); // after a long pause it does not jump
  if (s.id != seed) {
    var born = home;
    born.pos.y = max(home.pos.y, layer.ground + 1e-3); // in the floor it would have no way up
    let m = plainMotion(seed, 0.0, born, r.carried, lot(seed, 6u));
    s = State(m.pos, seed, m.vel, 0u);
    dt = min(0.05, age);
  }
  if (s.gone > 0u) { states[mine] = s; return; }
  var push = (layer.wind - vec3f(0.0, layer.gravity, 0.0)) * home.scale;
  if (layer.curl > 0.0) { push += layer.curl * flow((s.pos - vec3f(0.0, layer.curlDrift * age, 0.0)) * PI * 2.0 / layer.curlWide); }
  if (layer.pull != 0.0 || layer.turns != 0.0) {
    let to = home.pos - s.pos;
    let far = max(1e-4, length(to));
    if (far < layer.hole * home.scale) { s.gone = 1u; }
    push += (to * layer.pull - cross(turn(home.rot, vec3f(0.0, 0.0, 1.0)), to) * layer.turns) / (far * (far + 0.05));
  }
  s.vel = (s.vel + push * dt) * exp(-layer.drag * dt);
  if (layer.air > 0.0) { s.vel += (windAt(s.pos) - s.vel) * (1.0 - exp(-layer.air * dt)); }
  let first = struck(s.pos, s.pos + s.vel * dt);
  s.pos = first.pos + first.out * 1e-3; // on the wall itself, rounding could let it in
  let h = hitAt(s.pos);
  if (first.t <= 1.0) { s.vel = first.vel + bounced(s.vel - first.vel, first.out); } // a body that comes nearer pushes it
  else if (h.there && layer.bounce >= 0.0 && layer.body == 0.0) { s.pos = h.pos; s.vel = bounced(s.vel, h.out); }
  if (s.pos.y < layer.ground) { s.pos.y = layer.ground; s.vel = bounced(s.vel, vec3f(0.0, 1.0, 0.0)); }
  states[mine] = s;

  let k = age / life;
  let over = paintOver(k);
  var o: Instance;
  o.pos = s.pos;
  o.size = home.scale * mix(layer.size.x, layer.size.y, lot(seed, 2u)) * sizeOver(k);
  o.color = vec4f(mix(layer.colorA, layer.colorB, lot(seed, 5u)) * over.rgb * layer.glow, layer.alpha * over.a);
  o.vel = s.vel;
  o.angle = mix(layer.angle.x, layer.angle.y, lot(seed, 3u)) + mix(layer.spin.x, layer.spin.y, lot(seed, 4u)) * age;
  o.k = k;
  o.lot = lot(seed, 14u);
  o.record = at;
  o.life = life;
  let n = atomicAdd(&draw.instances, 1u);
  living[n] = o;
  order[n] = n;
}
