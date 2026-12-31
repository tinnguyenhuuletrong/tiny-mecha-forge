// The same lines as look() and motion() in core.ts. Change both, or the test says so.
const TICKS = 65536.0;
const PI = 3.14159265358979;

struct View {
  matrix: mat4x4f,
  eye: vec3f, near: f32,
  right: vec3f, far: f32,
  up: vec3f, now: i32,
  sun: vec3f, first: u32,   // where the sun is; the first living record
  ahead: vec3f, room: u32,  // which way the camera looks; how many records the ring has
  count: u32,               // and how many of them can be alive
  pixel: f32, soft: f32,    // 2 in the half-size picture; 0: nothing fades at the ground
};
struct Layer {
  life: vec2f, speed: vec2f,
  size: vec2f, angle: vec2f,
  spin: vec2f, drag: f32, gravity: f32,
  wind: vec3f, inherit: f32,
  shape: f32, radius: f32, cone: f32, surface: f32,
  box: vec3f, orbit: f32,
  wave: vec2f, ground: f32, moves: f32, // moves: a local layer, goes with its emitter
  colorA: vec3f, alpha: f32,
  colorB: vec3f, glow: f32,
  add: f32, soft: f32, stretch: f32, face: f32,
  kind: f32, trail: f32, even: f32, spare: f32,
  colorOver: array<vec4f, 32>,
  sizeOver: array<vec4f, 8>,
};
struct Record { pos: vec3f, birth: i32, rot: vec4f, carried: vec3f, seed: u32, scale: f32, slot: u32, before: u32, round: f32 };
struct Pose { pos: vec3f, scale: f32, rot: vec4f };
/** 64 bytes: all that a shader needs to draw one. */
struct Instance { pos: vec3f, size: f32, color: vec4f, vel: vec3f, angle: f32, k: f32, lot: f32, record: u32, life: f32 };
struct Motion { pos: vec3f, vel: vec3f };

@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> layer: Layer;
@group(0) @binding(2) var<storage, read> records: array<Record>;
@group(0) @binding(3) var<storage, read> poses: array<Pose>;

fn hash(n: u32) -> u32 {
  let v = n * 747796405u + 2891336453u;
  let w = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  return (w >> 22u) ^ w;
}
fn lot(seed: u32, n: u32) -> f32 { return f32(hash(seed + n * 0x9e3779b9u) >> 8u) / 16777216.0; }
fn turn(q: vec4f, v: vec3f) -> vec3f {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}
fn lifeOf(seed: u32) -> f32 { return mix(layer.life.x, layer.life.y, lot(seed, 0u)); }
fn homeOf(r: Record) -> Pose {
  if (layer.moves > 0.0) { return poses[r.slot]; }
  return Pose(r.pos, r.scale, r.rot);
}
fn sizeAt(i: u32) -> f32 { return layer.sizeOver[i / 4u][i % 4u]; }
/** The curves at a share of life: times what it was born with. */
fn sizeOver(k: f32) -> f32 { let i = min(30u, u32(k * 31.0)); return mix(sizeAt(i), sizeAt(i + 1u), k * 31.0 - f32(i)); }
fn paintOver(k: f32) -> vec4f { let i = min(30u, u32(k * 31.0)); return mix(layer.colorOver[i], layer.colorOver[i + 1u], k * 31.0 - f32(i)); }

fn motion(seed: u32, t: f32, home: Pose, carried: vec3f, round: f32) -> Motion {
  let a = round * PI * 2.0;
  let u = lot(seed, 7u);
  let v = lot(seed, 8u);
  let speed = mix(layer.speed.x, layer.speed.y, lot(seed, 1u));
  var born = vec3f(0.0);
  var way = vec3f(0.0, 0.0, 1.0);
  if (layer.shape < 2.0) {
    let z = 1.0 - 2.0 * u;
    let r = sqrt(max(0.0, 1.0 - z * z));
    way = vec3f(r * cos(a), r * sin(a), z);
    if (layer.shape == 1.0) { born = way * layer.radius * select(pow(v, 1.0 / 3.0), 1.0, layer.surface > 0.0); }
  } else if (layer.shape == 2.0) {
    let z = mix(1.0, layer.cone, u);
    let r = sqrt(max(0.0, 1.0 - z * z));
    way = vec3f(r * cos(a), r * sin(a), z);
    born = vec3f(cos(a), sin(a), 0.0) * layer.radius * select(sqrt(v), 1.0, layer.surface > 0.0);
  } else if (layer.shape == 3.0) {
    way = vec3f(cos(a), sin(a), 0.0);
    born = way * layer.radius;
  } else {
    born = (vec3f(round, u, v) - 0.5) * layer.box;
  }
  let kt = layer.drag * t;
  let slow = exp(-kt);
  var glide = t * (1.0 - kt / 2.0);
  var fall = t * t * (1.0 - kt / 3.0) / 2.0;
  if (kt >= 0.02) {
    glide = (1.0 - slow) / layer.drag;
    fall = (t - glide) / layer.drag;
  }
  let w = layer.orbit;
  let c = cos(w * t);
  let s = sin(w * t);
  let far = born + way * speed * glide;
  let fast = way * speed * slow;
  let place = vec3f(far.x * c - far.y * s, far.x * s + far.y * c, far.z);
  let quick = vec3f(fast.x * c - fast.y * s - w * place.y, fast.x * s + fast.y * c + w * place.x, fast.z);
  let pull = layer.wind - vec3f(0.0, layer.gravity, 0.0);
  let phase = vec3f(lot(seed, 11u), lot(seed, 12u), lot(seed, 13u)) * PI * 2.0;
  let speedy = layer.wave.y * vec3f(1.0, 1.3, 1.6);
  var m: Motion;
  m.pos = home.pos + carried * layer.inherit * glide
    + home.scale * (turn(home.rot, place) + pull * fall + layer.wave.x * (sin(phase + speedy * t) - sin(phase)));
  m.vel = carried * layer.inherit * slow + home.scale * (turn(home.rot, quick) + pull * glide + layer.wave.x * speedy * cos(phase + speedy * t));
  if (m.pos.y < layer.ground) {
    m.pos.y = layer.ground;
    m.vel.y = 0.0;
  }
  return m;
}
fn ageOf(r: Record) -> f32 { return f32(view.now - r.birth) / TICKS; }
fn look(at: u32, r: Record, age: f32, life: f32) -> Instance {
  let home = homeOf(r);
  let m = motion(r.seed, age, home, r.carried, r.round);
  let k = age / life;
  let over = paintOver(k);
  var o: Instance;
  o.pos = m.pos;
  o.size = home.scale * mix(layer.size.x, layer.size.y, lot(r.seed, 2u)) * sizeOver(k);
  o.color = vec4f(mix(layer.colorA, layer.colorB, lot(r.seed, 5u)) * over.rgb * layer.glow, layer.alpha * over.a);
  o.vel = m.vel;
  o.angle = mix(layer.angle.x, layer.angle.y, lot(r.seed, 3u)) + mix(layer.spin.x, layer.spin.y, lot(r.seed, 4u)) * age;
  o.k = k;
  o.lot = lot(r.seed, 14u);
  o.record = at;
  o.life = life;
  return o;
}
