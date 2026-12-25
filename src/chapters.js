import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

const clamp = gsap.utils.clamp(0, 1)
const smooth = (from, to, t) => {
  const x = clamp((t - from) / (to - from))
  return x * x * (3 - 2 * x)
}
const damp = (current, target, rate) => {
  if (Math.abs(current - target) < 0.00001) return target
  return current + (target - current) * Math.min(1, rate)
}

// Distances from the gallery exit in viewport heights.
const length = 16.4
const stops = [0.1, 1, 2, 4.1, 6.7, 7.5, 11, 12.4, 16.21]
const destinations = [2, 4.1, 6.7, 11]

function display(element, amount, blur = 0) {
  const alpha = amount.toFixed(4)
  if (+element.style.opacity !== +alpha) {
    element.style.opacity = alpha
    element.style.filter = blur && amount < 1 ? 'blur(' + blur + 'px)' : ''
  }
  const hidden = amount < 0.05
  if (element.inert !== hidden) element.inert = hidden
}

function drawHeading(element) {
  const lines = element.querySelectorAll('.ranking li')
  const note = element.querySelector(':scope > p')
  let progress = 0
  let magnet = 0
  return (enter, leave, dt) => {
    const alpha = enter > 0.02 ? clamp(1 - leave * 2) : 0
    display(element, alpha, (1 - alpha) * 10)
    const previous = magnet
    progress = damp(progress, enter, dt * 8)
    magnet = damp(magnet, 0.3 * Math.round(progress) + 0.7 * progress, dt * 8)
    if (magnet === previous) return
    element.style.setProperty('--dash', 500 * (1 - magnet))
    element.style.setProperty('--fill', clamp((magnet - 0.55) / 0.45))
    note.style.opacity = magnet
    lines.forEach((line, i) => {
      const remaining = (1 - clamp((magnet - i * 0.8 / lines.length) * 10)) ** 3
      line.style.opacity = 1 - remaining
      line.style.transform = 'translateY(' + remaining * 8 + 'px)'
    })
  }
}

