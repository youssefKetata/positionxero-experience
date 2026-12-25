import {
  Color, DoubleSide, EdgesGeometry, Group, LineBasicMaterial, LineSegments,
  Mesh, MeshBasicMaterial, OrthographicCamera, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, SRGBColorSpace, Texture, Vector3, MathUtils,
} from 'three'
import panelVertex from './service.vert?raw'
import panelFragment from './service.frag?raw'
import seamFragment from './seam.frag?raw'

const gridVertex = `
  uniform float diameter;
  varying vec2 coord;
  void main() {
    coord = uv;
    vec3 p = position;
    #ifdef CURVED
      float a = p.x * 3.141593;
      p = vec3(sin(a) * .5, 1.5 * p.y, -.5 * cos(a));
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p * diameter, 1.);
  }`
const gridFragment = `
  uniform float offset;
  varying vec2 coord;
  void main() {
    #ifdef CURVED
      vec2 count = vec2(75., 50.);
      vec3 ink = vec3(1.);
      float opacity = .1;
    #else
      vec2 count = vec2(64.);
      vec3 ink = vec3(0.);
      float opacity = .02;
    #endif
    vec2 g = abs(fract(coord * count - vec2(0., 1.5 * offset)) - .5);
    vec2 q = abs(fract(coord * 9. + vec2(0., .1 * offset)) - .5);
    float crosshair = step(max(q.x,q.y), .028) * (1. - smoothstep(.0015, .003, min(q.x,q.y)));
    float alpha = opacity * smoothstep(.46, .5, max(g.x,g.y)) + .3 * crosshair;
    gl_FragColor = vec4(ink, alpha);
  }`

