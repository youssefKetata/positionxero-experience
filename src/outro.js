import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export function createOutro(main, signal) {
  const outro = main.querySelector('.outro')
  const art = outro.querySelector('.end-art')
  const word = art.querySelector('.end-word')
  const letters = word.querySelectorAll('.letter')
  const guides = art.querySelector('.guides')
  const glow = art.querySelector('.end-glow')
  const sequence = gsap.timeline({ paused: true, defaults: { ease: 'none' } })

  // The X takes one second to settle. All construction cues are fractions
  // of the following 3.97-second drawing, independent of scroll speed.
  const duration = 3.97
  const cue = fraction => 1.1 + duration * fraction
  sequence
    .fromTo(word, { '--offset': 1 }, { '--offset': 0, duration: 1, ease: 'power2.inOut' }, 0)
    .fromTo(glow, { opacity: 0 }, { opacity: 1, duration: 1.8, ease: 'power2.out' }, 0)
    .set(guides, { opacity: 1 }, cue(0))
    .fromTo(guides.querySelector('.verticals'), { scaleY: 0 }, { scaleY: 1, duration: duration * .19 }, cue(0))
    .fromTo(guides.querySelector('.horizontals'), { '--spread': 0 }, { '--spread': 1, duration: duration * .2 }, cue(.1))
    .fromTo(guides.querySelector('.compass'), { '--sweep': '0deg' },
      { '--sweep': '360deg', duration: duration * .13 }, cue(.17))
    .to(guides, { opacity: 0, duration: duration * .18 }, cue(.6))

  function letterPass(property, start, span, opacity) {
    const step = duration * span / 3.8
    sequence.fromTo(letters, { [property]: 0 },
      { [property]: opacity, duration: step, stagger: step * .9 }, cue(start))
  }
  letterPass('strokeOpacity', .31, .15, .9)
  letterPass('fillOpacity', .48, .18, 1)

  let played = false
  function sync(trigger) {
    if (trigger.progress === 1) {
      // A jump straight to the mobile footer can skip the entire drawing.
      played = true
      sequence.progress(1).pause()
    } else if (!played && trigger.scroll() >= trigger.start + 300) {
      played = true
      sequence.restart()
    } else if (played && trigger.progress === 0) {
      played = false
      sequence.pause(0)
    }
    art.classList.toggle('playing', played && trigger.isActive)
  }
  const trigger = ScrollTrigger.create({
    trigger: outro, start: 'top bottom', end: 'bottom top', onUpdate: sync, onRefresh: sync,
  })
  signal.addEventListener('abort', () => {
    trigger.kill()
    sequence.revert()
    art.classList.remove('playing')
  }, { once: true })
}
