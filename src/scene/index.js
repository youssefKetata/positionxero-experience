import {
  Euler, OrthographicCamera, PerspectiveCamera, Quaternion, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { glassMark } from './glass.js'
import { createWall } from './wall.js'
import { createPasses } from './passes.js'
import { createProjects } from './projects.js'
import { chapterScene } from './chapters.js'
import { snapshot, studio, wordmark } from './textures.js'

export function createScene(canvas, scroll, signal) {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  if (!renderer.extensions.has('EXT_color_buffer_float') &&
      !renderer.extensions.has('EXT_color_buffer_half_float')) {
    renderer.dispose()
    throw new Error('Floating-point render targets are unavailable')
  }

  const camera = new PerspectiveCamera(45, 1, 0.1, 1000)
  const flat = new OrthographicCamera(-4, 4, 4, -4, 0.1, 100)
  const pointer = new Vector2(0.5, 0.5)
  const previous = pointer.clone()
  const velocity = new Vector2()
  const screen = new Vector2()
  const uniforms = {
    aspect: { value: 1 }, resolution: { value: screen }, time: { value: 0 },
    pointer: { value: pointer }, velocity: { value: velocity },
    studioMap: { value: studio() }, lettering: { value: wordmark() },
    uLoaded: { value: 0 }, blueprint: { value: null },
  }
  const passes = createPasses(renderer, uniforms)
  const projects = createProjects(scroll.gallery, signal)
  const wall = createWall(uniforms, projects.wall)
  const glass = glassMark(uniforms)
  const chapters = chapterScene(uniforms, scroll.chapters.state, glass, signal, passes.serviceTexture)

  function resize() {
    const width = Math.max(1, canvas.clientWidth)
    const height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio))
    renderer.setSize(width, height, false)
    renderer.getDrawingBufferSize(screen)
    passes.resize(screen.x, screen.y)
    camera.aspect = uniforms.aspect.value = width / height
    flat.right = 4 * camera.aspect
    flat.left = -flat.right
    flat.updateProjectionMatrix()
    camera.fov = 31 + 18 / camera.aspect
    camera.updateProjectionMatrix()
    wall.resize(camera)
    chapters.resize(camera.aspect)
  }

  function move(event) {
    pointer.set(event.clientX / innerWidth, 1 - event.clientY / innerHeight)
  }

  const impulse = new Euler()
  const turn = new Quaternion()
  const upright = new Quaternion()
  const vertical = new Vector3(0, 1, 0)
  let rotationWeight = 0
  let scrollSpeed = 0
  let flatten = 0
  function updateView(dt) {
    const { zoom } = scroll.state
    const active = scroll.state.active && scroll.gallery.outro < 1
    velocity.subVectors(pointer, previous)
    previous.copy(pointer)
    const x = pointer.x - 0.5
    const y = pointer.y - 0.5
    camera.position.x += (x * projects.pointerWeight - camera.position.x) * dt * 3
    camera.position.y += (y * projects.pointerWeight - camera.position.y) * dt * 3
    camera.position.z = 10 - zoom * 0.5
    const fov = 35 + 18 / camera.aspect - zoom * 4
    if (camera.fov !== fov || flatten !== projects.flatten) {
      camera.fov = fov
      camera.updateProjectionMatrix()
      flatten = projects.flatten
      if (flatten > 0.001) {
        const matrix = camera.projectionMatrix.elements
        const target = flat.projectionMatrix.elements
        for (let i = 0; i < matrix.length; i++) matrix[i] += (target[i] - matrix[i]) * flatten
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      }
    }
    camera.lookAt(0, 0, 0)

    const strength = (active ? 0.04 : 0.2) * Math.max(0, 1 - 3 * Math.hypot(x, y))
    impulse.x = (impulse.x - velocity.y * strength * (1 - 0.7 * rotationWeight)) * (1 - dt)
    impulse.y = (impulse.y + velocity.x * strength) * (1 - dt)
    glass.quaternion.premultiply(turn.setFromEuler(impulse))

    // Velocity is a signed distance per frame. Only the idle turn is time based.
    const speed = Math.max(-30, Math.min(30, scroll.velocity))
    scrollSpeed += (speed - scrollSpeed) * dt * 5
    rotationWeight += (Number(active) - rotationWeight) * dt * 3
    if (active) {
      const angle = -0.5 * dt * rotationWeight - 0.001 * scrollSpeed
      glass.quaternion.premultiply(turn.setFromAxisAngle(vertical, angle))
    }
    const spring = !active ? 2 : scroll.gallery.progress > 0 ? 0.1 : 0.4
    glass.quaternion.slerp(upright, dt * spring * (1 - 0.8 * rotationWeight))
  }

  let frame, lastFrame
  let progress = 0
  let duration = 0
  function render(now) {
    const elapsed = lastFrame === undefined ? 0 : Math.max(0, (now - lastFrame) / 1000)
    lastFrame = now
    const dt = Math.min(elapsed, 1 / 30)
    uniforms.time.value += elapsed
    scroll.frame(now, dt)
    // Keep Lenis and the triggers live, but skip the hidden canvas and its
    // camera, wall and project updates until we scroll back to the chapters.
    if (scroll.chapters.state.finished && progress === 1) {
      previous.copy(pointer)
      return
    }
    projects.update(dt)
    updateView(dt)
    wall.update(uniforms.time.value, dt, scroll)
    if (duration && progress < 1) {
      progress = Math.min(1, progress + dt / duration)
      uniforms.uLoaded.value = 1 - (1 - progress) ** 3
    }
    passes.render(wall.scene, glass, projects.group, camera, chapters, scroll)
    if (progress === 1 && uniforms.blueprint.value) {
      uniforms.blueprint.value.dispose()
      uniforms.blueprint.value = null
    }
  }

  function tick(now) {
    render(now)
    frame = requestAnimationFrame(tick)
  }

  function dispose() {
    cancelAnimationFrame(frame)
    chapters.dispose()
    projects.dispose()
    wall.dispose()
    passes.dispose()
    for (const group of [wall.scene, glass]) {
      for (const mesh of group.children) mesh.geometry.dispose()
      for (const material of new Set(group.children.map(mesh => mesh.material))) material.dispose()
    }
    uniforms.blueprint.value?.dispose()
    uniforms.studioMap.value.dispose()
    uniforms.lettering.value.dispose()
    // The same canvas is reused when the motion preference changes.
    renderer.resetState()
    renderer.dispose()
  }

  signal.addEventListener('abort', dispose, { once: true })
  window.addEventListener('pointermove', move, { passive: true, signal })
  window.addEventListener('resize', resize, { signal })
  document.addEventListener('visibilitychange', () => { lastFrame = undefined }, { signal })
  resize()
  const compiled = Promise.all([
    renderer.compileAsync(wall.scene, camera),
    renderer.compileAsync(glass, camera),
    renderer.compileAsync(projects.group, camera),
    passes.compile(),
  ])
  const ready = Promise.race([compiled, new Promise(resolve => setTimeout(resolve, 2500))])
    .then(() => {
      if (signal.aborted) return
      tick(performance.now())
      projects.load()
    })

  return {
    ready,
    setBlueprint(source) {
      uniforms.blueprint.value = snapshot(source)
      // Present the same drawing under the overlay before its first fade frame.
      render(performance.now())
    },
    reveal(seconds) {
      duration = seconds
    },
  }
}
