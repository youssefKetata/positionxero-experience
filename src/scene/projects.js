import {
  BoxGeometry, CanvasTexture, Group, MathUtils, Mesh, MirroredRepeatWrapping,
  ShaderMaterial, SRGBColorSpace,
} from 'three'
import fragmentShader from './project.frag?raw'

const vertexShader = `
  varying vec2 screenUV;
  varying vec3 surface, eye;
  void main() {
    screenUV = uv;
    vec4 point = modelViewMatrix * vec4(position, 1.);
    surface = normalize(normalMatrix * normal);
    eye = normalize(-point.xyz);
    gl_Position = projectionMatrix * point;
  }`

// Bend the shared display housing once, preserving arc length and edge normals.
function curvedDisplay() {
  const width = 7.9462
  const height = 4.4698
  const radius = 21.1
  const center = radius * (1 - Math.cos(width / (2 * radius))) * 0.55
  const geometry = new BoxGeometry(width, height, 0.048675, 56, 32, 1)
  const { position, normal, uv } = geometry.attributes
  for (let i = 0; i < position.count; ++i) {
    const x = position.getX(i)
    const y = position.getY(i)
    const r = radius + position.getZ(i)
    const s = Math.sin(x / radius)
    const c = Math.cos(x / radius)
    const nx = normal.getX(i)
    const nz = normal.getZ(i)
    uv.setXY(i, x / width + 0.5, y / height + 0.5)
    position.setXYZ(i, r * s, y, r * c - radius + center)
    normal.setXYZ(i, c * nx + s * nz, normal.getY(i), c * nz - s * nx)
  }
  return geometry
}

function sample(image, width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width * 9 / 16
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function createProjects(state, signal) {
  const group = new Group()
  group.position.y = 0.05
  const geometry = curvedDisplay()
  const velocity = { value: 0 }
  const screens = state.images.map(image => {
    const material = new ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false,
      uniforms: { velocity, photo: { value: null }, opacity: { value: 0 } },
    })
    const screen = new Mesh(geometry, material)
    screen.visible = false
    group.add(screen)
    return { image, screen, backdrop: null }
  })

  async function load(project) {
    const { image, screen } = project
    image.loading = 'eager'
    try {
      await image.decode()
    } catch {
      // Leave the caption and case-study link available if a photo is missing.
      return
    }
    if (signal.aborted) return
    const photo = sample(image, 1024)
    photo.anisotropy = 4
    screen.material.uniforms.photo.value = photo
    const backdrop = sample(photo.image, 64)
    backdrop.wrapS = backdrop.wrapT = MirroredRepeatWrapping
    project.backdrop = backdrop
  }

  const range = screens.length + 1
  let progress = state.progress
  let page = progress * range
  let position = page
  let outro = state.outro
  let recenter = state.outro
  const wall = {
    travel: { value: 0 }, wipe: { value: 0 },
    outgoing: { value: null }, incoming: { value: null },
  }

  function update(dt) {
    // The wall tracks continuous travel while each screen settles near its stop.
    velocity.value = (state.progress - progress) * range
    progress += (state.progress - progress) * dt * 10
    page += (state.progress * range - page) * dt * 7
    const raw = progress * range
    const stop = MathUtils.lerp(Math.round(raw), raw, 0.4)
    position += (stop - position) * dt * 5
    outro += (state.outro - outro) * dt * 10
    recenter += (state.outro - recenter) * dt * 5

    const index = Math.floor(page)
    const last = screens.length - 1
    wall.wipe.value = page - index
    wall.outgoing.value = screens[Math.min(last, index - 1)]?.backdrop ?? null
    wall.incoming.value = screens[Math.min(last, index)].backdrop
    wall.travel.value = progress

    group.visible = position > 0.05 && position < range - 0.05
    if (!group.visible) return
    const envelope = Math.min(1, 2 * position, 2 * (range - position))
    for (let i = 0; i < screens.length; ++i) {
      const { screen } = screens[i]
      const offset = i + 1 - position
      const distance = Math.abs(offset)
      const opacity = envelope * (1 - MathUtils.smoothstep(distance, 0.8, 2.5))
      screen.visible = opacity > 0.004 && !!screen.material.uniforms.photo.value
      if (!screen.visible) continue
      screen.position.set(11 * Math.sin(offset), -offset, 5 * Math.cos(offset) - 6)
      screen.rotation.y = offset * 0.6
      screen.scale.setScalar(0.9 + 0.2 * Math.max(0, 1 - distance))
      screen.material.uniforms.opacity.value = opacity
    }
  }

  function dispose() {
    geometry.dispose()
    for (const { screen, backdrop } of screens) {
      screen.material.uniforms.photo.value?.dispose()
      screen.material.dispose()
      backdrop?.dispose()
    }
  }

  return {
    group, wall, update, dispose,
    load() { screens.forEach(load) },
    get flatten() { return outro },
    get pointerWeight() { return 1 - recenter },
  }
}
