/**
 * App shell for the store pages: top bar (user, notifications, data source
 * switch, search shortcut) and live sidebar badges. Every store page calls
 * initShell() once; it resolves with /meta so pages can reuse it.
 */
import { api } from '../api/client.js'
import { config, setSource } from '../api/config.js'
import { html, qs, qsa, setHtml } from '../lib/dom.js'
import { fmt, snapshotNow } from '../lib/format.js'
import { toast } from '../lib/toast.js'

const ACTIVITY_ICONS = {
  order: ['bag-check', 'primary'],
  shipped: ['truck', 'info'],
  refund: ['arrow-counterclockwise', 'danger'],
  cancelled: ['x-circle', 'secondary'],
  stockout: ['exclamation-octagon', 'danger'],
  restock: ['box-seam', 'success'],
}

export function activityItem(a, now) {
  const [icon, tone] = ACTIVITY_ICONS[a.type] || ['dot', 'secondary']
  const href = a.orderId ? `orders.html?order=${encodeURIComponent(a.orderId)}` : a.productId ? `products.html?product=${encodeURIComponent(a.productId)}` : null
  const body = html`
    <span class="activity-icon text-${tone}-emphasis bg-${tone}-subtle" aria-hidden="true"><i class="bi bi-${icon}"></i></span>
    <span class="activity-text">
      <span class="activity-title">${a.text}</span>
      <span class="activity-time"><time datetime="${a.at}" title="${fmt.dateTime(a.at)}">${fmt.relative(a.at, now)}</time></span>
    </span>
    ${a.amount ? html`<span class="activity-amount">${fmt.currency(a.amount)}</span>` : ''}`
  return href ? html`<li><a class="activity-item" href="${href}">${body}</a></li>` : html`<li><div class="activity-item">${body}</div></li>`
}

function setBadge(id, value, { tone = 'primary', title } = {}) {
  const el = qs(`[data-sidebar-badge="${id}"]`)
  if (!el) return
  if (!value) {
    el.hidden = true
    return
  }
  el.textContent = value
  el.className = `badge sidebar-badge ms-auto bg-${tone}-subtle text-${tone}-emphasis`
  if (title) {
    el.title = title
    el.setAttribute('aria-label', title)
  }
  el.hidden = false
}

function initSourceSwitch() {
  const label = qs('[data-source-label] span')
  if (label) label.textContent = config.source === 'http' ? 'REST API' : 'data.json'
  qs('[data-source-label]')?.setAttribute('aria-label', `Data source: ${config.source === 'http' ? 'REST API' : 'data.json'}`)
  qsa('[data-api-base]').forEach((el) => (el.textContent = `${config.baseUrl}/*`))
  qsa('input[name="data-source"]').forEach((input) => {
    input.checked = input.value === config.source
    input.addEventListener('change', () => {
      setSource(input.value)
      // Drop an explicit ?source= so the stored choice applies after reload
      const url = new URL(window.location.href)
      url.searchParams.delete('source')
      window.location.assign(url.toString())
    })
  })
}

function initSearchShortcut() {
  const input = qs('#global-search')
  if (!input) return
  const params = new URLSearchParams(window.location.search)
  if (params.get('q') && document.body.dataset.page === 'orders') input.value = params.get('q')
  document.addEventListener('keydown', (e) => {
    const typing = /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable
    if (e.key === '/' && !typing) {
      e.preventDefault()
      input.focus()
      input.select()
    }
  })
}

async function loadNotifications(meta) {
  const list = qs('[data-notification-list]')
  if (!list) return
  try {
    const { data } = await api.get('/activity', { limit: 8 })
    const now = snapshotNow(meta.asOf)
    const today = data.filter((a) => a.at.startsWith(meta.asOf)).length
    setHtml(list, data.map((a) => activityItem(a, now)).join(''))
    qs('[data-notification-count]').textContent = today ? `${today} today` : ''
    qs('[data-notification-dot]').hidden = !today
  } catch {
    setHtml(list, html`<li class="px-3 py-3 small text-muted">Activity is unavailable right now.</li>`)
  }
}

export async function initShell() {
  initSourceSwitch()
  initSearchShortcut()

  let meta
  try {
    meta = await api.get('/meta')
  } catch (err) {
    toast(`Couldn't reach the data source: ${err.message}`, { variant: 'danger', delay: 8000 })
    throw err
  }

  const { user } = meta
  qs('[data-user-initials]').textContent = user.initials
  qs('[data-user-name]').textContent = user.name
  qs('[data-user-role]').textContent = user.role
  qs('[data-user-email]').textContent = user.email

  setBadge('open-orders', meta.counts.openOrders, { title: `${meta.counts.openOrders} orders waiting to ship` })
  api
    .get('/inventory/low-stock', { limit: 1 })
    .then(({ total }) => setBadge('low-stock', total, { tone: 'warning', title: `${total} products need restocking` }))
    .catch(() => {})

  loadNotifications(meta)
  return meta
}
