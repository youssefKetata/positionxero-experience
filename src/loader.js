import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { drawBlueprint } from './blueprint.js'

gsap.registerPlugin(CustomEase)
const outlineEase = CustomEase.create('outline', '0.53,0.25,0.3,0.99', { precision: 100 })

function shouldPlayIntro() {
  if (import.meta.env.DEV) return true
  try {
    if (sessionStorage.getItem('px-intro-seen')) return false
    sessionStorage.setItem('px-intro-seen', '1')
  } catch {
    // Storage can be disabled. The intro can still play.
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
  root.hidden = false
  root.classList.remove('is-finished')
  const canvas = root.querySelector('canvas')
  const text = root.querySelector('.loader__text')
  const tagline = text.textContent
  const ctx = canvas.getContext('2d')
  const full = ctx && shouldPlayIntro()
  canvas.hidden = !full
  const start = performance.now()
  let guides = 0
  let outlineStart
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
    // The guides follow a 250 ms ramp, settling by 30% of the gap per frame.
    const elapsed = now - start
    const target = gsap.utils.clamp(0, 1, elapsed / 250)
    const guidesDrawing = guides < 0.44
    guides += (target - guides) * 0.3
    if (target === 1 && 1 - guides < 0.01) {
      outlineStart ??= now
      const progress = (now - outlineStart) / 400
      outline = progress >= 1 ? 1 : outlineEase(progress)
    }
    if (guidesDrawing || outline > 0) drawBlueprint(ctx, guides, outline)
    if (outline < 1) frame = requestAnimationFrame(tick)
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
  if (full) {
    resize()
    window.addEventListener('resize', resize)
    frame = requestAnimationFrame(tick)
    delay = setTimeout(() => { interval = scramble(text) }, 80)
  } else {
    drawingDone(null)
  }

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
