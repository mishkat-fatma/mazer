/**
 * Products (products.html): catalogue with stock health.
 *
 * Filters, sort and layout live in the URL; the grid/list choice is also
 * remembered per browser. ?product=P-1001 opens that product's detail modal.
 */
import { api } from '../api/client.js'
import { initShell } from '../layout/shell.js'
import { createWidget, errorState, skeletonBlock, skeletonRows } from '../components/widget.js'
import { stockStatusBadge, orderStatusBadge } from '../components/status.js'
import { enableTooltips } from '../components/bars.js'
import { html, raw, qs, qsa, setHtml, on, debounce } from '../lib/dom.js'
import { fmt } from '../lib/format.js'
import { createUrlState } from '../lib/url-state.js'

const VIEW_KEY = 'leafline.productView'
const storedView = (() => {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  } catch {
    return 'grid'
  }
})()

const state = createUrlState({ q: '', category: 'all', stock: 'all', sort: 'popular', view: storedView, product: '' })
const listParams = ({ view, product, ...rest }) => rest

const CATEGORY_ICONS = {
  black: 'cup-hot',
  green: 'cup-hot',
  'oolong-white': 'cup-hot',
  chai: 'cup-straw',
  herbal: 'flower1',
  teaware: 'cup',
  gifts: 'gift',
}

const LEAF = `<svg class="tin-mark" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 25C5 13.4 13.4 4 26 4c0 12.6-9.4 21-21 21Z" fill="#fff"/></svg>`

let meta = null

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
/** Coloured "tin" header per category, standing in for product photos. */
function tin(p, { large = false } = {}) {
  return html`<div class="product-tin tin-${p.category}">
    ${raw(LEAF)}
    <i class="bi bi-${CATEGORY_ICONS[p.category] || 'box'} ${large ? 'fs-2' : 'fs-4'} position-relative" aria-hidden="true"></i>
    <span class="tin-pack">${p.pack}</span>
  </div>`
}

function stockLine(p) {
  const s = p.stock
  const ratio = Math.min(1, s.onHand / Math.max(1, s.reorderPoint * 2))
  const bar = s.status === 'ok' ? '' : s.status === 'low' ? 'bg-warning' : 'bg-danger'
  return html`<div class="product-stock">
    <div class="product-stock-row">
      ${stockStatusBadge(s.status)}
      <span>${fmt.number(s.onHand)} on hand</span>
    </div>
    <div class="progress meter-bar" role="presentation"><div class="progress-bar ${bar}" style="width:${Math.max(2, ratio * 100).toFixed(1)}%"></div></div>
  </div>`
}

function gridView(products) {
  return html`<div class="product-grid">
    ${products.map(
      (p) => html`<button type="button" class="product-card" data-product="${p.id}" aria-label="${p.name}, ${fmt.currency(p.price)}, ${p.stock.onHand} on hand. Open details">
        ${tin(p)}
        <div class="product-body">
          <p class="product-name">${p.name}</p>
          <p class="product-origin">${p.categoryName}, ${p.origin}</p>
          <div class="product-price-row">
            <span class="product-price">${fmt.currency(p.price)}</span>
            <span class="product-sold">${fmt.number(p.units30d)} sold in 30 days</span>
          </div>
          ${stockLine(p)}
        </div>
      </button>`,
    )}
  </div>`
}

function listView(products) {
  return html`<div class="card"><div class="card-body p-0 p-md-3"><div class="table-responsive">
    <table class="table table-hover table-store align-middle mb-0">
      <thead><tr>
        <th scope="col">Product</th>
        <th scope="col">Category</th>
        <th scope="col" class="text-end">Price</th>
        <th scope="col" class="text-end">Margin</th>
        <th scope="col" class="text-end">Sold (30d)</th>
        <th scope="col" class="text-end">Revenue (30d)</th>
        <th scope="col">Stock</th>
      </tr></thead>
      <tbody>
        ${products.map(
          (p) => html`<tr data-product="${p.id}" style="cursor:pointer">
            <td>
              <div class="d-flex align-items-center gap-3">
                <span class="product-thumb tin-${p.category} d-inline-flex align-items-center justify-content-center text-white" aria-hidden="true"><i class="bi bi-${CATEGORY_ICONS[p.category] || 'box'}"></i></span>
                <div>
                  <button type="button" class="btn btn-link p-0 fw-semibold text-start text-decoration-none" data-product="${p.id}">${p.name}</button>
                  <div class="small text-muted">${p.sku}, ${p.pack}</div>
                </div>
              </div>
            </td>
            <td>${p.categoryName}</td>
            <td class="text-end num">${fmt.currency(p.price)}</td>
            <td class="text-end num">${fmt.percent(p.margin, 0)}</td>
            <td class="text-end num">${fmt.number(p.units30d)}</td>
            <td class="text-end num">${fmt.currency(p.revenue30d)}</td>
            <td>
              <div class="d-flex flex-column gap-1">
                ${stockStatusBadge(p.stock.status)}
                <span class="small text-muted num">${fmt.number(p.stock.onHand)} on hand, reorder at ${fmt.number(p.stock.reorderPoint)}</span>
              </div>
            </td>
          </tr>`,
        )}
      </tbody>
    </table>
  </div></div></div>`
}

