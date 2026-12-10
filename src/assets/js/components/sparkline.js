/**
 * Tiny SVG sparkline with a hover readout. No chart library needed: the
 * points are laid out from the data and the SVG scales with its container.
 */
import { esc } from '../lib/dom.js'

const W = 120
const H = 36
const PAD = 3

export function sparkline(values, { label = 'Trend' } = {}) {
  if (!values?.length) return ''
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const step = values.length > 1 ? (W - PAD * 2) / (values.length - 1) : 0
  const pts = values.map((v, i) => [PAD + i * step, H - PAD - ((v - min) / span) * (H - PAD * 2)])
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
  const [lx, ly] = pts[pts.length - 1]
  return `<svg class="sparkline" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
    <path class="sparkline-line" d="${d}" vector-effect="non-scaling-stroke"/>
    <circle class="sparkline-end" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="2.5"/>
    <circle class="sparkline-hover" r="3.5" cx="-10" cy="-10"/>
    <rect class="sparkline-hit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/>
  </svg>`
}

/**
 * Wire hover on a rendered sparkline. `describe(i)` returns the readout text
 * for point i, shown in `output` while the pointer is over the line.
 */
export function attachSparkHover(svg, values, describe, output) {
  if (!svg || !values?.length) return
  const dot = svg.querySelector('.sparkline-hover')
  const min = Math.min(...values)
  const span = Math.max(...values) - min || 1
  const step = values.length > 1 ? (W - PAD * 2) / (values.length - 1) : 0
  const original = output.innerHTML

  svg.addEventListener('pointermove', (e) => {
    const box = svg.getBoundingClientRect()
    const x = ((e.clientX - box.left) / box.width) * W
    const i = Math.max(0, Math.min(values.length - 1, Math.round((x - PAD) / (step || 1))))
    dot.setAttribute('cx', String(PAD + i * step))
    dot.setAttribute('cy', String(H - PAD - ((values[i] - min) / span) * (H - PAD * 2)))
    output.textContent = describe(i)
    output.classList.add('is-hover')
    svg.classList.add('is-hovering')
  })
  svg.addEventListener('pointerleave', () => {
    svg.classList.remove('is-hovering')
    output.innerHTML = original
    output.classList.remove('is-hover')
  })
}
