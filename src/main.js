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

// The development loader always replays against the opening view.
if (import.meta.env.DEV) history.scrollRestoration = 'manual'

const main = document.querySelector('main')
const hero = document.querySelector('.hero')
const overlay = document.querySelector('.loader')
main.querySelector('polygon').setAttribute('points', xPoints(100, 88).join(' '))
initMenu()
initCalculator(main.querySelector('.tool'))

async function startIntro(signal) {
  main.classList.add('has-scroll')
  const loader = playLoader(overlay, signal)
  const [{ createScene }, { createScroll }] = await Promise.all([
    import('./scene/index.js'),
    import('./scroll.js'),
  ])
  if (signal.aborted) return
  const scroll = createScroll(main, signal)
  const scene = createScene(main.querySelector('.scene'), scroll, signal)
  const [drawing] = await Promise.all([loader.drawn, scene.ready])
  if (signal.aborted) return

  if (drawing) scene.setBlueprint(drawing)
  main.classList.add('is-ready')
  if (!drawing) {
    scene.reveal(1.2)
    hero.inert = false
  }
  await loader.fade()
  if (signal.aborted || !drawing) return
  scene.reveal(3)

  // On first visit the UI enters 300 ms into the ripple.
  const entrance = setTimeout(() => { hero.inert = false }, 300)
  signal.addEventListener('abort', () => clearTimeout(entrance), { once: true })
}

const media = gsap.matchMedia()
media.add({ always: 'all', reduced: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
  hero.inert = !conditions.reduced
  if (conditions.reduced) return
  const controller = new AbortController()
  const stop = () => {
    controller.abort()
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

media.add('(prefers-reduced-motion: no-preference) and (any-pointer: fine)', () =>
  attachBinaryTrail(document.querySelector('.trail'))
)
