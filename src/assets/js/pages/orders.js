/**
 * Orders (orders.html): server-style list with search, filters, sorting and
 * pagination, plus an order detail drawer.
 *
 * All list state is in the URL, e.g.
 *   orders.html?status=shipped&channel=web&sort=total&dir=desc&page=2
 *   orders.html?order=LF-23276          (opens that order's drawer)
 */
import { api } from '../api/client.js'
import { initShell } from '../layout/shell.js'
import { createWidget, errorState, skeletonRows } from '../components/widget.js'
import { pagination } from '../components/pagination.js'
import { ORDER_STATUS, orderStatusBadge, channelLabel } from '../components/status.js'
import { html, qs, qsa, setHtml, on, debounce } from '../lib/dom.js'
import { fmt, snapshotNow } from '../lib/format.js'
import { createUrlState } from '../lib/url-state.js'
import { downloadCsv } from '../lib/csv.js'
import { toast } from '../lib/toast.js'

document.body.dataset.page = 'orders'

const DEFAULTS = { q: '', status: 'all', channel: 'all', range: 'all', sort: 'placedAt', dir: 'desc', page: 1, pageSize: 10, order: '' }
const state = createUrlState(DEFAULTS, { numeric: ['page', 'pageSize'] })
const listParams = ({ order, ...rest }) => rest

const card = qs('[data-widget="orders"]')
const form = qs('[data-filters]')
let meta = null

const COLUMNS = [
  { key: 'id', label: 'Order', sort: 'id' },
  { key: 'placedAt', label: 'Placed', sort: 'placedAt' },
  { key: 'customer', label: 'Customer', sort: 'customer' },
  { key: 'channel', label: 'Channel' },
  { key: 'items', label: 'Items', sort: 'items', align: 'end', wide: true },
  { key: 'payment', label: 'Payment', wide: true },
  { key: 'status', label: 'Status', sort: 'status' },
  { key: 'total', label: 'Total', sort: 'total', align: 'end' },
]

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------
// Columns marked `wide` only show from the lg breakpoint (992px) up
const WIDE = 'd-none d-lg-table-cell'

function sortHeader(col, s) {
  const align = `${col.align === 'end' ? 'text-end' : ''} ${col.wide ? WIDE : ''}`
  if (!col.sort) return html`<th scope="col" class="${align}">${col.label}</th>`
  const active = s.sort === col.sort
  const ariaSort = active ? (s.dir === 'asc' ? 'ascending' : 'descending') : 'none'
  const icon = active ? (s.dir === 'asc' ? 'sort-up' : 'sort-down') : 'arrow-down-up'
  return html`<th scope="col" class="${align}" aria-sort="${ariaSort}">
    <button type="button" class="sort-btn ${active ? 'is-sorted' : ''}" data-sort="${col.sort}">
      ${col.label}<i class="bi bi-${icon}" aria-hidden="true"></i>
    </button>
  </th>`
}

function renderTable(data, s) {
  const now = snapshotNow(meta.asOf)
  return html`<div class="table-responsive">
    <table class="table table-hover table-store table-stack align-middle">
      <thead><tr>${COLUMNS.map((c) => sortHeader(c, s))}</tr></thead>
      <tbody>
        ${data.map(
          (o) => html`<tr data-order="${o.id}" class="${s.order === o.id ? 'table-active' : ''}">
            <td data-label="Order"><button type="button" class="btn btn-link p-0 order-id" data-open-order="${o.id}">${o.id}</button></td>
            <td data-label="Placed">
              <span class="d-none d-md-block">${fmt.dateTime(o.placedAt)}</span>
              <time class="small text-muted" datetime="${o.placedAt}" title="${fmt.dateTime(o.placedAt)}">${fmt.relative(o.placedAt, now)}</time>
            </td>
            <td data-label="Customer">
              <span class="d-block text-body-emphasis">${o.customer.name}</span>
              <span class="small text-muted">${o.customer.city}${o.customer.type === 'business' ? ', business' : ''}</span>
            </td>
            <td data-label="Channel">${channelLabel(o.channel)}</td>
            <td data-label="Items" class="text-end num ${WIDE}">${o.items}</td>
            <td data-label="Payment" class="${WIDE}">${o.payment}</td>
            <td data-label="Status">${orderStatusBadge(o.status)}</td>
            <td data-label="Total" class="text-end num fw-semibold">${fmt.currency(o.total)}</td>
          </tr>`,
        )}
      </tbody>
    </table>
  </div>`
}

