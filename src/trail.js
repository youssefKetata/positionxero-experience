import { gsap } from 'gsap'

const random = gsap.utils.random
const maxDigits = 620

// Each digit keeps its own probability of flipping on a shared timer tick.
function pickFlipChance() {
  const pace = Math.random()
  if (pace < 0.2) return 0
  if (pace < 0.55) return random(0.07, 0.16)
  if (pace < 0.85) return random(0.2, 0.4)
  return random(0.55, 0.82)
}

const font = '600 12px "IBM Plex Mono", ui-monospace, monospace'
const rowHeight = 13

export function attachBinaryTrail(layer) {
  // Keep the adaptive leading digits separate so only they invert on white.
  const body = document.createElement('canvas').getContext('2d')
  const head = document.createElement('canvas').getContext('2d')
  head.canvas.className = 'trail-heads'
  layer.append(body.canvas, head.canvas)
  const contexts = [body, head]
  const active = []
  let bounds
  let frame
  let last
  let toNext = 0

  function resize() {
    const scale = Math.min(2, window.devicePixelRatio || 1)
    bounds = null
    for (const ctx of contexts) {
      ctx.canvas.width = Math.floor(innerWidth * scale)
      ctx.canvas.height = Math.floor(innerHeight * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.font = font
      ctx.textBaseline = 'top'
    }
    head.fillStyle = '#f2f5f7'
  }

  function emit(x, y, ux, uy, now) {
    const behind = random(16, 68)
    const side = random(-23, 23)
    const left = x - ux * behind - uy * side
    const top = y - uy * behind + ux * side
    const color = Math.random() < 0.12 ? '#ff6a1f' : '#2ee6ff'
    const length = random(4, 9, 1)
    for (let row = 0; row < length; row++) {
      const start = now + row * 26
      active.push({
        x: left, y: top + row * rowHeight,
        start, lifetime: random(900, 1600),
        bit: random(0, 1, 1), flipChance: pickFlipChance(), nextFlip: start + 75,
        ctx: row === 0 ? head : body, color,
      })
    }
  }

  function eraseTrail() {
    if (!bounds) return
    const { x, y, width, height } = bounds
    for (const ctx of contexts) ctx.clearRect(x, y, width, height)
    bounds = null
  }

  function draw(now) {
    eraseTrail()
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    let bodyColor
    let count = 0
    for (const digit of active) {
      const progress = (now - digit.start) / digit.lifetime
      if (progress >= 1) continue
      active[count++] = digit
      if (progress < 0) continue
      if (now >= digit.nextFlip) {
        if (Math.random() < digit.flipChance) digit.bit ^= 1
        digit.nextFlip = now + 75
      }
      const { ctx } = digit
      ctx.globalAlpha = progress < 0.05 ? progress / 0.05 : (1 - progress) / 0.95
      if (ctx === body && bodyColor !== digit.color) {
        bodyColor = digit.color
        body.fillStyle = bodyColor
      }
      const y = digit.y + progress * 9
      ctx.fillText(digit.bit ? '1' : '0', digit.x, y)
      left = Math.min(left, digit.x)
      right = Math.max(right, digit.x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    // Pad the previous frame's bounds for the glyphs and antialiased edges.
    if (left <= right) {
      bounds = {
        x: left - 3, y: top - 3,
        width: right - left + 16, height: bottom - top + rowHeight + 6,
      }
    }
    active.length = count
    frame = count ? requestAnimationFrame(draw) : 0
    if (!count) layer.classList.remove('active')
  }

  function move({ clientX: x, clientY: y, pointerType }) {
    if (pointerType === 'touch') return
    const previous = last
    last = { x, y }
    if (!previous) return
    const dx = x - previous.x
    const dy = y - previous.y
    const distance = Math.hypot(dx, dy)
    if (!distance) return

    // Vertical columns overlap more along a vertical stroke. Sample every
    // 11px vertically and 8px horizontally, carrying fractions across events.
    const steps = Math.hypot(dx / 8, dy / 11)
    if (steps < toNext) {
      toNext -= steps
      return
    }
    const now = performance.now()
    // Avoid filling the whole screen on a pointer jump.
    toNext = Math.max(toNext, steps - 11)
    while (toNext <= steps) {
      const t = toNext / steps
      emit(previous.x + dx * t, previous.y + dy * t, dx / distance, dy / distance, now)
      toNext++
    }
    toNext -= steps
    if (active.length > maxDigits) active.splice(0, active.length - maxDigits)
    if (!frame) {
      layer.classList.add('active')
      frame = requestAnimationFrame(draw)
    }
  }

  function reset() {
    last = undefined
    toNext = 0
  }

  function clear() {
    reset()
    layer.classList.remove('active')
    cancelAnimationFrame(frame)
    frame = 0
    active.length = 0
    eraseTrail()
  }

  resize()
  document.fonts.load(font, '01')
  window.addEventListener('resize', resize)
  window.addEventListener('pointermove', move)
  document.addEventListener('pointerleave', reset)
  document.addEventListener('visibilitychange', clear)
  return () => {
    window.removeEventListener('resize', resize)
    window.removeEventListener('pointermove', move)
    layer.replaceChildren()
    document.removeEventListener('pointerleave', reset)
    document.removeEventListener('visibilitychange', clear)
    clear()
  }
}
