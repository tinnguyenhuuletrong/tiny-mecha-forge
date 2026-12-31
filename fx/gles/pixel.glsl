// Goes after common.glsl and finish.glsl. The looks of draw.wgsl, without the soft edge: that needs the depth of the scene, so a second pass.
in vec2 uv;
in vec4 tint;
flat in float id;
in float share;
in vec3 side;
out vec4 result;

float noise(vec2 p) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  vec2 s = f * f * (3.0 - 2.0 * f);
  float h[4];
  for (int j = 0; j < 4; j++) {
    ivec2 q = i + ivec2(j & 1, j >> 1);
    h[j] = float(hash(uint(q.x + 512) + uint(q.y + 512) * 1031u) >> 8u) / 16777216.0;
  }
  return mix(mix(h[0], h[1], s.x), mix(h[2], h[3], s.x), s.y);
}
float full(float v) { return clamp(v, 0.0, 1.0); }
/** How much of the colour is here, and how bright. */
vec2 picture() {
  float r = length(uv);
  float edge = fwidth(r);
  int kind = int(layer.kind);
  if (kind == 0) { float s = full(1.0 - r * r); return vec2(s * s, 1.0); }
  if (kind == 1) return vec2(1.0 - smoothstep(1.0 - 2.0 * edge, 1.0, r), 1.0);
  if (kind == 2) { float d = full(1.0 - abs(r - 0.84) / 0.16); return vec2(d * d, 1.0); }
  if (kind == 3) {
    float gap = 3.14159265 / (3.0 + floor(id * 3.0));
    float turn = atan(uv.y, uv.x) / gap;
    float ray = floor(turn + 0.5);
    float off = (turn - ray) * gap;
    float along = r * cos(off) / (fract(ray * 0.5) < 0.25 ? 1.0 : 0.62);
    float thin = full(1.0 - abs(r * sin(off)) / max(0.12 * (1.0 - along), 1e-4));
    float core = full(1.0 - r / 0.42);
    return vec2(min(1.0, thin * 1.6 + core * core * 2.0), 1.0 + 2.0 * core);
  }
  if (kind == 4) {
    vec2 q = uv * 2.3 + id * 97.0;
    float bumps = noise(q) * 0.65 + noise(q * 2.1) * 0.35;
    float body = 1.0 - r + (bumps - 0.5) * 0.55;
    float eaten = smoothstep(0.45, 1.0, share) * 0.7;
    vec3 ball = normalize(vec3(uv + (bumps - 0.5) * 0.8, sqrt(max(0.05, 1.0 - r * r))));
    vec3 sun = vec3(dot(view.sun, view.right), dot(view.sun, view.up), -dot(view.sun, view.ahead));
    return vec2(smoothstep(eaten + 0.1, eaten + 0.22, body), mix(0.55, 1.05, smoothstep(-0.15, 0.25, dot(ball, sun))));
  }
  float y = uv.y * 0.5 + 0.5;
  float w = full(1.0 - abs(uv.x) / max(0.04, sqrt(y) * (1.0 - smoothstep(0.8, 1.0, y))));
  return vec2(w * y, 1.0 + w * y);
}
/** One blend state for both ways: with add = 1 it covers nothing, it only brings light. */
void blended(vec3 light, float a) { result = vec4(finish(light) * a, a * (1.0 - layer.add)); }
void spritePixel() {
  vec2 p = picture();
  blended(tint.rgb * p.y, tint.a * p.x);
}
void trailPixel() {
  float across = max(0.0, 1.0 - uv.x * uv.x);
  blended(tint.rgb * (1.0 + across), tint.a * across * (1.0 - uv.y));
}
void ribbonPixel() {
  float x = uv.x;
  float lines = noise(vec2(x * 17.0, 0.5)) * 0.6 + noise(vec2(x * 41.0, 7.5)) * 0.4;
  float body = smoothstep(0.0, 0.7, x) * mix(1.0, smoothstep(share - 0.15, share + 0.15, lines), smoothstep(0.0, 0.3, share));
  float tip = smoothstep(0.86, 0.94, x) * (1.0 - share * share);
  blended(mix(layer.colorB, layer.colorA, tip) * tint.rgb, tint.a * max(body, tip) * (1.0 - smoothstep(0.97, 1.0, x)));
}
void solidPixel() {
  float light = mix(0.42 + 0.75 * full(dot(normalize(side), view.sun)), 1.0, full(layer.glow - 1.0));
  result = vec4(finish(tint.rgb * light), 1.0);
}
