/**
 * Runtime configuration for the data layer.
 *
 * Resolution order for the data source (first match wins):
 *   1. ?source=static|http in the page URL (handy for demos and testing)
 *   2. localStorage "leafline.source" (set from the user menu in the top bar)
 *   3. VITE_API_SOURCE from .env (build-time default)
 *   4. "static"
 *
 * static: load data/data.json once and answer requests in the browser with
 *         the same handlers the mock server uses. Works on any static host.
 * http:   call `${VITE_API_BASE_URL}/...` over the network. In `yarn dev` and
 *         `yarn preview` the Vite mock API plugin answers these requests; in
 *         production point VITE_API_BASE_URL at a real backend.
 */
const env = import.meta.env || {}
const STORAGE_KEY = 'leafline.source'
export const SOURCES = ['static', 'http']

function fromUrl(name) {
  try {
    return new URLSearchParams(window.location.search).get(name)
  } catch {
    return null
  }
}

function fromStorage(key) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function resolveSource() {
  const candidates = [fromUrl('source'), fromStorage(STORAGE_KEY), env.VITE_API_SOURCE]
  return candidates.find((s) => SOURCES.includes(s)) || 'static'
}

export const config = {
  source: resolveSource(),
  baseUrl: (env.VITE_API_BASE_URL || 'api').replace(/\/$/, ''),
  dataUrl: env.VITE_DATA_URL || 'data/data.json',
  /** Simulated network latency for static mode, in ms [min, max]. */
  latency: [140, 420],
  /** Request timeout for http mode, in ms. */
  timeout: 10000,
  /**
   * Fault injection for reviewing loading and error states:
   *   ?mockDelay=2000              slow every request down to 2 s
   *   ?mockError=channels,orders   fail any endpoint whose path contains these
   */
  mockDelay: Number(fromUrl('mockDelay')) || 0,
  mockError: (fromUrl('mockError') || '').split(',').map((s) => s.trim()).filter(Boolean),
}

export function setSource(source) {
  if (!SOURCES.includes(source)) return
  try {
    window.localStorage.setItem(STORAGE_KEY, source)
  } catch {
    /* storage unavailable (private mode); the URL param still works */
  }
}
