uniform sampler2D photo;
uniform float velocity, opacity;
varying vec2 screenUV;
varying vec3 surface, eye;

vec3 sampleLens(vec2 p, vec2 edge, float strength) {
  float r2 = dot(p, p);
  vec2 source = 0.5 + p * (1. - strength * r2) + edge;
  vec2 shift = edge * 0.01 - p * (0.02 * r2);
  return vec3(texture2D(photo, source).r,
              texture2D(photo, source + shift).g,
              texture2D(photo, source + 2. * shift).b);
}

void main() {
  vec2 local = screenUV - 0.5;
  vec3 n = normalize(surface);
  vec3 v = normalize(eye);
  float alignment = dot(n, v);
  vec2 tangent = (v - alignment * n).xy;
  float grazing = 1. - abs(alignment);
  vec2 edge = -0.5 * n.xy * smoothstep(0.8, 1., grazing);

  // The photograph sits just behind the curved glass.
  vec2 p = local * 0.88 - 0.055 * tangent;
  p.x += velocity * 0.15;
  vec3 color = vec3(0.);
  for (int i = 0; i < 4; i++) {
    color += sampleLens(p, edge, 0.2 + float(i) * 0.0075);
  }
  color *= 0.25 * (1. - smoothstep(0.49, 0.9, length(local)));
  color = mix(color, vec3(smoothstep(0., 0.2, eye.x)), 0.05);
  vec2 rim = abs(local + tangent * 0.42);
  color *= 1. - 0.42 * smoothstep(0.28, 0.5, max(rim.x, rim.y));
  float shine = dot(normalize(local + 0.00001), normalize(tangent + 0.00001));
  color += 0.11 * pow(max(0., grazing), 2.5) * smoothstep(0.15, 1., shine);

  vec2 d = (abs(local) - 0.5) * vec2(7.9462, 4.4698) + 0.05;
  float radius = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 0.05;
  gl_FragColor = vec4(color, opacity * (1. - smoothstep(-0.012, 0.012, radius)));
}
