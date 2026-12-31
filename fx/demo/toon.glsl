// toon.wgsl for old phones. It goes after gles/pixel.glsl and uses what is there.
void toonPixel() {
  float r = length(uv);
  float edge = fwidth(r) * 1.5;
  float bumps = 0.88 + 0.1 * sin(atan(uv.y, uv.x) * (5.0 + floor(id * 3.0)) + id * 40.0);
  float size = bumps * (1.0 - smoothstep(0.5, 1.0, share));
  float line = smoothstep(size - 0.1 - edge, size - 0.1, r);
  float tone = dot(uv, vec2(dot(view.sun, view.right), dot(view.sun, view.up))) > -0.1 ? 1.15 : 0.6;
  blended(mix(tint.rgb * tone, vec3(0.015, 0.01, 0.03), line), tint.a * (1.0 - smoothstep(size - edge, size, r)));
}