function renderTabs(facets, s) {
  const tabs = [['all', 'All'], ...Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label])]
  setHtml(
    qs('[data-status-tabs]'),
    tabs.map(
      ([key, label]) => html`<li class="nav-item">
        <button type="button" class="nav-link ${s.status === key ? 'active' : ''}" data-status="${key}" aria-pressed="${s.status === key}">
          ${label}<span class="tab-count">${fmt.number(facets?.[key] ?? 0)}</span>
        </button>
      </li>`,
    ),
  )
}

function hasFilters(s) {
  return s.q || s.status !== 'all' || s.channel !== 'all' || s.range !== 'all'
}

const list = createWidget(card, {
  name: 'Orders',
  load: (p, signal) => api.get('/orders', p, { signal }),
  skeleton: () => skeletonRows(8, { withBar: false }),
  isEmpty: (d) => d.data.length === 0,
  empty: (d) => {
    renderTabs(d.facets.status, state.get())
    qs('[data-results-label]').textContent = 'No matching orders'
    setHtml(qs('[data-pagination]'), '')
    return 'No orders match these filters. Try a wider date range or clear the filters.'
  },
  render(res, body, p) {
    const s = { ...state.get(), ...p }
    setHtml(body, renderTable(res.data, s))
    renderTabs(res.facets.status, s)
    const { page, pageSize, total } = res.pagination
    const from = (page - 1) * pageSize + 1
    const to = Math.min(page * pageSize, total)
    qs('[data-results-label]').textContent = `Showing ${fmt.number(from)} to ${fmt.number(to)} of ${fmt.number(total)} orders`
    qs('[data-orders-summary]').textContent = hasFilters(s)
      ? `${fmt.number(total)} matching orders, ${fmt.currency(res.summary.netValue)} net value`
      : `${fmt.number(total)} orders in the last 12 months, ${fmt.currency(res.summary.netValue)} net value`
    setHtml(qs('[data-pagination]'), pagination(res.pagination, { label: 'Orders pages' }))
    // Clamp an out-of-range page in the URL (e.g. after filtering)
    if (page !== s.page) state.sync({ page })
  },
})

function syncForm(s) {
  if (document.activeElement !== form.q) form.q.value = s.q
  form.channel.value = s.channel
  form.range.value = s.range
  qs('[data-page-size]').value = String(s.pageSize)
  const top = qs('#global-search')
  if (top && document.activeElement !== top) top.value = s.q
}

function refresh() {
  const s = state.get()
  syncForm(s)
  list.refresh(listParams(s))
}

// ---------------------------------------------------------------------------
// Drawer
// ---------------------------------------------------------------------------
const drawerEl = qs('#order-drawer')
const drawerBody = qs('[data-drawer-body]')
let drawer = null
let drawerController = null