function renderChips(facets, s) {
  const cats = [{ id: 'all', name: 'All' }, ...meta.categories]
  setHtml(
    qs('[data-category-chips]'),
    cats.map(
      (c) => html`
        <input type="radio" class="btn-check" name="category" id="cat-${c.id}" value="${c.id}" autocomplete="off" ${s.category === c.id ? 'checked' : ''}>
        <label class="btn btn-outline-primary filter-chip" for="cat-${c.id}">${c.name}<span class="tab-count">${facets.category[c.id] ?? 0}</span></label>`,
    ),
  )
}

const list = createWidget(qs('[data-widget="products"]'), {
  name: 'Products',
  load: (p, signal) => api.get('/products', p, { signal }),
  skeleton: () => html`<div class="product-grid">${[1, 2, 3, 4, 5, 6, 7, 8].map(() => html`<div class="card mb-0">${skeletonBlock(104)}<div class="p-3">${skeletonRows(2, { withBar: false })}</div></div>`)}</div>`,
  isEmpty: (d) => d.total === 0,
  empty: (d, p) => {
    if (meta) renderChips(d.facets, { ...state.get(), ...p })
    return 'No products match. Clear the search or pick another category.'
  },
  render(res, body) {
    const s = state.get()
    renderChips(res.facets, s)
    setHtml(body, s.view === 'list' ? listView(res.data) : gridView(res.data))
    const low = res.data.filter((p) => p.stock.status !== 'ok').length
    qs('[data-products-summary]').textContent = `${fmt.number(res.total)} products shown, ${low} at or below reorder point`
  },
})

// ---------------------------------------------------------------------------
// Detail modal
// ---------------------------------------------------------------------------
const modalEl = qs('#product-modal')
const detail = qs('[data-product-detail]')
let modal = null

function weeklyBars(weeks) {
  const max = Math.max(1, ...weeks.map((w) => w.units))
  return html`<div class="week-bars" role="img" aria-label="Units sold per week for the last 12 weeks">
      ${weeks.map(
        (w) => html`<span class="week-bar" tabindex="0" style="height:${Math.max(2, (w.units / max) * 100).toFixed(1)}%"
          data-bs-toggle="tooltip" data-bs-title="${fmt.shortDate(w.start)} to ${fmt.shortDate(w.end)}: ${w.units} units"
          aria-label="${fmt.shortDate(w.start)} to ${fmt.shortDate(w.end)}: ${w.units} units"></span>`,
      )}
    </div>
    <div class="week-axis"><span>${fmt.shortDate(weeks[0].start)}</span><span>${fmt.shortDate(weeks[weeks.length - 1].end)}</span></div>`
}

