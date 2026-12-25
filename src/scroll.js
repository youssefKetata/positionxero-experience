import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { createGallery } from './gallery.js'
import { createChapters } from './chapters.js'
import { createOutro } from './outro.js'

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
  const [demand, proof] = rail.children
  let selected = demand
  const gallery = createGallery(main, signal)
  const chapters = createChapters(main, signal, navigate)
  createOutro(main, signal)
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
    if (demand.dataset.step !== step) demand.dataset.step = step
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

  // In the last chapters a deliberate reversal brings the header back.
  // Accumulate small wheel or touch deltas without reacting to jitter.
  const header = main.closest('.hero').querySelector('.header')
  let previous = lenis.scroll
  let travel = 0
  let down = false
  lenis.on('scroll', ({ scroll }) => {
    const delta = scroll - previous
    previous = scroll
    if (!delta) return
    travel = travel * delta > 0 ? travel + delta : delta
    if (Math.abs(travel) < 8 || down === (travel > 0)) return
    down = travel > 0
    header.classList.toggle('scrolling-down', down)
  })

  function navigate(target) {
    lenis.scrollTo(target, {
      duration: 1.2,
      easing: t => Math.min(1, 1.001 - 2 ** (-10 * t)),
    })
  }
  demand.querySelector('button').addEventListener('click', () => navigate(trigger.start), { signal })
  proof.querySelector('button').addEventListener('click', () => navigate(gallery.start), { signal })

  // Cancel both kinds of momentum as soon as the mobile menu opens.
  function syncMenu() {
    if (main.inert) {
      gallery.pause()
      chapters.pause()
      lenis.stop()
    } else {
      lenis.start()
      gallery.resume()
      chapters.resume()
    }
  }
  const menuObserver = new MutationObserver(syncMenu)
  menuObserver.observe(main, { attributeFilter: ['inert'] })
  if (main.inert) syncMenu()

  signal.addEventListener('abort', () => {
    menuObserver.disconnect()
    header.classList.remove('scrolling-down')
    gsap.killTweensOf(state)
    trigger.kill()
    lenis.destroy()
    selected.removeAttribute('aria-current')
    demand.setAttribute('aria-current', 'step')
    delete demand.dataset.step
    for (const element of [intro, news, cue, statement, stakes, rail]) {
      element.style.removeProperty('opacity')
      element.inert = false
    }
  }, { once: true })

  // Advance Lenis on the same animation frame as Three.js.
  return {
    state,
    gallery: gallery.state,
    chapters,
    frame(now, dt) {
      lenis.raf(now)
      chapters.frame(dt)
      const index = chapters.state.section || (gallery.state.progress > 0 ? 1 : 0)
      const next = rail.children[index]
      if (next !== selected) {
        selected.removeAttribute('aria-current')
        next.setAttribute('aria-current', 'step')
        selected = next
      }
    },
    get velocity() { return lenis.velocity },
    get pages() { return lenis.scroll / innerHeight },
  }
}
