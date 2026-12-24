import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const clamp = gsap.utils.clamp(0, 1)
const sigmoid = t => 0.5 + 0.5 * Math.tanh(6 * t - 3) / Math.tanh(3)

function fade(element, opacity) {
  if (element.style.opacity === String(opacity)) return
  element.style.opacity = opacity
  const hidden = opacity < 0.05
  if (element.inert !== hidden) element.inert = hidden
}

function windowOpacity(t, enter, rise, leave, fall) {
  return clamp((t - enter) / rise) * clamp(1 - (t - leave) / fall)
}

export function createScroll(main, signal) {
  const lenis = new Lenis()
  const intro = main.querySelector('.intro')
  const news = main.querySelector('.news')
  const cue = main.querySelector('.scroll-cue')
  const statement = main.querySelector('.statement')
  const stakes = main.querySelector('.stakes')
  const rail = main.querySelector('.progress-rail')
  const state = { active: false, progress: 0, zoom: 1, lettering: 1 }
  rail.inert = true

  function update({ progress }) {
    const active = progress > 0
    if (active !== state.active) {
      state.active = active
      news.inert = cue.inert = active
      rail.inert = !active
      const target = active ? 0 : 1
      gsap.to(state, { zoom: target, duration: 1, ease: sigmoid, overwrite: 'auto' })
      gsap.to(state, { lettering: target, duration: 0.5, ease: sigmoid, overwrite: 'auto' })
    }
    state.progress = progress
    const step = String(Math.floor(progress * 2))
    if (rail.dataset.step !== step) rail.dataset.step = step
    fade(intro, clamp(1 - progress / 0.035))
    fade(statement, windowOpacity(progress, 0, 0.08, 0.34, 0.1))
    fade(stakes, windowOpacity(progress, 0.52, 0.08, 0.86, 0.14))
  }

  const trigger = ScrollTrigger.create({
    trigger: main.querySelector('.scroll-intro'),
    start: 'top bottom',
    end: 'bottom bottom',
    onUpdate: update,
    onRefresh: update,
  })
  update(trigger)
  lenis.on('scroll', ScrollTrigger.update)
  rail.querySelector('button').addEventListener('click', () => {
    lenis.scrollTo(trigger.start, {
      duration: 1.2,
      easing: t => Math.min(1, 1.001 - 2 ** (-10 * t)),
    })
  }, { signal })

  signal.addEventListener('abort', () => {
    gsap.killTweensOf(state)
    trigger.kill()
    lenis.destroy()
    delete rail.dataset.step
    for (const element of [intro, news, cue, statement, stakes, rail]) {
      element.style.removeProperty('opacity')
      element.inert = false
    }
  }, { once: true })

  // Advance Lenis on the same animation frame as Three.js.
  return {
    state,
    frame(now) {
      // Opening the menu must also cancel any scroll already in motion.
      if (main.inert) lenis.stop()
      else lenis.start()
      lenis.raf(now)
    },
    get velocity() { return lenis.velocity },
    get pages() { return lenis.scroll / innerHeight },
  }
}
