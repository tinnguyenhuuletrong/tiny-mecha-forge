// From light to a colour for the screen, in each pixel shader: an old phone draws straight to the screen, in one pass.
// Your game has its own tone? Give this text of yours to the renderer.
vec3 finish(vec3 c) {
  vec3 m = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(m, 0.0, 1.0), vec3(1.0 / 2.2));
}
