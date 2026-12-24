export function initMenu() {
  const button = document.querySelector('.menu-toggle')
  const menu = document.getElementById(button.getAttribute('aria-controls'))
  const panel = menu.querySelector('.menu-panel')
  const main = document.querySelector('main')
  const mobile = matchMedia('(max-width: 768px)')

  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open))
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
    menu.inert = !open
    main.inert = open
    if (open) panel.scrollTop = 0
    if (!open && mobile.matches) button.focus({ preventScroll: true })
  }

  button.addEventListener('click', () => setOpen(menu.inert))
  menu.addEventListener('click', event => {
    if (event.target === menu || event.target.closest('a')) setOpen(false)
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.inert) setOpen(false)
  })
  mobile.addEventListener('change', () => {
    if (!mobile.matches) setOpen(false)
  })
}
