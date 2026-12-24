uniform sampler2D panels, lettering, atlas;
uniform sampler2D outgoing, incoming;
uniform vec2 resolution;
uniform float wipe, travel;
varying vec4 workUV;
varying float coverage;
uniform float time, imprintStyle, title;
varying vec2 panelUV, fieldUV, sampleUV, titleUV;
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

vec3 projectLight() {
  vec3 a = texture2D(outgoing, workUV.xy).rgb;
  vec3 b = texture2D(incoming, workUV.zw).rgb;
  float edge = 1.06 * wipe - gl_FragCoord.x / resolution.x;
  vec3 light = mix(a, b, smoothstep(0., 0.06, edge));
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(0.01299, 0.07823))) * 43758.5453);
  float peak = max(light.r, max(light.g, light.b));
  return max(2. * light - peak, 0.) * 0.85 * (0.9 + 0.1 * grain);
}

void main() {
  float amount = smoothstep(0.1, 0.3, title) * (1. - smoothstep(0.9, 1., title));
  vec3 color = texture2D(panels, sampleUV).rgb * (1. - dark) * (1. - 0.5 * amount);
  if (amount < 1.) color += 0.2 * imprint() * (1. - amount);
  if (travel > 0. && travel < 1.) color = mix(color, projectLight(), coverage);
  color *= 1. - smoothstep(0.1, 1.9, length(panelUV - 0.5));
  if (amount > 0.) color += texture2D(atlas, titleUV).a * 0.45 * amount;
  float dots = length(fract(fieldUV * 414.) - 0.5);
  color *= (1. - 0.4 * smoothstep(0.2, 0.5, dots)) * 0.45;
  color *= 1. - smoothstep(0.05, 0.55, length(fieldUV - 0.5));
  gl_FragColor = vec4(color * (1. + min(1.4, glow * 2.2)), 1.);
}
