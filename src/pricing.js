// Package prices are published in two currencies. The lead calculator
// always uses the customer's own figures in rand.
const localZones = new Set(['Africa/Johannesburg', 'Africa/Maseru', 'Africa/Mbabane', 'Africa/Windhoek'])

function defaultCurrency() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  if (!zone || /^(UTC$|GMT$|Etc\/)/.test(zone)) {
    return /-ZA$/i.test(navigator.language) ? 'zar' : 'usd'
  }
  return localZones.has(zone) ? 'zar' : 'usd'
}

export function initPricing(main) {
  const prices = Array.from(main.querySelectorAll('[data-usd]'), element => ({
    element, zar: element.textContent, usd: element.dataset.usd,
  }))
  function apply(preference) {
    const currency = ['zar', 'usd'].includes(preference) ? preference : defaultCurrency()
    for (const price of prices) price.element.textContent = price[currency]
  }

  const key = 'px-currency'
  let preference
  try {
    preference = localStorage.getItem(key)
  } catch {
    // Private browsing can disable storage.
  }
  apply(preference)
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(event.newValue)
  })
}