function renderOrder(o) {
  const now = snapshotNow(meta.asOf)
  const c = o.customer
  const negative = new Set(['cancelled', 'refunded'])
  return html`
    <div class="drawer-section">
      <div class="d-flex flex-wrap align-items-center gap-2 mb-3">
        ${orderStatusBadge(o.status)}
        ${channelLabel(o.channel)}
      </div>
      <dl class="kv-list">
        <dt>Placed</dt><dd>${fmt.dateTime(o.placedAt)} (${fmt.relative(o.placedAt, now)})</dd>
        <dt>Payment</dt><dd>${o.payment}</dd>
        <dt>Ship to</dt><dd>${c.city}, ${c.state}</dd>
      </dl>
    </div>

    <div class="drawer-section">
      <h3 class="drawer-section-title">Items</h3>
      <ul class="list-unstyled line-items mb-3">
        ${o.items.map(
          (l) => html`<li>
            <div>
              <a class="line-name" href="products.html?product=${encodeURIComponent(l.productId)}">${l.name}</a>
              <div class="line-meta">${l.sku}, ${l.pack}. ${l.qty} x ${fmt.currency(l.unitPrice)}</div>
            </div>
            <span class="line-total">${fmt.currency(l.lineTotal)}</span>
          </li>`,
        )}
      </ul>
      <dl class="kv-list">
        <dt>Subtotal</dt><dd>${fmt.currency(o.subtotal)}</dd>
        ${o.discount ? html`<dt>Discount</dt><dd>-${fmt.currency(o.discount)}</dd>` : ''}
        <dt>Shipping</dt><dd>${o.shipping ? fmt.currency(o.shipping) : 'Free'}</dd>
        <dt class="kv-total">Total</dt><dd class="kv-total">${fmt.currency(o.total)}</dd>
      </dl>
    </div>

    <div class="drawer-section">
      <h3 class="drawer-section-title">Customer</h3>
      <p class="mb-1 fw-semibold text-body-emphasis">${c.name}</p>
      <p class="small text-muted mb-3">${c.email}</p>
      <dl class="kv-list">
        <dt>Customer since</dt><dd>${fmt.date(c.joinedAt)}</dd>
        <dt>Orders</dt><dd>${fmt.number(c.ordersCount)}</dd>
        <dt>Lifetime value</dt><dd>${fmt.currency(c.lifetimeValue)}</dd>
      </dl>
      <a class="btn btn-sm btn-outline-primary mt-3" href="orders.html?q=${encodeURIComponent(c.name)}">
        <i class="bi bi-person-lines-fill me-1" aria-hidden="true"></i>All orders from this customer
      </a>
    </div>

    <div class="drawer-section">
      <h3 class="drawer-section-title">Progress</h3>
      <ol class="list-unstyled timeline mb-0">
        ${o.timeline.map(
          (t) => html`<li class="${negative.has(t.status) ? 'is-negative' : ''}">
            <span class="timeline-label d-block">${t.label}</span>
            ${t.at ? html`<span class="timeline-time">${fmt.dateTime(t.at)}</span>` : ''}
          </li>`,
        )}
      </ol>
    </div>

    <div class="drawer-section d-flex flex-wrap gap-2">
      <button type="button" class="btn btn-outline-secondary btn-sm" data-copy-id="${o.id}">
        <i class="bi bi-clipboard me-1" aria-hidden="true"></i>Copy order ID
      </button>
    </div>`
}

async function openOrder(id) {
  if (!id) return
  drawer ??= window.bootstrap.Offcanvas.getOrCreateInstance(drawerEl)
  qs('#order-drawer-title').textContent = id
  qs('[data-drawer-subtitle]').textContent = 'Loading order details'
  setHtml(drawerBody, skeletonRows(6, { withBar: false }))
  drawer.show()
  state.sync({ order: id })
  qsa('tr[data-order]').forEach((tr) => tr.classList.toggle('table-active', tr.dataset.order === id))

  drawerController?.abort()
  drawerController = new AbortController()
  try {
    const o = await api.get(`/orders/${encodeURIComponent(id)}`, {}, { signal: drawerController.signal })
    qs('[data-drawer-subtitle]').textContent = `${o.customer.name}, ${fmt.number(o.items.reduce((s, l) => s + l.qty, 0))} items`
    setHtml(drawerBody, renderOrder(o))
  } catch (err) {
    if (err?.name === 'AbortError') return
    qs('[data-drawer-subtitle]').textContent = ''
    setHtml(drawerBody, errorState(`Order ${id}`, err))
    drawerBody.querySelector('[data-retry]')?.addEventListener('click', () => openOrder(id), { once: true })
  }
}

drawerEl.addEventListener('hidden.bs.offcanvas', () => {
  state.sync({ order: '' })
  qsa('tr.table-active').forEach((tr) => tr.classList.remove('table-active'))
})

