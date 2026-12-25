import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { drawBlueprint } from './blueprint.js'

gsap.registerPlugin(CustomEase)
const outlineEase = CustomEase.create('outline', '0.53,0.25,0.3,0.99', { precision: 100 })

const introKey = 'px-intro-seen'
let started = false

function shouldPlayIntro() {
  if (started) return false
  started = true
  for (const name of ['localStorage', 'sessionStorage']) {
    try {
      const storage = window[name]
      if (storage.getItem(introKey)) return false
      storage.setItem(introKey, '1')
      return true
    } catch {
      // Fall back to the tab, then the current page if storage is blocked.
    }
  }
  return true
}

function randomLetter() {
  return 'XERO'[Math.floor(Math.random() * 4)]
}

function scramble(text) {
  const letters = [...text.textContent].map((letter, index) => {
    const span = document.createElement('span')
    const space = letter === ' '
    span.textContent = space ? '\u00a0' : randomLetter()
    return { span, letter, revealAt: 120 + index * 14, resolved: space }
  })
  text.replaceChildren(...letters.map(({ span }) => span))
  text.hidden = false
  const start = performance.now()
  const interval = setInterval(() => {
    const elapsed = performance.now() - start
    let complete = true
    for (const char of letters) {
      if (char.resolved) continue
      if (elapsed < char.revealAt) {
        char.span.textContent = randomLetter()
        complete = false
      } else {
        char.span.textContent = char.letter
        char.span.style.opacity = '1'
        char.resolved = true
      }
    }
    if (complete) clearInterval(interval)
  }, 32)
  return interval
}

export function playLoader(root, signal) {
  const canvas = root.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx || !shouldPlayIntro()) {
    root.hidden = true
    return null
  }
  root.hidden = false
  root.classList.remove('is-finished')
  const text = root.querySelector('.loader__text')
  const tagline = text.textContent
  let previous
  let guides = 0
  let tracing = 0
  let outline = 0
  let frame, interval, delay, drawingDone
  const drawn = new Promise(resolve => { drawingDone = resolve })

  function resize() {
    const scale = Math.min(devicePixelRatio, 2)
    canvas.width = canvas.clientWidth * scale
    canvas.height = canvas.clientHeight * scale
    drawBlueprint(ctx, guides, outline)
  }

  function tick(now) {
    // A slow WebGL startup must not skip the guide strokes. Present the
    // complete grid for a frame before the first segment of the X.
    const elapsed = Math.min(50, now - (previous ?? now))
    previous = now
    if (guides < 1) {
      guides = Math.min(1, guides + elapsed / 400)
    } else {
      tracing = Math.min(1, tracing + elapsed / 400)
      outline = outlineEase(tracing)
    }
    drawBlueprint(ctx, guides, outline)
    if (tracing < 1) frame = requestAnimationFrame(tick)
    else drawingDone(canvas)
  }

  function dispose() {
    clearTimeout(delay)
    clearInterval(interval)
    cancelAnimationFrame(frame)
    window.removeEventListener('resize', resize)
    root.hidden = true
    text.hidden = true
    text.textContent = tagline
    canvas.width = canvas.height = 0
    drawingDone(null)
  }

  signal.addEventListener('abort', dispose, { once: true })
  resize()
  window.addEventListener('resize', resize)
  frame = requestAnimationFrame(tick)
  delay = setTimeout(() => { interval = scramble(text) }, 80)

  return {
    drawn,
    async fade() {
      root.classList.add('is-finished')
      await new Promise(resolve => setTimeout(resolve, 300))
      signal.removeEventListener('abort', dispose)
      if (!signal.aborted) dispose()
    },
  }
}
