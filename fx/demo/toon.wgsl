// The smoke of another game, a comic: hard edge, two tones, a line of ink. It goes after draw.wgsl and uses what is there.
@fragment
fn toonPixel(i: Out) -> @location(0) vec4f {
  let r = length(i.uv);
  let edge = fwidth(r) * 1.5;
  let bumps = 0.88 + 0.1 * sin(atan2(i.uv.y, i.uv.x) * (5.0 + floor(i.lot * 3.0)) + i.lot * 40.0);
  let size = bumps * (1.0 - smoothstep(0.5, 1.0, i.k)); // it does not fade, it gets small
  let line = smoothstep(size - 0.1 - edge, size - 0.1, r);
  let sun = vec2f(dot(view.sun, view.right), dot(view.sun, view.up));
  let tone = select(0.6, 1.15, dot(i.uv, sun) > -0.1);
  let hard = 1.0 - smoothstep(size - edge, size, r);
  return blended(vec4f(mix(i.color.rgb * tone, vec3f(0.015, 0.01, 0.03), line), hard * seen(i.at)));
}
