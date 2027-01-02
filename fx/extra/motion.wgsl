// Goes after motion.wgsl, where motion() and look() are now called plainMotion() and plainLook(). The same lines as core.ts beside this.
/** It never piles up: what comes in goes out. */
fn flow(p: vec3f) -> vec3f {
  let q = p * 2.17 + vec3f(5.2, 1.3, 8.1);
  return sin(p.zxy) + cos(p.yzx) + 0.5 * (sin(q.zxy) + cos(q.yzx));
}
fn carriedBy(seed: u32, t: f32, home: Pose, carried: vec3f, round: f32) -> Motion {
  let own = select(t, lifeOf(seed) - t, layer.back > 0.0);
  var m = plainMotion(seed, own, home, select(carried, vec3f(0.0), layer.seek > 0.0), round);
  if (layer.swirl > 0.0) {
    let k = PI * 2.0 / layer.wide;
    m.pos += layer.swirl * home.scale * (1.0 - exp(-4.0 * own)) * flow((m.pos - vec3f(0.0, layer.drift * own, 0.0)) * k);
  }
  let near = own / lifeOf(seed);
  if (layer.seek > 0.0) { m.pos = mix(m.pos, home.pos + carried, near * near); }
  return m;
}
fn motion(seed: u32, t: f32, home: Pose, carried: vec3f, round: f32) -> Motion {
  var m = carriedBy(seed, t, home, carried, round);
  if (layer.swirl > 0.0 || layer.seek > 0.0) { m.vel = (carriedBy(seed, t + 1.0 / 64.0, home, carried, round).pos - m.pos) * 64.0; } // measured
  else if (layer.back > 0.0) { m.vel = -m.vel; }
  return m;
}
fn look(at: u32, r: Record, age: f32, life: f32) -> Instance {
  var o = plainLook(at, r, age, life);
  if (layer.paint > 0.0) {
    let paint = unpack4x8unorm(r.before).rgb; // the root of it: dark ones keep their steps
    o.color = vec4f(o.color.rgb * paint * paint, o.color.a);
  }
  return o;
}
