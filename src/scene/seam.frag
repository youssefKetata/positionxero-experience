uniform sampler2D service, flow;
uniform vec2 resolution;
uniform float dive;
varying vec2 coord;
void main() {
  vec2 uv = gl_FragCoord.xy / resolution;
  vec3 a = texture2D(flow, coord).rgb;
  vec3 b = texture2D(flow, 0.3 * coord + (a.xy - 0.5) * 2.4).rgb;
  vec3 glint = pow(abs(b), vec3(0.8)) * 2.35 + 0.08;
  float reveal = smoothstep(0.48, 0.79, dive);
  vec2 ripple = (b.xy - 0.5) * (1. - reveal);
  vec3 image = texture2D(service, uv + ripple).rgb;
  image.r = texture2D(service, uv + ripple * 1.05).r;
  image.b = texture2D(service, uv + ripple * 1.12).b;
  float amount = smoothstep(0., 1., reveal * 2. - b.y);
  gl_FragColor = vec4(mix(glint, image * (1. + 3. * (1. - reveal)), amount), 1.);
}
