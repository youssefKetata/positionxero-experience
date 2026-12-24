import { CanvasTexture, CubeTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { xPoints } from '../mark.js'

function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')
}

export function snapshot(canvas) {
  const size = Math.min(canvas.width, canvas.height)
  const ctx = surface(2048, 2048)
  ctx.drawImage(canvas, (canvas.width - size) / 2, (canvas.height - size) / 2,
    size, size, 0, 0, 2048, 2048)
  const texture = new CanvasTexture(ctx.canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function polygon(ctx, points) {
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fill()
}

export function wordmark() {
  const ctx = surface(1204, 250)
  const h = 190
  const stroke = h * 0.22
  const gap = h * 0.2
  const [x, e, r, o] = [1.1, 0.9, 0.95, 1].map(ratio => ratio * h)
  const middle = (h - stroke) / 2
  ctx.fillStyle = 'white'
  ctx.translate((ctx.canvas.width - x - e - r - o - 3 * gap) / 2, 30)
  polygon(ctx, xPoints(x, h).map(([u, v]) => [u + x / 2, v + h / 2]))

  ctx.translate(x + gap, 0)
  ctx.fillRect(0, 0, stroke, h)
  ctx.fillRect(0, 0, e, stroke)
  ctx.fillRect(0, middle, e * 0.82, stroke)
  ctx.fillRect(0, h - stroke, e, stroke)

  ctx.translate(e + gap, 0)
  ctx.fillRect(0, 0, stroke, h)
  ctx.fillRect(0, 0, r, stroke)
  ctx.fillRect(r - stroke, 0, stroke, h / 2)
  ctx.fillRect(0, middle, r, stroke)
  polygon(ctx, [[r * 0.45, h / 2], [r * 0.45 + stroke, h / 2], [r, h], [r - stroke, h]])

  ctx.translate(r + gap, 0)
  ctx.fillRect(0, 0, o, stroke)
  ctx.fillRect(0, h - stroke, o, stroke)
  ctx.fillRect(0, 0, stroke, h)
  ctx.fillRect(o - stroke, 0, stroke, h)

  const texture = new CanvasTexture(ctx.canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

// A small studio reflected in the bevels. The negative Z face is the one
// seen through the broad, almost flat front of the mark.
function softbox(ctx, x, y, radius, cells) {
  ctx.save()
  ctx.translate(x, y)
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
  light.addColorStop(0, '#fff')
  light.addColorStop(0.85, '#ebebeb')
  light.addColorStop(1, '#c8c8c8')
  ctx.fillStyle = light
  polygon(ctx, Array.from({ length: 8 }, (_, i) => {
    const a = (i + 0.5) * Math.PI / 4
    return [Math.cos(a) * radius, Math.sin(a) * radius]
  }))
  ctx.clip()
  ctx.fillStyle = 'rgba(40,40,40,0.55)'
  const spacing = 2 * radius / cells
  for (let i = 1; i < cells; i++) {
    const edge = (i - 0.075) * spacing - radius
    ctx.fillRect(edge, -radius, spacing * 0.15, 2 * radius)
    ctx.fillRect(-radius, edge, 2 * radius, spacing * 0.15)
  }
  ctx.restore()
}

export function studio() {
  const faces = [
    ['#d0d0d0', '#acacac'], ['#1a1a1a', '#1a1a1a'], ['#202020', '#202020'],
    ['#c4c4c4', '#b0b0b0'], ['#cdcdcd', '#afafaf'], ['#282828', '#282828'],
  ].map(([top, bottom]) => {
    const ctx = surface(512, 512)
    const gradient = ctx.createLinearGradient(0, 0, 0, 512)
    gradient.addColorStop(0, top)
    gradient.addColorStop(1, bottom)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 512, 512)
    return ctx
  })
  const [right, left, ceiling, floor, front, back] = faces
  right.fillStyle = '#181818'
  polygon(right, [[318, 0], [512, 0], [512, 154]])
  right.fillStyle = '#969696'
  right.fillRect(494, 0, 18, 512)
  left.fillStyle = '#3c3c3c'
  left.fillRect(154, 282, 72, 154)
  left.fillStyle = '#bebebe'
  polygon(left, [[179, 512], [512, 440], [512, 512]])
  softbox(left, 389, 113, 97, 12)
  ceiling.strokeStyle = '#141414'
  ceiling.lineWidth = 3
  for (let i = -256; i < 512; i += 42) {
    ceiling.beginPath()
    ceiling.moveTo(i, 0)
    ceiling.lineTo(i + 256, 512)
    ceiling.moveTo(i, 512)
    ceiling.lineTo(i + 256, 0)
    ceiling.stroke()
  }
  floor.fillStyle = '#1c1c1c'
  polygon(floor, [[0, 512], [0, 410], [92, 512]])
  front.fillStyle = '#1c1c1c'
  front.fillRect(0, 0, 236, 512)
  front.fillStyle = '#cdcdcd'
  front.fillRect(195, 154, 51, 215)
  softbox(front, 36, 154, 67, 10)
  const strip = back.createLinearGradient(0, 0, 205, 0)
  strip.addColorStop(0, '#c8c8c8')
  strip.addColorStop(1, '#a0a0a0')
  back.fillStyle = strip
  back.fillRect(0, 0, 184, 512)
  back.fillStyle = '#b9b9b9'
  back.fillRect(0, 420, 512, 92)
  back.fillStyle = '#161616'
  back.fillRect(317, 282, 102, 154)
  back.fillStyle = '#3a2822'
  back.fillRect(430, 307, 67, 128)
  softbox(back, 266, 82, 108, 12)
  const texture = new CubeTexture(faces.map(ctx => ctx.canvas))
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}