on(drawerBody, 'click', '[data-copy-id]', async (_e, btn) => {
  try {
    await navigator.clipboard.writeText(btn.dataset.copyId)
    toast(`Copied ${btn.dataset.copyId}`, { variant: 'success' })
  } catch {
    toast('Copy is blocked in this browser. Select the ID in the title instead.', { variant: 'warning' })
  }
})

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
on(card, 'click', '[data-status]', (_e, btn) => state.set({ status: btn.dataset.status, page: 1 }))
on(card, 'click', '[data-sort]', (_e, btn) => {
  const s = state.get()
  const sort = btn.dataset.sort
  const dir = s.sort === sort ? (s.dir === 'asc' ? 'desc' : 'asc') : sort === 'customer' || sort === 'id' ? 'asc' : 'desc'
  state.set({ sort, dir, page: 1 })
})
on(card, 'click', '[data-page]', (_e, btn) => {
  state.set({ page: Number(btn.dataset.page) })
  card.scrollIntoView({ behavior: 'smooth', block: 'start' })
})
on(card, 'click', '[data-open-order]', (e, btn) => {
  e.stopPropagation()
  openOrder(btn.dataset.openOrder)
})
on(card, 'click', 'tr[data-order]', (e, row) => {
  if (e.target.closest('a, button')) return
  openOrder(row.dataset.order)
})

const onSearch = debounce((q) => state.set({ q: q.trim(), page: 1 }, { replace: true }), 300)
form.q.addEventListener('input', () => onSearch(form.q.value))
form.addEventListener('submit', (e) => {
  e.preventDefault()
  state.set({ q: form.q.value.trim(), page: 1 })
})
form.channel.addEventListener('change', () => state.set({ channel: form.channel.value, page: 1 }))
form.range.addEventListener('change', () => state.set({ range: form.range.value, page: 1 }))
qs('[data-reset]').addEventListener('click', () => state.set({ q: '', status: 'all', channel: 'all', range: 'all', page: 1 }))
qs('[data-page-size]').addEventListener('change', (e) => state.set({ pageSize: Number(e.target.value), page: 1 }))

// The top-bar search filters in place on this page instead of reloading
qs('.topbar-search')?.addEventListener('submit', (e) => {
  e.preventDefault()
  state.set({ q: qs('#global-search').value.trim(), page: 1 })
})

qs('[data-export]').addEventListener('click', async (e) => {
  const btn = e.currentTarget
  btn.disabled = true
  try {
    const { data, count, generatedAt } = await api.get('/orders/export', listParams({ ...state.get(), page: undefined, pageSize: undefined }))
    if (!count) {
      toast('Nothing to export with these filters.', { variant: 'warning' })
      return
    }
    downloadCsv(`leafline-orders-${generatedAt}.csv`, data, [
      { key: 'id', label: 'Order' },
      { key: 'placedAt', label: 'Placed at (IST)' },
      { label: 'Customer', value: (o) => o.customer.name },
      { label: 'City', value: (o) => o.customer.city },
      { label: 'Channel', value: (o) => o.channel.name },
      { key: 'payment', label: 'Payment' },
      { key: 'status', label: 'Status' },
      { key: 'items', label: 'Items' },
      { key: 'total', label: 'Total (INR)' },
    ])
    toast(`Exported ${fmt.number(count)} orders`, { variant: 'success' })
  } catch (err) {
    toast(`Export failed: ${err.message}`, { variant: 'danger' })
  } finally {
    btn.disabled = false
  }
})

state.subscribe((s) => {
  refresh()
  if (s.order && !drawerEl.classList.contains('show')) openOrder(s.order)
  if (!s.order && drawerEl.classList.contains('show')) drawer?.hide()
})

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  try {
    meta = await initShell()
    setHtml(
      form.channel,
      html`<option value="all">All channels</option>${meta.channels.map((c) => html`<option value="${c.id}">${c.name}</option>`)}`,
    )
  } catch {
    meta = { asOf: new Date().toISOString().slice(0, 10) }
  }
  refresh()
  if (state.get().order) openOrder(state.get().order)
}
boot()
