import { gsap } from 'gsap'

const spacing = 24
const random = gsap.utils.random

function drop(layer, x, y) {
  const column = document.createElement('span')
  const count = random(4, 10, 1)
  const color = Math.random() < 0.12 ? '#ff722e' : '#19e3fa'
  column.style.left = x + random(-8, 8, 1) + 'px'
  column.style.top = y + random(-14, 6, 1) + 'px'
  column.style.color = color
  column.textContent = Array.from({ length: count }, () => random(0, 1, 1)).join('\n')
  layer.append(column)

  gsap.timeline({ onComplete: () => column.remove() })
    .fromTo(column, { clipPath: 'inset(0 0 100% 0)', color: '#fff' },
      { clipPath: 'inset(0 0 0% 0)', color, duration: count * 0.022, ease: 'none' })
    .to(column, { y: random(18, 38), duration: 0.65, ease: 'none' }, 0)
    .to(column, { opacity: 0, duration: 0.45, ease: 'power1.in' }, 0.2)
}

export function attachBinaryTrail(layer) {
  let last

  function move({ clientX: x, clientY: y, pointerType, timeStamp }) {
    if (pointerType === 'touch') return
    if (last && x === last.x && y === last.y) return

    // Sample distance so high-polling mice don't produce denser trails.
    if (!last || timeStamp - last.timeStamp > 100) {
      drop(layer, x, y)
      last = { x, y, timeStamp }
      return
    }
    const dx = x - last.x
    const dy = y - last.y
    const distance = Math.hypot(dx, dy)
    if (distance < spacing) return
    const steps = Math.min(4, Math.floor(distance / spacing))
    for (let i = 1; i <= steps; i++) {
      drop(layer, last.x + dx * i / steps, last.y + dy * i / steps)
    }
    last = { x, y, timeStamp }
  }

  function reset() {
    last = undefined
  }
  window.addEventListener('pointermove', move)
  document.addEventListener('pointerleave', reset)
  return () => {
    window.removeEventListener('pointermove', move)
    document.removeEventListener('pointerleave', reset)
    layer.replaceChildren()
  }
}
