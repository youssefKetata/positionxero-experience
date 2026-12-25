export function initCalculator(tool) {
  const inputs = [...tool.querySelectorAll('input')]
  const annual = tool.querySelector('#annual')
  const monthly = tool.querySelector('#monthly')
  const customers = tool.querySelector('#customers')
  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
  const rand = value => 'R' + number.format(value)

  function render() {
    const [worth, leads, rate] = inputs.map(input => input.valueAsNumber)
    const values = [rand(worth), String(leads), rate + '%']
    inputs.forEach((input, i) => {
      input.previousElementSibling.value = values[i]
      input.setAttribute('aria-valuetext', values[i])
      const fill = (input.valueAsNumber - input.min) / (input.max - input.min)
      input.style.setProperty('--fill', fill * 100 + '%')
    })
    const count = leads * rate / 100
    annual.textContent = rand(worth * count * 12)
    monthly.textContent = rand(worth * count)
    customers.textContent = count >= 10 ? Math.round(count) : Math.round(count * 10) / 10
  }
  tool.addEventListener('input', render)
  render()
}
