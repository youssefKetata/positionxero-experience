import '@fontsource/ibm-plex-mono/latin-400.css'
import './style.css'
import { gsap } from 'gsap'
import { attachBinaryTrail } from './trail.js'

const hint = document.querySelector('main p')
gsap.matchMedia().add({
  always: 'all',
  reduced: '(prefers-reduced-motion: reduce)',
  mouse: '(any-pointer: fine)',
}, ({ conditions }) => {
  if (conditions.reduced || !conditions.mouse) {
    hint.textContent = conditions.reduced ? 'Reduced motion enabled' : 'Connect a mouse to preview'
    return
  }
  hint.textContent = 'Move your cursor'
  return attachBinaryTrail(document.querySelector('.trail'))
})
