import '@fontsource/archivo/latin-600.css'
import '@fontsource/archivo/latin-700.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-300.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import { gsap } from 'gsap'
import { playLoader } from './loader.js'
import { attachBinaryTrail } from './trail.js'
import { xPoints } from './mark.js'
import { initMenu } from './menu.js'
import { initCalculator } from './calculator.js'
import { initPricing } from './pricing.js'

const main = document.querySelector('main')
const hero = document.querySelector('.hero')
const overlay = document.querySelector('.loader')
// ScrollTrigger captures the current history entry's restoration mode on import.
history.scrollRestoration = 'auto'
main.querySelector('polygon').setAttribute('points', xPoints(100, 88).join(' '))
initMenu()
initPricing(main)
initCalculator(main.querySelector('.tool'))

async function startIntro(signal) {
  main.classList.add('has-scroll')
  const loader = playLoader(overlay, signal)
  hero.classList.toggle('introducing', !!loader)
  // Fetch both modules while drawing. Creating the WebGL context and
  // compiling shaders can otherwise stall the guide strokes on first load.
  const [{ createScene }, { createScroll }, drawing] = await Promise.all([
    import('./scene/index.js'),
    import('./scroll.js'),
    loader?.drawn,
  ])
  if (signal.aborted) return
  const scroll = createScroll(main, signal)
  const scene = createScene(main.querySelector('.scene'), scroll, signal, drawing)
  await scene.ready
  if (signal.aborted) return

  // Initial scroll snapping can temporarily switch the entry back to manual.
  history.scrollRestoration = 'auto'
  main.classList.add('is-ready')
  if (!loader) {
    hero.inert = false
    return
  }
  await loader.fade()
  if (signal.aborted) return
  scene.reveal(3)

  // On first visit the UI enters 300 ms into the ripple.
  const entrance = setTimeout(() => {
    hero.inert = false
    hero.classList.remove('introducing')
  }, 300)
  signal.addEventListener('abort', () => clearTimeout(entrance), { once: true })
}

const media = gsap.matchMedia()
media.add({ always: 'all', reduced: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
  hero.inert = !conditions.reduced
  if (conditions.reduced) return
  const controller = new AbortController()
  const stop = () => {
    controller.abort()
    hero.classList.remove('introducing')
    main.classList.remove('is-ready', 'has-scroll')
  }
  startIntro(controller.signal).catch(error => {
    if (controller.signal.aborted) return
    console.error('Could not initialize the glass scene', error)
    stop()
    hero.inert = false
  })
  return stop
})

media.add('(prefers-reduced-motion: no-preference) and (any-pointer: fine)', () => {
  const layer = document.querySelector('.trail')
  const visible = new Set()
  let detach
  // Observe both blocks so jumping straight to the footer also clears the trail.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
    if (visible.size) {
      detach?.()
      detach = undefined
    } else {
      detach ??= attachBinaryTrail(layer)
    }
  })
  observer.observe(main.querySelector('.company'))
  observer.observe(main.querySelector('.closing'))
  return () => {
    observer.disconnect()
    detach?.()
  }
})
