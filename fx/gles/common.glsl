// OpenGL ES 3.0, so WebGL2 too. The blocks are byte for byte those of motion.wgsl, and the functions have the same lines.
// No compute shader and no storage buffer: the living come as numbers of each instance, births and poses as pictures of whole numbers.
precision highp float;
precision highp int;
precision highp usampler2D;
const float PI = 3.14159265358979;
layout(std140) uniform View {
  mat4 matrix;
  vec3 eye; float near;
  vec3 right; float far;
  vec3 up; int now;
  vec3 sun; uint first;
  vec3 ahead; uint room;
  uint count; float pixel; float soft;
} view;
layout(std140) uniform Layer {
  vec2 life, speed;
  vec2 size, angle;
  vec2 spin; float drag, gravity;
  vec3 wind; float inherit;
  float shape, radius, cone, surface;
  vec3 box; float orbit;
  vec2 wave; float ground, moves;
  vec3 colorA; float alpha;
  vec3 colorB; float glow;
  float add, soft, stretch, face;
  float kind, trail, even, spare;
  vec4 colorOver[32];
  vec4 sizeOver[8];
} layer;
uint hash(uint n) {
  uint v = n * 747796405u + 2891336453u;
  uint w = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  return (w >> 22u) ^ w;
}
float lot(uint seed, uint n) { return float(hash(seed + n * 0x9e3779b9u) >> 8u) / 16777216.0; }
vec3 turn(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}
