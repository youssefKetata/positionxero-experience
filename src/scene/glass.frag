uniform sampler2D behind;
uniform sampler2D flow;
uniform samplerCube studioMap;
uniform vec2 resolution;
varying vec2 coords;
varying vec3 eye, face;

float grain(vec2 p) {
  return fract(43758.5453 * sin(dot(p, vec2(12.9898, 78.233))));
}

void main() {
  vec2 screen = gl_FragCoord.xy / resolution;
  vec3 n = normalize(face);
  vec3 view = normalize(eye);
  vec2 warp = texture2D(flow, coords * 9.).rg * 2. - 1.;
  float frost = 0.1 * smoothstep(0.3, 0.8, texture2D(flow, coords + warp).g);
  vec2 bend = n.xy * (1. - 0.7 * n.z);

  // A different optical path per channel makes the narrow spectrum around
  // the bevel. Average eight rays to keep the flat faces translucent.
  vec3 glass = vec3(0.);
  for (int i = 0; i < 8; ++i) {
    float offset = float(i) * 0.1;
    vec2 randomPair = vec2(grain(screen + offset), grain(screen + 2. * offset));
    float dispersion = 0.010 + 0.012 * randomPair.y;
    vec2 sampleAt = screen + (randomPair - 0.5) * frost * 0.3 - bend * 0.1;
    vec2 delta = bend * dispersion;
    glass.r += texture2D(behind, sampleAt - delta).r;
    glass.g += texture2D(behind, sampleAt - 2. * delta).g;
    glass.b += texture2D(behind, sampleAt - 4. * delta).b;
  }
  glass *= 0.9 / 8.;

  vec3 halfway = normalize(view + normalize(vec3(-1., 0.8, -1.)));
  float nh = dot(n, halfway);
  float a2 = pow(0.003 + frost * 0.4, 4.);
  float divisor = 1. + nh * nh * (a2 - 1.);
  glass += a2 / max(3.14159265 * divisor * divisor, 1e-10);

  float fresnel = 0.1 + 0.9 * pow(1. - clamp(dot(view, n), 0., 1.), 5.);
  vec3 reflection = textureCube(studioMap, reflect(view, n)).rgb;
  glass += (1. - fresnel) * mix(glass, reflection, 0.9 * fresnel);
  gl_FragColor = vec4(1.2 * (glass + 0.06 * reflection), 1.);
}
