/**
 * Data widget lifecycle: loading -> (data | empty | error), with retry.
 *
 * Each dashboard card is its own widget, so one failing endpoint shows an
 * error in that card only while the rest of the page keeps working.
 *
 *   const w = createWidget(cardEl, {
 *     load: (params, signal) => api.get('/dashboard/channels', params, { signal }),
 *     render: (data, body) => setHtml(body, ...),
 *     isEmpty: (data) => data.total === 0,
 *     empty: 'No sales in this period.',
 *     skeleton: () => skeletonRows(4),
 *   })
 *   w.refresh({ range: '30d' })
 */
import { isAbort } from '../api/client.js'
import { html, setHtml } from '../lib/dom.js'

export function createWidget(root, { load, render, isEmpty = () => false, empty = 'Nothing to show yet.', skeleton = () => skeletonRows(3), name }) {
  const body = root.querySelector('[data-widget-body]') || root
  const label = name || root.querySelector('.card-title, h2, h3, h4')?.textContent?.trim() || 'This section'
  let controller = null
  let lastParams = {}

  async function refresh(params = lastParams) {
    lastParams = params
    controller?.abort()
    controller = new AbortController()
    const { signal } = controller
    root.setAttribute('aria-busy', 'true')
    root.classList.add('is-loading')
    // Keep the old content while reloading (avoids layout jumps); only show
    // the skeleton the first time or after an error.
    if (!root.dataset.loaded || root.dataset.state === 'error') setHtml(body, skeleton())

    try {
      const data = await load(params, signal)
      if (signal.aborted) return
      if (isEmpty(data)) {
        setHtml(body, emptyState(typeof empty === 'function' ? empty(data, params) : empty))
        root.dataset.state = 'empty'
      } else {
        render(data, body, params)
        root.dataset.state = 'ready'
      }
      root.dataset.loaded = 'true'
    } catch (err) {
      if (isAbort(err)) return
      console.error(`[${label}]`, err)
      root.dataset.state = 'error'
      setHtml(body, errorState(label, err))
      body.querySelector('[data-retry]')?.addEventListener('click', () => refresh(lastParams), { once: true })
    } finally {
      if (!signal.aborted) {
        root.removeAttribute('aria-busy')
        root.classList.remove('is-loading')
      }
    }
  }

  return { refresh, root, body }
}

// ---------------------------------------------------------------------------
// State markup
// ---------------------------------------------------------------------------

export function errorState(label, err) {
  const status = err?.status ? `${err.status}` : 'network'
  return html`
    <div class="widget-state widget-error" role="alert">
      <i class="bi bi-cloud-slash" aria-hidden="true"></i>
      <div>
        <p class="widget-state-title">${label} didn't load</p>
        <p class="widget-state-text">${err?.message || 'The request failed.'} <span class="text-muted">(${status})</span></p>
        <button type="button" class="btn btn-sm btn-outline-primary" data-retry>
          <i class="bi bi-arrow-clockwise me-1" aria-hidden="true"></i>Try again
        </button>
      </div>
    </div>`
}

export function emptyState(message, action = '') {
  return html`
    <div class="widget-state widget-empty">
      <i class="bi bi-inbox" aria-hidden="true"></i>
      <div>
        <p class="widget-state-text mb-0">${message}</p>
        ${action}
      </div>
    </div>`
}

export function skeletonRows(n = 3, { withBar = true } = {}) {
  const rows = Array.from({ length: n }, (_, i) => {
    const w = [72, 58, 66, 50, 62, 54][i % 6]
    return html`
      <div class="skeleton-row">
        <span class="placeholder col-${Math.round(w / 10)}"></span>
        ${withBar ? html`<span class="placeholder placeholder-xs col-12"></span>` : ''}
      </div>`
  })
  return html`<div class="placeholder-glow" aria-hidden="true">${rows}</div><span class="visually-hidden">Loading</span>`
}

export function skeletonBlock(height = 240) {
  return html`<div class="placeholder-glow" aria-hidden="true"><span class="placeholder col-12 rounded" style="height:${height}px"></span></div><span class="visually-hidden">Loading</span>`
}
