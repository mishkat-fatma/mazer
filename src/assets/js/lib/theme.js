/**
 * Theme awareness for JS-drawn UI (charts, sparklines).
 *
 * Colours live in CSS custom properties (see scss/pages/store.scss) with a
 * light and a dark value each. Charts read them at render time and again
 * whenever the theme flips, so there is one source of truth for colour.
 */
export const currentTheme = () => (document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light')

export function cssVar(name, el = document.documentElement) {
  return getComputedStyle(el).getPropertyValue(name).trim()
}

/** Chart palette and chrome for the active theme. */
export function chartTokens() {
  return {
    mode: currentTheme(),
    series: [1, 2, 3, 4].map((i) => cssVar(`--lf-series-${i}`)),
    previous: cssVar('--lf-series-previous'),
    grid: cssVar('--lf-chart-grid'),
    axis: cssVar('--lf-chart-axis'),
    text: cssVar('--lf-chart-text'),
    surface: cssVar('--lf-chart-surface'),
    font: cssVar('--bs-body-font-family') || 'Anek Latin, sans-serif',
  }
}

/**
 * Call `fn` whenever the theme changes. Listens for the `themechange` event
 * that Mazer's dark.js now dispatches and, as a fallback, watches the
 * data-bs-theme attribute directly.
 */
export function onThemeChange(fn) {
  let last = currentTheme()
  const notify = () => {
    const next = currentTheme()
    if (next !== last) {
      last = next
      fn(next)
    }
  }
  document.addEventListener('themechange', notify)
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] })
  return () => {
    document.removeEventListener('themechange', notify)
    observer.disconnect()
  }
}
