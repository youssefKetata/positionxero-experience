import {
  BufferGeometry, Float32BufferAttribute, HalfFloatType, Mesh, OrthographicCamera,
  RepeatWrapping, ShaderMaterial, SRGBColorSpace, UnsignedByteType, Vector2, WebGLRenderTarget,
} from 'three'
import noise from './flow.frag?raw'
import reveal from './reveal.frag?raw'

const vertexShader = `
  varying vec2 st;
  void main() {
    st = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0., 1.);
  }`

// Render the pattern below screen resolution so the panel texture filters
// the hard band edges before they are magnified by the glass.
const patternShader = `
  uniform sampler2D flow;
  uniform float pattern;
  varying vec2 st;
  void main() {
    vec4 field = texture2D(flow, st);
    vec3 color;
    if (pattern < 0.5) {
      color = vec3(0.1, 0.66, 0.9) * smoothstep(vec3(0.5, 0.2, 0.), vec3(1.), field.rgb);
    } else if (pattern < 1.5) {
      color = vec3(step(0.5, fract(9. * field.w)));
    } else {
      color = mix(vec3(0.02, 0.027, 0.039), vec3(0.18, 0.902, 1.), smoothstep(0.42, 0.92, field.w));
      color = mix(color, vec3(1., 0.416, 0.122), smoothstep(0.82, 1., field.y));
    }
    gl_FragColor = vec4(color, 1.);
  }`

const wakeShader = `
  uniform vec2 pointer, velocity;
  uniform float aspect;
  uniform sampler2D previous;
  varying vec2 st;
  void main() {
    vec2 d = (st - pointer) * vec2(aspect, 1.);
    vec2 drift = texture2D(previous, st).xy * 0.965;
    drift += 6. * velocity * exp(-70. * dot(d, d));
    gl_FragColor = vec4(drift, 0., 1.);
  }`

const vignette = `
  uniform sampler2D source, wake, daylight, services;
  uniform vec2 resolution;
  uniform float light, wipeBlur, cover;
  varying vec2 st;
  void main() {
    vec2 displacement = texture2D(wake, st).xy;
    vec2 drift = displacement * 0.01;
    float radius = length(st - 0.5);
    float glow = length(displacement);
    vec3 color = vec3(0.);
    if (light < 1.) {
      color = texture2D(source, st + drift).rgb;
      color *= (1. - smoothstep(0., 1.2, radius)) * (1. + 0.8 * glow);
    }
    float vignette = 1. - smoothstep(0.3, 1.5, radius);
    if (light > 0. && cover < 1.) {
      vec3 paper = texture2D(daylight, st - drift).rgb;
      float width = 1. / resolution.y + abs(wipeBlur) * 0.2;
      float boundary = light * (1. + width) - dot(st, vec2(0.22, 0.78));
      color = mix(color, paper * vignette * (1. + 0.15 * glow), smoothstep(0., width, boundary));
    }
    if (cover > 0.) {
      vec3 reel = texture2D(services, st + drift).rgb;
      color = mix(color, reel * vignette * (1. + 0.8 * glow), cover);
    }
    gl_FragColor = vec4(color, 1.);
  }`

const threshold = `
  uniform sampler2D source;
  varying vec2 st;
  void main() {
    vec3 c = texture2D(source, st).rgb;
    float peak = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(c * smoothstep(0.95, 1.2, peak), 1.);
  }`

const blur = `
  uniform sampler2D source;
  uniform vec2 axis;
  varying vec2 st;
  void main() {
    float weights[5] = float[5](0.227, 0.194, 0.121, 0.054, 0.016);
    vec3 light = texture2D(source, st).rgb * weights[0];
    for (int i = 1; i <= 4; ++i) {
      vec2 dx = axis * float(i);
      light += (texture2D(source, st + dx).rgb + texture2D(source, st - dx).rgb) * weights[i];
    }
    gl_FragColor = vec4(light, 1.);
  }`

