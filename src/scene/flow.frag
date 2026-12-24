// 3D simplex noise using the Ashima Arts / Stefan Gustavson octahedral
// gradient construction. Evaluate only on a 64 x 64 repeating target.
uniform float time;
uniform float aspect;
varying vec2 st;

float permute(float v) {
  return mod(v * (34. * v + 1.), 289.);
}

float corner(vec3 cell, vec3 p) {
  float index = permute(cell.x + permute(cell.y + permute(cell.z)));
  vec2 lattice = mod(vec2(floor(index / 7.), index), 7.);
  vec2 xy = (2. * lattice + 0.5) / 7. - 1.;
  float z = 1. - abs(xy.x) - abs(xy.y);
  if (z <= 0.) xy -= sign(xy);
  vec3 gradient = vec3(xy, z);
  gradient *= 1.792842914 - 0.853734721 * dot(gradient, gradient);
  float weight = max(0., 0.6 - dot(p, p));
  weight *= weight;
  return weight * weight * dot(gradient, p);
}

float noise3(vec3 point) {
  vec3 cell = floor(point + dot(point, vec3(1./3.)));
  vec3 p = point - cell + dot(cell, vec3(1./6.));
  vec3 order = step(p.yzx, p);
  vec3 first = min(order, 1. - order.zxy);
  vec3 second = max(order, 1. - order.zxy);
  cell = mod(cell, 289.);
  return 42. * (
    corner(cell, p) +
    corner(cell + first, p - first + 1./6.) +
    corner(cell + second, p - second + 1./3.) +
    corner(cell + 1., p - 0.5)
  );
}

void main() {
  vec2 p = st * vec2(aspect, 1.) - 0.5;
  float t = time * 0.1;
  vec2 drift = vec2(
    noise3(vec3(p * 0.5 + 1234., t)),
    noise3(vec3(p * 0.5 + 5678., t + 10.))
  );
  vec3 q = vec3(p * 0.6 + drift * 0.7 + 1., t);
  gl_FragColor = 0.5 + 0.5 * vec4(
    noise3(q), noise3(q + 1.), noise3(q + 2.),
    noise3(vec3(p + drift.x, 3. + time * 0.005))
  );
}
