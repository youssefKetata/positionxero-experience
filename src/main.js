import '@fontsource/ibm-plex-mono/latin-300.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import { gsap } from 'gsap'
import { playLoader } from './loader.js'
import { attachBinaryTrail } from './trail.js'
import { xPoints } from './mark.js'

const main = document.querySelector('main')
const overlay = document.querySelector('.loader')
main.querySelector('polygon').setAttribute('points', xPoints(100, 88).join(' '))

async function startIntro(signal) {
  const loader = playLoader(overlay, signal)
  const { createScene } = await import('./scene/index.js')
  if (signal.aborted) return
  const scene = createScene(main.querySelector('.scene'), signal)
  const [drawing] = await Promise.all([loader.drawn, scene.ready])
  if (signal.aborted) return

  if (drawing) scene.setBlueprint(drawing)
  main.classList.add('is-ready')
  if (!drawing) scene.reveal(1.2)
  await loader.fade()
  if (!signal.aborted && drawing) scene.reveal(3)
}

const media = gsap.matchMedia()
media.add('(prefers-reduced-motion: no-preference)', () => {
  const controller = new AbortController()
  const stop = () => {
    controller.abort()
    main.classList.remove('is-ready')
  }
  startIntro(controller.signal).catch(error => {
    console.error('Could not initialize the glass scene', error)
    stop()
  })
  return stop
})

media.add('(prefers-reduced-motion: no-preference) and (any-pointer: fine)', () =>
  attachBinaryTrail(document.querySelector('.trail'))
)