function grid(scene, curved, uniforms) {
  const material = new ShaderMaterial({
    defines: curved ? { CURVED: 1 } : {},
    vertexShader: gridVertex, fragmentShader: gridFragment, transparent: true,
    uniforms, depthWrite: false, side: DoubleSide,
  })
  material.forceSinglePass = true
  const mesh = new Mesh(new PlaneGeometry(1, 1, curved ? 64 : 1), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  scene.add(mesh)
}

export function chapterScene(shared, state, glass, signal, serviceTexture) {
  const daylight = new Scene()
  daylight.background = new Color('#eaf2f5')
  const camera = new OrthographicCamera(-4, 4, 4, -4, 0.1, 100)
  camera.position.z = 8
  const scroll = { value: 0 }
  const sheet = { value: 1 }
  grid(daylight, false, { offset: scroll, diameter: sheet })

  // The light scene shares the two extrusions with the glass scene.
  const mark = new Group()
  mark.scale.copy(glass.scale)
  mark.position.copy(glass.position)
  daylight.add(mark)
  const face = new MeshBasicMaterial({ color: daylight.background })
  const edge = new LineBasicMaterial({ color: 0xffffff })
  const halves = glass.children.map(({ geometry }) => {
    const piece = new Mesh(geometry, face)
    piece.add(new LineSegments(new EdgesGeometry(geometry, 45), edge))
    mark.add(piece)
    return piece
  })

  const diameter = { value: 1 }
  const dive = { value: 0 }
  const seam = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: {
      flow: shared.flow, resolution: shared.resolution,
      service: { value: serviceTexture }, dive,
    },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: seamFragment, side: DoubleSide,
  }))
  const angle = -Math.atan2(0.3764, 0.4333)
  const normal = new Vector3(-Math.sin(angle), Math.cos(angle), 0)
  mark.add(seam)

  const services = new Scene()
  const lens = new PerspectiveCamera(50, 1, 0.1, 100)
  lens.position.z = 10
  const travel = { value: 0 }
  grid(services, true, { offset: travel, diameter })
  const reel = { value: 0 }
  const peel = { value: 0 }
  const expand = { value: 0 }
  const fade = { value: 0 }
  const panel = new PlaneGeometry(1, 1, 16, 8)
  const textures = state.images.map((image, index) => {
    const art = new Texture()
    art.colorSpace = SRGBColorSpace
    art.anisotropy = 4
    const material = new ShaderMaterial({
      uniforms: { art: { value: art }, index: { value: index }, aspect: shared.aspect,
        diameter, dive, reel, peel, expand, fade },
      vertexShader: panelVertex, fragmentShader: panelFragment,
      transparent: true, side: DoubleSide, depthWrite: false,
    })
    material.forceSinglePass = true
    const mesh = new Mesh(panel, material)
    mesh.frustumCulled = false
    mesh.renderOrder = index
    services.add(mesh)
    return art
  })
  // A low-resolution mip level of the active artwork lights the far wall.
  const echo = new Mesh(new PlaneGeometry(1, 1, 64, 1), new ShaderMaterial({
    vertexShader: panelVertex, fragmentShader: panelFragment,
    uniforms: { art: { value: textures[0] }, index: { value: -1 }, aspect: shared.aspect,
      diameter, dive, reel, peel, expand, fade },
    depthWrite: false, side: DoubleSide,
  }))
  echo.frustumCulled = false
  services.add(echo)
  let loading = false
  function loadImages() {
    loading = true
    state.images.forEach(async (image, i) => {
      image.loading = 'eager'
      try { await image.decode() } catch { return }
      if (signal.aborted) return
      textures[i].image = image
      textures[i].needsUpdate = true
    })
  }

  function resize(aspect) {
    camera.right = 4 * aspect
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    lens.aspect = aspect
    lens.updateProjectionMatrix()
    diameter.value = 20 * Math.tan(Math.PI * 50 / 360) * Math.max(1, aspect)
    // Portrait layouts show just under five grid intervals across the height.
    sheet.value = 8 * (aspect < 1 ? 1.85 : aspect * 1.17)
  }

  function render(renderer, lightTarget, serviceTarget, pages) {
    if (state.distance > 0 && !loading) loadImages()
    if (state.light === 0) return
    const t = state.dive
    dive.value = t
    if (t > 0) {
      reel.value = Math.min(3, state.reel)
      peel.value = state.peel
      expand.value = state.expand
      fade.value = state.fade
      travel.value = shared.time.value * 0.01 + reel.value * 0.3
      echo.material.uniforms.art.value = textures[Math.round(reel.value) - 1] ?? textures[0]
      renderer.setRenderTarget(serviceTarget)
      renderer.render(services, lens)
    }
    if (state.cover === 1) return
    scroll.value = pages
    const zoom = t ** 1.2
    camera.zoom = 1 + 7 * zoom
    camera.position.y = -0.15 * t
    camera.updateProjectionMatrix()
    mark.quaternion.copy(glass.quaternion)
    mark.rotateY((state.turn * 0.12 + t * 0.1) * Math.PI / 2)
    mark.rotateX(-0.08 * state.turn - 0.05 * t)
    const split = MathUtils.smoothstep(t, 0, 0.45)
    const separation = (0.085 * split + 1.15 * MathUtils.smoothstep(t, 0.4, 1) ** 1.5) / 4
    halves[0].position.copy(normal).multiplyScalar(separation)
    halves[1].position.copy(halves[0].position).negate()
    seam.visible = t > 0
    seam.rotation.set((1 - MathUtils.smoothstep(t, 0.45, 1)) * Math.PI / 2, 0, angle, 'ZXY')
    seam.scale.set(0.66 * (1 + 1.5 * zoom), 0.1432 * (1 + 40 * zoom), 1)
    renderer.setRenderTarget(lightTarget)
    renderer.render(daylight, camera)
  }

  function dispose() {
    const owned = new Set(textures)
    for (const scene of [daylight, services]) scene.traverse(object => {
      if (object.material) owned.add(object.material)
      if (object.geometry && !halves.includes(object)) owned.add(object.geometry)
    })
    for (const resource of owned) resource.dispose()
  }
  return { render, resize, dispose }
}