export function createPasses(renderer, shared) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const triangle = new BufferGeometry()
  triangle.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const targets = []
  const meshes = []

  function target(size = 1, options = {}) {
    const buffer = new WebGLRenderTarget(size, size, {
      type: HalfFloatType, depthBuffer: false, ...options,
    })
    targets.push(buffer)
    return buffer
  }

  function pass(fragmentShader, uniforms = {}) {
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms },
      depthTest: false, depthWrite: false,
    })
    const mesh = new Mesh(triangle, material)
    mesh.frustumCulled = false
    meshes.push(mesh)
    return output => {
      renderer.setRenderTarget(output)
      renderer.render(mesh, camera)
    }
  }

  const flow = target(64, { wrapS: RepeatWrapping, wrapT: RepeatWrapping })
  const panels = target(1, { wrapS: RepeatWrapping, wrapT: RepeatWrapping })
  const behind = target(512)
  const scene = target(1, { depthBuffer: true })
  const daylight = target(1, { depthBuffer: true })
  // The service images and grid stay in [0, 1]. Keep shadow detail in sRGB
  // at four bytes per pixel and reserve HDR targets for the glass and glints.
  const services = target(1, { type: UnsignedByteType, colorSpace: SRGBColorSpace })
  const mixed = target()
  const glow = target()
  const temp = target()
  let previous = target(128)
  let current = target(128)
  Object.assign(shared, {
    flow: { value: flow.texture }, behind: { value: behind.texture },
    pattern: { value: 2 }, panels: { value: panels.texture },
    wake: { value: previous.texture },
  })
  const generateFlow = pass(noise)
  const paint = pass(patternShader)
  const drift = pass(wakeShader, { previous: shared.wake })
  const copy = pass(`
    uniform sampler2D source;
    varying vec2 st;
    void main() { gl_FragColor = texture2D(source, st); }
  `, { source: { value: scene.texture } })
  const light = { value: 0 }, wipeBlur = { value: 0 }, cover = { value: 0 }
  const shade = pass(vignette, {
    source: { value: scene.texture }, daylight: { value: daylight.texture },
    services: { value: services.texture }, light, wipeBlur, cover,
  })
  const isolate = pass(threshold, { source: { value: mixed.texture } })
  const blurX = pass(blur, { source: { value: glow.texture }, axis: { value: new Vector2(1/256, 0) } })
  const blurY = pass(blur, { source: { value: temp.texture }, axis: { value: new Vector2(0, 1/256) } })
  const showProjects = { value: false }
  const composite = pass(reveal, {
    sceneColor: { value: mixed.texture }, bloom: { value: glow.texture },
    projects: { value: scene.texture }, showProjects,
  })

  function resize(width, height) {
    scene.setSize(width, height)
    daylight.setSize(width, height)
    services.setSize(width, height)
    mixed.setSize(width, height)
    panels.setSize(Math.max(1, Math.round(width * 0.4)), Math.max(1, Math.round(height * 0.4)))
    for (const buffer of [temp, glow]) {
      buffer.setSize(Math.max(1, Math.floor(width / 4)), Math.max(1, Math.floor(height / 4)))
    }
  }

  function render(wall, glass, projects, view, chapters, scroll) {
    const state = scroll.chapters.state
    if (state.finished) return
    light.value = state.light
    wipeBlur.value = state.blur
    cover.value = state.cover
    if (state.light < 1 || (state.dive > 0 && state.cover < 1)) generateFlow(flow)
    drift(current)
    shared.wake.value = current.texture
    const old = previous
    previous = current
    current = old

    if (state.light < 1) {
      paint(panels)
      renderer.setRenderTarget(scene)
      renderer.render(wall, view)
      // The glass samples a separate, deliberately lower resolution copy.
      copy(behind)
      renderer.setRenderTarget(scene)
      renderer.autoClear = false
      renderer.render(glass, view)
      renderer.autoClear = true
    }
    chapters.render(renderer, daylight, services, scroll.pages)

    shade(mixed)
    isolate(glow)
    blurX(temp)
    blurY(glow)
    // Reuse the scene buffer after bloom so the panels stay sharp over the X.
    showProjects.value = projects.visible
    if (projects.visible) {
      renderer.setRenderTarget(scene)
      renderer.setClearAlpha(0)
      renderer.render(projects, view)
      renderer.setClearAlpha(1)
    }
    composite(null)
  }

  function dispose() {
    triangle.dispose()
    for (const mesh of meshes) mesh.material.dispose()
    for (const buffer of targets) buffer.dispose()
  }

  return {
    render, resize, dispose, serviceTexture: services.texture,
    compile: () => Promise.all(meshes.map(mesh => renderer.compileAsync(mesh, camera))),
  }
}
