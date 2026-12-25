uniform float diameter, index, aspect, dive, reel, peel, expand;
varying vec2 coords;
void main() {
  coords = uv;
  vec2 p = position.xy * vec2(0.453333, 0.3);
  p.x += 0.95 * (index + 1. - reel) - 0.05 * (1. - peel);
  if (index < 2.) p.x -= 0.5 * expand;
  if (index < 0.) p = position.xy * vec2(1.4, 1.7);
  float phase = 3.141593 * p.x + 8. * (1. - dive) - 2. * peel;
  float z = -4. * dive * (1. - peel) * sin(phase);
  vec4 projected = projectionMatrix * modelViewMatrix * vec4(p * diameter, z, 1.);
  if (index == 2.) {
    float amount = smoothstep(0., 1., 1.3 * expand - 0.3 * uv.x);
    float ratio = aspect * 9. / 16.;
    vec2 fit = min(vec2(ratio, 1. / ratio), 1.);
    coords = 0.5 + position.xy * mix(vec2(1.), fit, amount);
    projected = mix(projected, vec4(position.xy * 2., 0., 1.), amount);
  }
  gl_Position = projected;
}
