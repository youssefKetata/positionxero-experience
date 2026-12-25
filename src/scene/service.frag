uniform sampler2D art;
uniform float index, dive, peel, fade;
varying vec2 coords;
void main() {
  vec2 p = coords - 0.5;
  if (index < 0.) {
    vec3 glow = textureLod(art, vec2(0.5 + 0.7 * p.x, coords.y), 4.6).rgb;
    gl_FragColor = vec4(glow * (1. - coords.x) * 0.4 * (1. - peel * 0.92), 1.);
    return;
  }
  vec3 color = texture2D(art, coords).rgb;
  float light = index == 2. ? 1. - fade : 1. - smoothstep(0.3, 1., length(p));
  gl_FragColor = vec4(color * 0.7 * light, smoothstep(0.5, 1., dive));
}
