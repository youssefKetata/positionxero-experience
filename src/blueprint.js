import { xPoints } from './mark.js'

// Coordinates are fractions of a square centered on the stage. Stroke widths
// and dashes stay in backing pixels, even on high-density displays.
const left = 0.2937
const right = 0.7063
const top = 0.2625
const bottom = 0.6194
const rows = [top, 0.3837, 0.441, 0.4983, bottom, 0.629]
const faint = 'rgba(84, 84, 84, 0.9)'
const bright = 'rgba(145, 145, 145, 0.9)'
const dashed = [4, 4]

function createOutline() {
  const width = right - left
  const height = width * 0.8687
  const points = xPoints(width, height)
  points.push(points[0])
  let length = 0
  const segments = points.slice(1).map(([endX, endY], i) => {
    const [startX, startY] = points[i]
    const distance = Math.hypot(endX - startX, endY - startY)
    length += distance
    return { startX, startY, endX, endY, distance }
  })
  return { segments, length, barRadius: width * 0.34 * 0.55 }
}

const outline = createOutline()

function drawOutline(ctx, size, progress) {
  // Travel at constant path speed before easing, including around corners.
  let remaining = outline.length * progress
  ctx.strokeStyle = '#bbb'
  ctx.lineWidth = Math.max(1.4, size / 1150)
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(outline.segments[0].startX * size, outline.segments[0].startY * size)
  for (const { startX, startY, endX, endY, distance } of outline.segments) {
    const fraction = Math.min(1, remaining / distance)
    ctx.lineTo(
      (startX + (endX - startX) * fraction) * size,
      (startY + (endY - startY) * fraction) * size,
    )
    remaining -= distance
    if (remaining <= 0) break
  }
  ctx.stroke()

  if (progress > 0.25) {
    const radius = outline.barRadius * size
    const bar = (progress - 0.25) / 0.75
    ctx.beginPath()
    ctx.moveTo(-radius, 0)
    ctx.lineTo(-radius + 2 * radius * bar, 0)
    ctx.stroke()
  }
}

export function drawBlueprint(ctx, guides, logo) {
  const { width, height } = ctx.canvas
  const size = Math.min(width, height) * 1.25
  const x = value => (width - size) / 2 + value * size
  const y = value => (height - size) / 2 + value * size
  const phase = (start, end) => Math.min(1, Math.max(0, (guides - start) / (end - start)))
  const cx = x(0.5)
  const cy = y((top + bottom) / 2 + 0.02)
  const weight = Math.max(1, size / 2304)

  function line(x1, y1, x2, y2, progress, color, dash = []) {
    if (progress <= 0) return
    ctx.strokeStyle = color
    ctx.setLineDash(dash)
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x1 + (x2 - x1) * progress, y1 + (y2 - y1) * progress)
    ctx.stroke()
  }

  function circle(radius, progress, thickness) {
    if (progress <= 0) return
    ctx.strokeStyle = faint
    ctx.setLineDash(dashed)
    ctx.lineWidth = thickness
    ctx.beginPath()
    ctx.arc(cx, cy, radius * size, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = weight
  }

  function diagonals(from, to, progress) {
    const dx = x(to) - x(from)
    const dy = y(bottom) - y(top)
    const spacing = size * 0.008 / Math.hypot(dx, dy)
    for (const offset of [-spacing, 0, spacing]) {
      const sx = x(from) - dy * offset
      const sy = y(top) + dx * offset
      line(sx - 1.9 * dx, sy - 1.9 * dy, sx + 2.9 * dx, sy + 2.9 * dy, progress, bright)
    }
  }

  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  ctx.lineWidth = weight
  line(cx, y(0.26), cx, y(0.74), phase(0, 0.5), faint, dashed)
  for (const edge of [left, right]) {
    line(x(edge), y(0.2), x(edge), y(0.78), phase(0.06, 0.62), faint, dashed)
  }
  rows.forEach((row, i) => {
    const delay = i * 0.03
    const horizontal = phase(0.08 + delay, 0.76 + delay)
    const start = x(i % 2 ? -0.1 : 1.1)
    const end = x(i % 2 ? 1.1 : -0.1)
    line(start, y(row), end, y(row), horizontal, i === 0 ? bright : faint)
  })
  circle(0.2386, phase(0.12, 1), weight)
  diagonals(left, right, phase(0.55, 1))
  diagonals(right, left, phase(0.32, 0.77))
  circle(0.1186, phase(0.39, 1), Math.max(1, size / 1600))
  const radius = size * 0.24
  const cross = phase(0.43, 0.93)
  line(cx - radius, cy - radius, cx + radius, cy + radius, cross, faint, dashed)
  line(cx + radius, cy - radius, cx - radius, cy + radius, cross, faint, dashed)

  if (logo > 0) {
    ctx.save()
    ctx.translate(cx, y(0.441))
    drawOutline(ctx, size, logo)
    ctx.restore()
  }

  // Fade the strokes to black inside the canvas, before the CSS stage mask.
  for (const edge of [0, width]) {
    const fade = width * 0.1
    const gradient = ctx.createLinearGradient(edge, 0, edge ? width - fade : fade, 0)
    gradient.addColorStop(0, '#000')
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(edge ? width - fade : 0, 0, fade, height)
  }
}
