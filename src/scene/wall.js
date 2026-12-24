import {
  DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  PlaneGeometry, Scene, ShaderMaterial,
} from 'three'
import wallFragment from './wall.frag?raw'
import { worksAtlas } from './works-atlas.js'

const bend = `
  uniform float diameter;
  vec3 cylinder(vec2 p) {
    float angle = p.x * 3.14159265;
    return diameter * vec3(0.5 * sin(angle), p.y * 1.5, -0.5 * cos(angle));
  }`

// Split some of the large panels once more, keeping a narrow black seam.
function panels() {
  const geometry = new InstancedBufferGeometry().copy(new PlaneGeometry(1, 1, 2, 2))
  const layout = []
  const ids = []
  function tile(x, y, size) {
    if (size === 0.25 && Math.random() < 0.5) {
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        tile(x + dx * size / 4, y + dy * size / 4, size / 2)
      }
    } else {
      layout.push(x, y, size)
      ids.push(Math.random(), Math.random(), Math.random())
    }
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    tile((i - 1.5) / 4, (j - 1.5) / 4, 0.25)
  }
  geometry.setAttribute('tile', new InstancedBufferAttribute(new Float32Array(layout), 3))
  geometry.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(ids), 3))
  geometry.instanceCount = layout.length / 3
  return geometry
}

const panelVertex = bend + `
  attribute vec3 tile, seed;
  uniform sampler2D wake;
  uniform float blackout, blackoutSeed, shift, shiftSeed, aspect, title, travel, wipe;
  varying vec2 panelUV, fieldUV, sampleUV, titleUV;
  varying vec4 workUV;
  varying float coverage;
  varying vec3 id;
  varying float dark, glow;

  float random(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }
  vec2 project(vec2 point) {
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(point, 0., 1.);
    return clip.xy / clip.w * 0.5 + 0.5;
  }
  vec2 cover(vec2 p) {
    float ratio = aspect * 9. / 16.;
    return 0.5 + (p - 0.5) * min(vec2(ratio, 1. / ratio), 1.);
  }
  void main() {
    vec2 flatPoint = tile.xy + position.xy * (tile.z - 0.006);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(cylinder(flatPoint), 1.);
    panelUV = uv;
    fieldUV = tile.xy + 0.5 + (uv - 0.5) * tile.z;
    id = seed;
    vec2 projected = project(tile.xy * diameter);
    glow = length(texture2D(wake, projected).xy);
    dark = step(random(seed.xy + floor(blackoutSeed * 5.) / 5.), blackout);
    sampleUV = project(flatPoint * diameter * 0.5);
    coverage = smoothstep(0., 0.3, 6.4 * travel - projected.x) * (1. - smoothstep(0.9, 1., travel));
    float row = 0.5 - random(seed.yz);
    float remaining = 1. - wipe;
    workUV.xy = cover(sampleUV + vec2(-0.5 * wipe, row * wipe * wipe));
    workUV.zw = cover(sampleUV + vec2(0.5 * remaining, row * remaining * remaining));
    vec2 key = seed.xy + floor(shiftSeed * 5.) / 5.;
    if (random(key) < 0.5) sampleUV += (vec2(random(key), random(key + 10.)) - 0.5) * shift;

    // Six words across the viewport. Rotate in screen-height units first
    // so the lettering keeps its proportions on portrait displays.
    vec2 p = (sampleUV - 0.5) * vec2(aspect, 1.);
    float c = cos(0.05), s = sin(0.05);
    p = mat2(c, s, -s, c) * p;
    titleUV = p * vec2(1., 512./176.) * (1.5 / aspect) + vec2(0.5 + title * 0.12, 0.5);
  }`

const gridVertex = bend + `
  varying vec2 st;
  void main() {
    st = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(cylinder(position.xy) * 0.985, 1.);
  }`

const gridLines = `
  uniform float gridOffset;
  varying vec2 st;
  void main() {
    vec2 line = abs(fract(st * 64. - vec2(0., gridOffset * 1.5)) - 0.5);
    gl_FragColor = vec4(vec3(1.), 0.1 * smoothstep(0.46, 0.5, max(line.x, line.y)));
  }`

