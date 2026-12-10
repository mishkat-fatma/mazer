/**
 * Keeps a page's filter state in the query string, so filtered views can be
 * bookmarked or shared and the back button restores the previous view.
 *
 *   const state = createUrlState({ q: '', status: 'all', page: 1 })
 *   state.get()                       // { q, status, page } from the URL
 *   state.set({ status: 'shipped' })  // pushes ?status=shipped
 *   state.subscribe((s) => render(s)) // fires on set() and on back/forward
 */
export function createUrlState(defaults, { numeric = [] } = {}) {
  const listeners = new Set()

  function read() {
    const params = new URLSearchParams(window.location.search)
    const out = { ...defaults }
    for (const key of Object.keys(defaults)) {
      if (!params.has(key)) continue
      const v = params.get(key)
      out[key] = numeric.includes(key) ? Number(v) || defaults[key] : v
    }
    return out
  }

  function write(state, { replace = false } = {}) {
    const params = new URLSearchParams(window.location.search)
    for (const [key, value] of Object.entries(state)) {
      if (!(key in defaults)) continue
      if (value === defaults[key] || value === '' || value === null || value === undefined) params.delete(key)
      else params.set(key, String(value))
    }
    const query = params.toString()
    const url = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url)
  }

  let current = read()
  window.addEventListener('popstate', () => {
    current = read()
    listeners.forEach((fn) => fn(current))
  })

  return {
    get: () => current,
    set(patch, options) {
      current = { ...current, ...patch }
      write(current, options)
      listeners.forEach((fn) => fn(current))
    },
    /** Update the URL without notifying listeners (e.g. drawer open state). */
    sync(patch, options = { replace: true }) {
      current = { ...current, ...patch }
      write(current, options)
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
  }
}
