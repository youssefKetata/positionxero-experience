uniform sampler2D sceneColor, bloom, blueprint;
uniform float uLoaded, aspect;
varying vec2 st;

vec3 illuminated(vec2 p) {
  return 1.3 * (texture2D(sceneColor, p).rgb + 0.25 * texture2D(bloom, p).rgb);
}

void main() {
  if (uLoaded >= 0.999) {
    gl_FragColor = vec4(illuminated(st), 1.);
    return;
  }

  // The wave travels in units of the longer screen dimension. Only the
  // advancing edge displaces the image, leaving the center undistorted.
  vec2 ratio = min(vec2(aspect, 1. / aspect), vec2(1.));
  vec2 radial = (st - 0.5) * ratio;
  float wave = smoothstep(0., 0.2 + 0.7 * uLoaded, 1.4 * uLoaded - length(radial));
  vec2 offset = 0.1 * sin(3.14159265 * wave) * normalize(radial + 1e-6);

  vec2 paperUV = (st - offset - 0.5) * ratio;
  float mask = 1.;
  if (aspect > 1.) {
    paperUV /= 0.8;
    mask = 1. - smoothstep(0.4, 0.5, abs(paperUV.x));
  }
  vec3 ink = texture2D(blueprint, paperUV + 0.5).rgb * mask;
  vec2 sceneUV = 0.5 + (st - 0.5) * mix(0.5, 1., uLoaded) - offset;
  vec3 color = mix(ink, illuminated(sceneUV), smoothstep(0., 0.5, wave));
  gl_FragColor = vec4(color, 1.);
}