function renderDetail(p) {
  const s = p.stock
  const cover = s.status === 'out' ? 'Sold out' : s.daysOfCover === null ? 'No sales' : `${fmt.decimal(s.daysOfCover)} days`
  return html`
    ${tin(p, { large: true })}
    <div class="modal-header border-0 pb-0 align-items-start">
      <div>
        <h2 class="modal-title h4 mb-1" id="product-modal-title">${p.name}</h2>
        <p class="text-muted mb-0">${p.categoryName}, ${p.origin}. SKU ${p.sku}</p>
      </div>
      <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close product details"></button>
    </div>
    <div class="modal-body pt-2">
      <div class="d-flex flex-wrap align-items-center gap-3">
        <span class="product-price fs-3">${fmt.currency(p.price)}</span>
        <span class="text-muted">Cost ${fmt.currency(p.cost)}, margin ${fmt.percent(p.margin, 0)}</span>
        <span class="ms-auto">${stockStatusBadge(s.status)}</span>
      </div>

      <div class="stat-tiles">
        <div><div class="stat-label">Sold, last 30 days</div><div class="stat-value">${fmt.number(p.units30d)} units</div></div>
        <div><div class="stat-label">Revenue, last 30 days</div><div class="stat-value">${fmt.currency(p.revenue30d)}</div></div>
        <div><div class="stat-label">Stock left at this pace</div><div class="stat-value">${cover}</div></div>
      </div>

      <h3 class="drawer-section-title mt-4">Units sold per week</h3>
      ${weeklyBars(p.weeklyUnits)}

      <h3 class="drawer-section-title mt-4">Stock</h3>
      <div class="product-stock-row mb-1">
        <span>${fmt.number(s.onHand)} on hand</span>
        <span>Reorder point ${fmt.number(s.reorderPoint)}</span>
      </div>
      <div class="progress meter-bar" role="progressbar" aria-label="Stock against twice the reorder point" aria-valuenow="${s.onHand}" aria-valuemin="0" aria-valuemax="${s.reorderPoint * 2}">
        <div class="progress-bar ${s.status === 'ok' ? '' : s.status === 'low' ? 'bg-warning' : 'bg-danger'}" style="width:${Math.max(2, Math.min(100, (s.onHand / (s.reorderPoint * 2)) * 100)).toFixed(1)}%"></div>
      </div>

      <h3 class="drawer-section-title mt-4">Latest orders with this product</h3>
      ${p.recentOrders.length
        ? html`<ul class="list-unstyled line-items mb-0">
            ${p.recentOrders.map(
              (o) => html`<li>
                <div>
                  <a class="line-name" href="orders.html?order=${encodeURIComponent(o.id)}">${o.id}</a>
                  <div class="line-meta">${o.customer.name}, ${fmt.dateTime(o.placedAt)}. ${o.qty} x</div>
                </div>
                <span>${orderStatusBadge(o.status)}</span>
              </li>`,
            )}
          </ul>`
        : html`<p class="text-muted mb-0">No orders in the last 12 months.</p>`}
    </div>`
}

async function openProduct(id) {
  if (!id) return
  modal ??= window.bootstrap.Modal.getOrCreateInstance(modalEl)
  setHtml(detail, html`<div class="p-4">${skeletonRows(5)}</div>`)
  modal.show()
  state.sync({ product: id })
  try {
    const p = await api.get(`/products/${encodeURIComponent(id)}`)
    setHtml(detail, renderDetail(p))
    enableTooltips(detail)
  } catch (err) {
    setHtml(detail, html`<div class="modal-body">${errorState(`Product ${id}`, err)}</div>`)
    detail.querySelector('[data-retry]')?.addEventListener('click', () => openProduct(id), { once: true })
  }
}

modalEl.addEventListener('hidden.bs.modal', () => {
  qsa('[data-bs-toggle="tooltip"]', detail).forEach((el) => window.bootstrap.Tooltip.getInstance(el)?.dispose())
  state.sync({ product: '' })
})

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------
const search = qs('[data-product-search]')
const stockSel = qs('[data-stock-filter]')
const sortSel = qs('[data-sort]')

function syncControls(s) {
  if (document.activeElement !== search) search.value = s.q
  stockSel.value = s.stock
  sortSel.value = s.sort
  qsa('input[name="view"]').forEach((r) => (r.checked = r.value === s.view))
}

function refresh() {
  const s = state.get()
  syncControls(s)
  list.refresh(listParams(s))
}

search.addEventListener('input', debounce(() => state.set({ q: search.value.trim() }, { replace: true }), 250))
stockSel.addEventListener('change', () => state.set({ stock: stockSel.value }))
sortSel.addEventListener('change', () => state.set({ sort: sortSel.value }))
on(qs('[data-category-chips]'), 'change', 'input[name="category"]', (_e, input) => state.set({ category: input.value }))
qsa('input[name="view"]').forEach((r) =>
  r.addEventListener('change', () => {
    try {
      localStorage.setItem(VIEW_KEY, r.value)
    } catch {
      /* ignore */
    }
    state.set({ view: r.value })
  }),
)
on(qs('[data-widget="products"]'), 'click', '[data-product]', (e, el) => {
  e.stopPropagation()
  openProduct(el.dataset.product)
})

state.subscribe((s) => {
  refresh()
  if (s.product && !modalEl.classList.contains('show')) openProduct(s.product)
  if (!s.product && modalEl.classList.contains('show')) modal?.hide()
})

async function boot() {
  try {
    meta = await initShell()
  } catch {
    meta = { categories: [], asOf: new Date().toISOString().slice(0, 10) }
  }
  refresh()
  if (state.get().product) openProduct(state.get().product)
}
boot()
