uniform sampler2D panels, lettering;
uniform float time, imprintStyle;
varying vec2 panelUV, fieldUV, sampleUV;
varying vec3 id;
varying float dark, glow;

float imprint() {
  vec2 p = (fieldUV - 0.5) * vec2(1., 1204./250.);
  float mask = 1.;
  if (imprintStyle < 0.5) {
    p = 2. * p + 1.;
    p.x += 0.1 * sin(floor(p.y) * 3. + time);
    p = fract(p) * 1.3;
  } else if (imprintStyle < 1.5) {
    p = 1.1 * p + 0.5;
    float row = floor(p.y);
    mask = step(0.5, abs(row));
    p.x += sign(row) * time * 0.05;
    p = fract(p);
  } else {
    p = (panelUV - 0.5) * vec2(250./1204., 1.);
    p.y = fract(p.y + 0.5 - time * 0.5 * id.x) - 0.5;
    p = p * (1.3 + 5. * id.z) + vec2(0.12, 0.5);
    mask = step(0., p.x) * step(p.x, 0.23);
  }
  mask *= step(0., p.y) * step(p.y, 1.);
  return mask * step(0.5, texture2D(lettering, p).a);
}

void main() {
  vec3 color = texture2D(panels, sampleUV).rgb * (1. - dark) + 0.2 * imprint();
  float dots = length(fract(fieldUV * 414.) - 0.5);
  color *= (1. - 0.4 * smoothstep(0.2, 0.5, dots)) * 0.45;
  color *= 1. - smoothstep(0.1, 1.9, length(panelUV - 0.5));
  color *= 1. - smoothstep(0.05, 0.55, length(fieldUV - 0.5));
  gl_FragColor = vec4(color * (1. + min(1.4, glow * 2.2)), 1.);
}