const gridCrosses = `
  uniform float gridOffset;
  varying vec2 st;
  void main() {
    vec2 d = abs(fract(st * 9. + vec2(0., gridOffset * 0.1)) - 0.5);
    float crosshair = (1. - smoothstep(0.0015, 0.003, min(d.x, d.y))) * step(max(d.x,d.y), 0.028);
    gl_FragColor = vec4(vec3(1.), 0.3 * crosshair);
  }`

export function createWall(shared, projects) {
  const scene = new Scene()
  const uniforms = {
    ...shared, ...projects, diameter: { value: 1 }, imprintStyle: { value: 0 },
    shift: { value: 0 }, shiftSeed: { value: 0 },
    blackout: { value: 0 }, blackoutSeed: { value: 0 },
    gridOffset: { value: 0 }, signOpacity: { value: 1 },
    title: { value: 0 }, atlas: { value: worksAtlas() },
  }

  function layer(geometry, vertexShader, fragmentShader) {
    const material = new ShaderMaterial({
      uniforms, vertexShader, fragmentShader,
      transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
    })
    material.forceSinglePass = true
    const mesh = new Mesh(geometry, material)
    mesh.renderOrder = scene.children.length
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }

  layer(panels(), panelVertex, wallFragment)
  layer(new PlaneGeometry(1, 1, 64, 64), gridVertex, gridLines)
  layer(new PlaneGeometry(1, 1, 8, 8), gridVertex, gridCrosses)
  const sign = layer(new PlaneGeometry(28, 28 * 250 / 1204), `
    varying vec2 st;
    void main() {
      st = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
    }`, `
    varying vec2 st;
    uniform sampler2D lettering;
    uniform float signOpacity;
    void main() {
      gl_FragColor = vec4(vec3(1.5), texture2D(lettering, st).a * signOpacity);
    }`)
  sign.position.set(0, 1, -15)

  let nextPattern = 1.5
  let queuedPattern = 1
  let nextBlackout = 1
  let nextShift = 0.5
  let slide = { from: 0, to: 0, start: 0 }
  let shiftKey = { ...slide }
  let blackoutKey = { ...slide }

  function interpolate(time, change, duration) {
    const remaining = Math.max(0, 1 - (time - change.start) / duration)
    return change.to + (change.from - change.to) * remaining ** 3
  }

  function update(time, dt, scroll) {
    sign.visible = scroll.state.lettering > 0
    uniforms.signOpacity.value = scroll.state.lettering
    uniforms.title.value += (scroll.state.progress - uniforms.title.value) * dt * 3
    uniforms.gridOffset.value += (scroll.pages * 0.1 - uniforms.gridOffset.value) * dt * 5
    if (time >= nextPattern) {
      const pick = Math.floor(Math.random() * 3)
      queuedPattern = pick === queuedPattern ? (pick + 1) % 3 : pick
      uniforms.pattern.value = queuedPattern
      nextPattern = time + 1 + Math.random()
    }
    if (time >= nextBlackout) {
      uniforms.blackout.value = queuedPattern === 0 ? 0 : Math.random() * 0.5
      blackoutKey = { from: uniforms.blackoutSeed.value, to: Math.random(), start: time }
      uniforms.imprintStyle.value = Math.floor(Math.random() * 3)
      nextBlackout = time + 1 + Math.random()
    }
    if (time >= nextShift) {
      slide = { from: uniforms.shift.value, to: Math.random(), start: time }
      shiftKey = { from: uniforms.shiftSeed.value, to: Math.random(), start: time }
      nextShift = time + 0.1 + Math.random() * 5
    }
    uniforms.shift.value = queuedPattern === 0 ? 0 : interpolate(time, slide, 0.8)
    uniforms.shiftSeed.value = interpolate(time, shiftKey, 0.3)
    uniforms.blackoutSeed.value = interpolate(time, blackoutKey, 0.3)
  }

  function resize(camera) {
    // Size the cylinder before the four-degree camera push-in. The lettering
    // uses the final projection so that it fits the portrait viewport.
    const slope = Math.tan((camera.fov + 4) * Math.PI / 360)
    const aspect = camera.aspect
    uniforms.diameter.value = 20 * slope * Math.max(1, aspect)
    const visibleWidth = 2 * (9.5 - sign.position.z) * Math.tan(camera.fov * Math.PI / 360) * aspect
    sign.scale.setScalar(aspect < 1 ? Math.min(1, 0.92 * visibleWidth / 28) : 1)
  }
  return { scene, resize, update, dispose: () => uniforms.atlas.value.dispose() }
}
