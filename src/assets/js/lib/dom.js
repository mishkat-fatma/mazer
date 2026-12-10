/**
 * Small DOM helpers. Rendering uses template strings, so every value that
 * comes from data goes through `esc()` (or the `html` tag, which escapes
 * interpolations automatically) to keep the markup injection-safe.
 */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c])

/** Marks a string as already-safe HTML so `html` won't escape it again. */
class SafeHtml {
  constructor(value) {
    this.value = value
  }
  toString() {
    return this.value
  }
}
export const raw = (value) => new SafeHtml(value)

/**
 * Tagged template that escapes interpolated values. Arrays are joined, and
 * values wrapped in raw() or produced by a nested html`` are left as is.
 *   html`<td>${user.name}</td>`
 */
export function html(strings, ...values) {
  const out = strings.reduce((acc, str, i) => {
    if (i === 0) return str
    return acc + render(values[i - 1]) + str
  }, '')
  return new SafeHtml(out)
}
function render(v) {
  if (v instanceof SafeHtml) return v.value
  if (Array.isArray(v)) return v.map(render).join('')
  if (v === false || v === null || v === undefined) return ''
  return esc(v)
}

export const qs = (sel, root = document) => root.querySelector(sel)
export const qsa = (sel, root = document) => [...root.querySelectorAll(sel)]

/** Replace an element's content with rendered html (string, html`` or an array of them). */
export function setHtml(el, content) {
  if (el) el.innerHTML = Array.isArray(content) ? content.map(String).join('') : String(content ?? '')
  return el
}

export function debounce(fn, wait = 250) {
  let t
  return (...args) => {
    clearTimeout(t)
    t = setTimeout(() => fn(...args), wait)
  }
}

/** Delegated event listener: on(table, 'click', '[data-order]', handler) */
export function on(root, type, selector, handler, options) {
  root.addEventListener(
    type,
    (event) => {
      const target = event.target.closest(selector)
      if (target && root.contains(target)) handler(event, target)
    },
    options,
  )
}

export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
