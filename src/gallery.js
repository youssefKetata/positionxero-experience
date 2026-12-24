import { gsap } from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(SplitText, ScrollTrigger)

function projectCaption(article) {
  const split = SplitText.create(article.querySelector('h2 a'), { type: 'chars', smartWrap: true })
  const details = article.querySelectorAll('.project-result, p, ul')
  let animation
  article.inert = true

  function show(active) {
    article.inert = !active
    animation?.kill()
    animation = gsap.timeline()
    if (active) {
      animation
        .to(article, { opacity: 1, duration: 0.3, ease: 'power2.out' }, 0)
        .fromTo(split.chars, { y: 10, opacity: 0 }, {
          y: 0, opacity: 1, stagger: 0.01, duration: 0.7, ease: 'power4.out',
        }, 0)
        .fromTo(details, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.3)
    } else {
      animation
        .to(split.chars, { y: -10, opacity: 0, stagger: 0.001, duration: 0.4, ease: 'power2.in' }, 0)
        .to(article, { opacity: 0, duration: 0.5, ease: 'power2.inOut' }, 0)
    }
  }

  function dispose() {
    animation?.kill()
    split.revert()
    article.inert = false
    article.style.removeProperty('opacity')
    for (const element of details) element.style.removeProperty('opacity')
  }
  return { show, dispose }
}

export function createGallery(main, signal) {
  const gallery = main.querySelector('.gallery')
  const layer = gallery.querySelector('.project-details')
  const captions = Array.from(layer.querySelectorAll('.project'), projectCaption)
  const images = [...layer.querySelectorAll('img')]
  const [demand, proof] = main.querySelector('.progress-rail').children
  const state = { images, progress: 0, outro: 0 }
  gallery.style.setProperty('--projects', captions.length)
  layer.inert = true
  let current = -1
  let panelHeight, viewport

  // The text follows the viewport centre. The 3D panels have their own inertia.
  function update({ progress, start, end }) {
    state.progress = progress
    const visible = progress > 0 && state.outro < 1
    if (layer.inert === visible) layer.inert = !visible
    const step = String(Math.floor(progress * 2))
    if (proof.dataset.step !== step) proof.dataset.step = step
    if (proof.hasAttribute('aria-current') !== (progress > 0)) {
      const [active, inactive] = progress > 0 ? [proof, demand] : [demand, proof]
      active.setAttribute('aria-current', 'step')
      inactive.removeAttribute('aria-current')
    }

    if (!panelHeight) return
    const distance = progress * (end - start) - viewport / 2
    const index = Math.min(captions.length - 1, Math.floor(distance / panelHeight))
    if (index === current) return
    captions[current]?.show(false)
    captions[index]?.show(true)
    current = index
  }

  const travel = ScrollTrigger.create({
    trigger: gallery,
    start: 'top bottom',
    end: 'bottom top',
    onRefresh(self) {
      const height = gallery.getBoundingClientRect().height
      panelHeight = height / captions.length
      viewport = self.end - self.start - height
      update(self)
    },
    onUpdate: update,
  })
  const snap = ScrollTrigger.create({
    trigger: gallery,
    start: 'top top',
    end: 'bottom bottom',
    snap: { snapTo: 1 / (captions.length - 1), duration: 1, directional: false },
  })
  function exit({ progress }) {
    state.outro = progress
    update(travel)
  }
  const outro = ScrollTrigger.create({
    trigger: main.querySelector('.gallery-exit'),
    start: 'top bottom',
    end: 'bottom bottom',
    onUpdate: exit,
    onRefresh: exit,
  })

  signal.addEventListener('abort', () => {
    for (const trigger of [travel, snap, outro]) trigger.kill()
    for (const caption of captions) caption.dispose()
    layer.inert = false
    gallery.style.removeProperty('--projects')
    demand.setAttribute('aria-current', 'step')
    proof.removeAttribute('aria-current')
    delete proof.dataset.step
  }, { once: true })

  return {
    state,
    get start() { return snap.start },
    pause() { snap.disable(false) },
    resume() { snap.enable(false) },
  }
}
