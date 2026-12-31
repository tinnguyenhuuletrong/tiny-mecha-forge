// Goes after common.glsl. The renderer puts `void main() { sprite(); }` behind it, with the entry of the pipeline.
layout(location = 0) in vec3 corner;
layout(location = 1) in vec3 normal;
// One of the living, 64 bytes: `Instance` of motion.wgsl.
layout(location = 2) in vec4 posSize;
layout(location = 3) in vec4 color;
layout(location = 4) in vec4 velAngle;
layout(location = 5) in uvec4 rest; // k, lot, record, life
uniform usampler2D records, poses;
out vec2 uv;
out vec4 tint;
flat out float id;
out float share;
out vec3 side;

struct Pose { vec3 pos; float scale; vec4 rot; };
struct Motion { vec3 pos, vel; };
uvec4 row(usampler2D all, int i) { return texelFetch(all, ivec2(i & 127, i >> 7), 0); }
Pose homeOf(int at) {
  if (layer.moves > 0.0) {
    int slot = int(row(records, at * 4 + 3).y);
    vec4 p = uintBitsToFloat(row(poses, slot * 2));
    return Pose(p.xyz, p.w, uintBitsToFloat(row(poses, slot * 2 + 1)));
  }
  return Pose(uintBitsToFloat(row(records, at * 4).xyz), uintBitsToFloat(row(records, at * 4 + 3).x), uintBitsToFloat(row(records, at * 4 + 1)));
}
Motion motion(uint seed, float t, Pose home, vec3 carried, float round) {
  float a = round * PI * 2.0;
  float u = lot(seed, 7u);
  float v = lot(seed, 8u);
  float speed = mix(layer.speed.x, layer.speed.y, lot(seed, 1u));
  vec3 born = vec3(0.0);
  vec3 way = vec3(0.0, 0.0, 1.0);
  if (layer.shape < 2.0) {
    float z = 1.0 - 2.0 * u;
    float r = sqrt(max(0.0, 1.0 - z * z));
    way = vec3(r * cos(a), r * sin(a), z);
    if (layer.shape == 1.0) born = way * layer.radius * (layer.surface > 0.0 ? 1.0 : pow(v, 1.0 / 3.0));
  } else if (layer.shape == 2.0) {
    float z = mix(1.0, layer.cone, u);
    float r = sqrt(max(0.0, 1.0 - z * z));
    way = vec3(r * cos(a), r * sin(a), z);
    born = vec3(cos(a), sin(a), 0.0) * layer.radius * (layer.surface > 0.0 ? 1.0 : sqrt(v));
  } else if (layer.shape == 3.0) {
    way = vec3(cos(a), sin(a), 0.0);
    born = way * layer.radius;
  } else {
    born = (vec3(round, u, v) - 0.5) * layer.box;
  }
  float kt = layer.drag * t;
  float slow = exp(-kt);
  float glide = t * (1.0 - kt / 2.0);
  float fall = t * t * (1.0 - kt / 3.0) / 2.0;
  if (kt >= 0.02) {
    glide = (1.0 - slow) / layer.drag;
    fall = (t - glide) / layer.drag;
  }
  float w = layer.orbit;
  float c = cos(w * t);
  float s = sin(w * t);
  vec3 away = born + way * speed * glide;
  vec3 fast = way * speed * slow;
  vec3 place = vec3(away.x * c - away.y * s, away.x * s + away.y * c, away.z);
  vec3 quick = vec3(fast.x * c - fast.y * s - w * place.y, fast.x * s + fast.y * c + w * place.x, fast.z);
  vec3 pull = layer.wind - vec3(0.0, layer.gravity, 0.0);
  vec3 phase = vec3(lot(seed, 11u), lot(seed, 12u), lot(seed, 13u)) * PI * 2.0;
  vec3 speedy = layer.wave.y * vec3(1.0, 1.3, 1.6);
  Motion m;
  m.pos = home.pos + carried * layer.inherit * glide
    + home.scale * (turn(home.rot, place) + pull * fall + layer.wave.x * (sin(phase + speedy * t) - sin(phase)));
  m.vel = carried * layer.inherit * slow + home.scale * (turn(home.rot, quick) + pull * glide + layer.wave.x * speedy * cos(phase + speedy * t));
  if (m.pos.y < layer.ground) {
    m.pos.y = layer.ground;
    m.vel.y = 0.0;
  }
  return m;
}
/** The matrix is for a depth of 0 to 1. Here it goes from -1 to 1. */
void put(vec3 pos) {
  gl_Position = view.matrix * vec4(pos, 1.0);
  gl_Position.z = gl_Position.z * 2.0 - gl_Position.w;
  tint = color;
  share = uintBitsToFloat(rest.x);
  id = uintBitsToFloat(rest.y);
  uv = vec2(0.0);
  side = vec3(0.0);
}
void sprite() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  vec3 pos = posSize.xyz;
  vec3 x = view.right;
  vec3 y = view.up;
  float tall = 1.0;
  if (layer.face == 1.0) { // along its way
    y = normalize(velAngle.xyz + vec3(0.0, 1e-5, 0.0));
    x = normalize(cross(y, pos - view.eye) + vec3(1e-6, 0.0, 0.0));
    tall += layer.stretch * length(velAngle.xyz) / max(posSize.w, 1e-4);
  } else {
    if (layer.face == 2.0) { // flat across the way of the emitter
      vec4 rot = homeOf(int(rest.z)).rot;
      x = turn(rot, vec3(1.0, 0.0, 0.0));
      y = turn(rot, vec3(0.0, 1.0, 0.0));
    }
    float c = cos(velAngle.w);
    float s = sin(velAngle.w);
    vec3 u = x * c + y * s;
    y = y * c - x * s;
    x = u;
  }
  put(pos + (x * q.x + y * q.y * tall) * posSize.w);
  uv = q;
}
void trail() {
  int at = int(rest.z);
  float back = float(gl_VertexID / 2) / 11.0;
  uvec4 r = row(records, at * 4 + 2);
  Motion m = motion(r.w, max(0.0, uintBitsToFloat(rest.x) * uintBitsToFloat(rest.w) - back * layer.trail), homeOf(at), uintBitsToFloat(r.xyz), uintBitsToFloat(row(records, at * 4 + 3).w));
  vec3 across = normalize(cross(m.vel + vec3(0.0, 1e-5, 0.0), m.pos - view.eye) + vec3(1e-6, 0.0, 0.0));
  float x = float(gl_VertexID & 1) * 2.0 - 1.0;
  put(m.pos + across * x * posSize.w * (1.0 - back));
  uv = vec2(x, back);
}
float sizeAt(int i) { return layer.sizeOver[i / 4][i % 4]; }
/** From the edge of this birth to that of the one before it. */
void ribbon() {
  int at = int(rest.z);
  int last = int(row(records, at * 4 + 3).z);
  bool mine = row(records, at * 4 + 3).y == row(records, last * 4 + 3).y;
  if (gl_VertexID > 1 && mine && int(row(records, at * 4).w) - int(row(records, last * 4).w) >= 0) at = last; // if not, its place in the ring has a new owner
  uvec4 r = row(records, at * 4 + 2);
  float life = uintBitsToFloat(rest.w);
  float age = min(float(view.now - int(row(records, at * 4).w)) / 65536.0, life); // the last edge is as old as it can be
  float k = age / life;
  int i = min(30, int(k * 31.0));
  float part = k * 31.0 - float(i);
  Pose home = homeOf(at);
  Motion m = motion(r.w, age, home, uintBitsToFloat(r.xyz), 0.0);
  float x = float(gl_VertexID & 1); // 1: the tip. It shrinks towards that
  float size = mix(sizeAt(i), sizeAt(i + 1), part);
  put(m.pos + turn(home.rot, vec3(0.0, 0.0, home.scale * layer.size.x * (1.0 - 2.0 * (1.0 - x) * size))));
  uv = vec2(x, 0.0);
  tint = mix(layer.colorOver[i], layer.colorOver[i + 1], part) * vec4(vec3(layer.glow), layer.alpha);
  share = k;
}
void solid() {
  vec4 q;
  if (layer.face == 1.0) { // its y along its way
    vec3 y = normalize(velAngle.xyz + vec3(0.0, 1e-5, 0.0));
    q = normalize(vec4(y.z, 0.0, -y.x, 1.0001 + y.y));
  } else {
    float n = uintBitsToFloat(rest.y);
    float z = n * 2.0 - 1.0;
    float a = n * 157.0;
    q = vec4(vec3(sqrt(1.0 - z * z) * vec2(cos(a), sin(a)), z) * sin(velAngle.w / 2.0), cos(velAngle.w / 2.0));
  }
  put(posSize.xyz + turn(q, corner) * posSize.w);
  side = turn(q, normal);
}
