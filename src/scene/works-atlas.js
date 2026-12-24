import { RepeatWrapping, Texture } from 'three'
import '@fontsource/inter/latin-200.css'
import '@fontsource/inter/latin-300.css'

const width = 512
const height = 176
const mono = '"IBM Plex Mono"'
// Each cell describes the face, tracking, opacity, stretch and outline.
const styles = [
  ['700 95px Archivo', 0.03, 1],
  ['400 95px ' + mono, 0.26, 0.72],
  ['block', 0, 0.92],
  ['200 95px Inter', 0.16, 0.58],
  ['600 95px Archivo', 0.02, 0.66, 1, true],
  ['500 95px Inter', 0.34, 0.8],
  ['300 95px ' + mono, 0.14, 0.52, 1, true],
  ['700 95px Archivo', 0, 0.88, 0.6],
  ['400 95px ' + mono, 0.08, 0.95],
  ['block', 0, 0.6],
  ['600 95px Inter', 0.05, 0.74, 1, true],
  ['700 95px Archivo', 0.18, 0.62, 1.25],
  ['300 95px Inter', 0.42, 0.55],
  ['700 95px Archivo', 0.01, 0.7, 1, true],
  ['400 95px ' + mono, 0.2, 0.85, 0.75],
  ['block', 0, 0.78],
]

// Geometric lettering for the three wider cells. Clip to the cell edges.
const block = new Path2D(
  'M10 4L33 86L62 25L91 86L114 4 M146 12H221V86H146Z ' +
  'M259 95V12H328V49H259 M295 49L333 94 M370 3V95 M438 6L371 51L438 94 ' +
  'M546 12H470V49H536V86H460'
)

export function worksAtlas() {
  // The wall starts with the wordmark. Upload the atlas once the faces are ready.
  const texture = new Texture()
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4

  function draw() {
    const canvas = document.createElement('canvas')
    canvas.width = width * 4
    canvas.height = height * 4
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = ctx.strokeStyle = 'white'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    styles.forEach(([font, spacing, alpha, scale = 1, outline], index) => {
      ctx.save()
      ctx.translate((index % 4) * width, Math.floor(index / 4) * height)
      ctx.globalAlpha = alpha
      if (font === 'block') {
        ctx.beginPath()
        ctx.rect(0, 0, width, height)
        ctx.clip()
        ctx.translate(-17, 39)
        ctx.lineWidth = 18
        ctx.stroke(block)
      } else {
        ctx.font = font
        ctx.letterSpacing = spacing * 95 + 'px'
        ctx.translate(width / 2, height / 2)
        ctx.scale(scale, 1)
        ctx.lineWidth = 4.275
        if (outline) ctx.strokeText('WORKS', 0, 0)
        else ctx.fillText('WORKS', 0, 0)
      }
      ctx.restore()
    })
    texture.image = canvas
    texture.needsUpdate = true
  }

  const faces = new Set(styles.map(([font]) => font))
  faces.delete('block')
  Promise.allSettled([...faces].map(font => document.fonts.load(font, 'WORKS'))).then(draw)
  return texture
}