export function createChapters(main, signal, navigate) {
  const hero = main.closest('.hero')
  const rail = main.querySelector('.progress-rail')
  const links = [...rail.children]
  const buttons = [...rail.querySelectorAll('button')]
  const root = main.querySelector('.chapters')
  const [position, calculator, method, web, search, partner] = root.children
  const heading = drawHeading(position)
  const plan = drawHeading(method)
  const sections = [web, search]
  const state = {
    light: 0, blur: 0, turn: 0, dive: 0, cover: 0, reel: 0.5,
    peel: 0, expand: 0, fade: 0, distance: 0, section: 0, finished: false,
    images: [...root.querySelectorAll('img')],
  }
  root.style.setProperty('--length', length)
  for (const item of root.children) item.inert = true

  let active = -1
  let last = 0
  let aspect = innerWidth / innerHeight
  window.addEventListener('resize', () => { aspect = innerWidth / innerHeight }, { signal })
  let light = 0, tool = 0, reel = 0.5, peel = 0
  function updateNavigation(t) {
    const footer = t >= length - 0.001
    state.finished = footer
    const hidden = t >= 13
    hero.classList.toggle('light', t > 0 && t < 9.5)
    hero.classList.toggle('past', footer)
    hero.classList.toggle('no-rail', hidden)
    for (const button of buttons) {
      if (button.disabled !== hidden) button.disabled = hidden
    }
    state.section = t >= 7.5 ? 5 : t >= 5.7 ? 4 : t >= 3.1 ? 3 : t >= 1 ? 2 : 0
    const values = [(t - 1) / 2.1, t - 3.1, t - 5.7, (t - 7.5) / 2]
    values.forEach((value, i) => {
      const step = String(Math.floor(clamp(value) * 2))
      if (links[i + 2].dataset.step !== step) links[i + 2].dataset.step = step
    })
  }

  const trigger = ScrollTrigger.create({
    trigger: root, start: 'top bottom', end: 'bottom bottom',
    snap: {
      snapTo: value => gsap.utils.snap(stops, value * length) / length,
      duration: 1, directional: false,
    },
  })
  // A mobile resize can leave the old runway length in place during a snap.
  // Give ScrollTrigger's own resize handler the first chance to update it.
  let resizeCheck
  const runway = new ResizeObserver(([entry]) => {
    clearTimeout(resizeCheck)
    resizeCheck = setTimeout(() => {
      if (trigger.enabled && Math.abs(trigger.end - trigger.start - entry.contentRect.height) > 1) {
        ScrollTrigger.refresh()
      }
    }, 300)
  })
  runway.observe(root)
  destinations.forEach((stop, i) => {
    buttons[i + 2].addEventListener('click', () => {
      navigate(trigger.start + (trigger.end - trigger.start) * stop / length)
    }, { signal })
  })

  function frame(dt) {
    const t = trigger.progress * length
    if (t === 0 && last === 0 && light === 0 && !state.light && !state.turn) return
    // Finish the exit even on a direct jump, then leave the static page idle.
    if (state.finished && last === t && state.fade === 1 && state.expand === 1) return
    const changed = last !== t
    const enter = clamp(t)
    if (enter !== clamp(last)) position.style.setProperty('--wipe', (enter * 100 - 1.5) + '%')
    if (changed) updateNavigation(t)
    last = state.distance = t
    const calc = clamp(t - 3.1)
    const vision = clamp(t - 5.7)
    const exit = clamp(t - 7.5)
    const dive = clamp((t - 7.5) / 2)
    const carousel = clamp((t - 10) / 5.5)
    const open = clamp((t - 13) / 1.5)
    const end = clamp((t - 14.5) / 1.9)

    heading(enter, calc, dt)
    plan(vision, exit, dt)
    tool = damp(tool, clamp(calc * 1.6), dt * 8)
    const opacity = Math.min(tool, clamp(1 - vision * 2))
    display(calculator, calc > 0.02 ? opacity : 0, (1 - opacity) * 8)

    light = damp(light, enter, dt * 15)
    state.blur = damp(state.blur, light - state.light, 0.5)
    state.light = damp(state.light, light, 0.5)
    state.turn = damp(state.turn, vision, dt * 5)
    state.dive = damp(state.dive, dive, dt * 10)
    const zoom = state.dive ** 1.2
    const scale = 1 + 7 * zoom
    const width = 0.0716 * 3 * (1 + 40 * zoom)
    const span = (0.656 * aspect + 0.755) * 4 / scale
    state.cover = Math.min(smooth(1.05, 1.35, width / span), smooth(0.65, 0.85, state.dive))
    reel = damp(reel, 0.5 + 3.5 * carousel, dt * 10)
    state.reel = damp(state.reel, 0.6 * Math.round(reel) + 0.4 * reel, dt * 5)
    state.peel = damp(state.peel, open, dt * 7)
    peel = damp(peel, Math.min(0.5, Math.max(0, state.reel - 2.5)), dt * 7)
    state.expand = peel + 0.5 * state.peel
    state.fade = clamp(damp(state.fade, clamp(end * 4), dt * 7))

    const next = dive > 0.9 && state.cover > 0.97 && !open ? Math.min(1, Math.floor(carousel * 3.5)) : -1
    if (active !== next) {
      active = next
      sections.forEach((item, i) => {
        item.inert = i !== active
        gsap.killTweensOf(item)
        gsap.to(item, { opacity: i === active ? 1 : 0, duration: 0.5,
          delay: i === active ? 0.15 : 0, ease: i === active ? 'power2.out' : 'power2.inOut' })
      })
    }
    const frame = clamp((end - 0.18) / 0.42) * clamp((1 - end) / 0.08)
    display(partner, frame)
    if (changed) partner.style.setProperty('--frame', frame)
  }

  signal.addEventListener('abort', () => {
    runway.disconnect()
    clearTimeout(resizeCheck)
    trigger.kill()
    gsap.killTweensOf(sections)
    hero.classList.remove('light', 'past', 'no-rail')
    for (const link of links.slice(2)) {
      delete link.dataset.step
    }
    for (const button of buttons) button.disabled = false
    root.style.removeProperty('--length')
    for (const section of root.children) {
      section.inert = false
      section.removeAttribute('style')
    }
    for (const child of root.querySelectorAll('.ranking li, .chapter > p')) child.removeAttribute('style')
  }, { once: true })

  return { state, frame, pause: () => trigger.disable(false), resume: () => trigger.enable(false) }
}
