/**
 * Store overview (index.html).
 *
 * Eight independent widgets, each bound to one endpoint. The date range lives
 * in the URL (?range=90d), so every view is linkable and back/forward work.
 */
import { api } from '../api/client.js'
import { RANGES } from '../api/routes.js'
import { initShell, activityItem } from '../layout/shell.js'
import { createWidget, skeletonBlock, skeletonRows } from '../components/widget.js'
import { TrendChart } from '../components/trend-chart.js'
import { sparkline, attachSparkHover } from '../components/sparkline.js'
import { segmentedBar, meterList, enableTooltips } from '../components/bars.js'
import { orderStatusBadge, stockStatusBadge, channelLabel, changeIndicator } from '../components/status.js'
import { html, raw, qs, qsa, setHtml, on } from '../lib/dom.js'
import { fmt, snapshotNow, RANGE_LABELS, PREVIOUS_LABELS } from '../lib/format.js'
import { createUrlState } from '../lib/url-state.js'
import { downloadCsv } from '../lib/csv.js'
import { toast } from '../lib/toast.js'

const RANGE_KEY = 'leafline.range'
const storedRange = (() => {
  try {
    return localStorage.getItem(RANGE_KEY)
  } catch {
    return null
  }
})()
const state = createUrlState({ range: RANGES[storedRange] ? storedRange : '30d' })
const validRange = (r) => (RANGES[r] ? r : '30d')

let meta = null
let metric = 'revenue'

// ---------------------------------------------------------------------------
// KPI strip
// ---------------------------------------------------------------------------
const summary = createWidget(qs('[data-widget="summary"]'), {
  name: 'Key metrics',
  load: (p, signal) => api.get('/dashboard/summary', p, { signal }),
  skeleton: () =>
    html`<div class="kpi-grid">${[1, 2, 3, 4].map(() => html`<div class="kpi">${skeletonRows(2, { withBar: false })}</div>`)}</div>`,
  render(data, body) {
    const compareTo = PREVIOUS_LABELS[data.range]
    setHtml(
      body,
      html`<div class="kpi-grid">
        ${data.kpis.map(
          (k) => html`
            <div class="kpi" data-kpi="${k.id}">
              <p class="kpi-label">${k.label}</p>
              <p class="kpi-value">${fmt.byType(k.value, k.format, { compact: k.format === 'currency' && k.value >= 1e7 })}</p>
              <p class="kpi-foot" data-kpi-foot>
                ${changeIndicator(k.change, k.better, fmt.change(k.change))}
                <span class="kpi-compare">vs ${compareTo}</span>
              </p>
              <div class="kpi-spark">${raw(sparkline(k.spark, { label: `${k.label} trend` }))}</div>
            </div>`,
        )}
      </div>`,
    )
    // Sparkline hover readouts
    const unit = data.spark.bucket === 'week' ? 'Week of ' : ''
    data.kpis.forEach((k) => {
      const cell = body.querySelector(`[data-kpi="${k.id}"]`)
      attachSparkHover(
        cell.querySelector('svg'),
        k.spark,
        (i) => `${unit}${fmt.shortDate(data.spark.starts[i])}: ${fmt.byType(k.spark[i], k.format)}`,
        cell.querySelector('[data-kpi-foot]'),
      )
    })
  },
})

// ---------------------------------------------------------------------------
// Trend chart
// ---------------------------------------------------------------------------
let trendChart = null
const trend = createWidget(qs('[data-widget="trend"]'), {
  name: 'Sales trend',
  load: (p, signal) => api.get('/dashboard/trend', p, { signal }),
  skeleton: () => skeletonBlock(300),
  isEmpty: (d) => d.total === 0 && d.previousTotal === 0,
  empty: 'No sales in this period or the one before it.',
  render(data, body) {
    if (!trendChart || !body.contains(trendChart.el)) {
      trendChart?.destroy()
      setHtml(body, '<div class="trend-host"></div>')
      trendChart = new TrendChart(body.querySelector('.trend-host'))
    }
    trendChart.update(data)
    const isRevenue = data.metric === 'revenue'
    qs('[data-trend-title]').textContent = isRevenue ? 'Net revenue' : 'Orders placed'
    const total = isRevenue ? fmt.currency(data.total) : `${fmt.number(data.total)} orders`
    const prev = isRevenue ? fmt.currency(data.previousTotal) : fmt.number(data.previousTotal)
    qs('[data-trend-subtitle]').textContent = `${total} ${data.bucket === 'week' ? 'by week' : 'by day'}, against ${prev} in the ${PREVIOUS_LABELS[data.range]}`
  },
})

// ---------------------------------------------------------------------------
// Channels, products, cities, stock
// ---------------------------------------------------------------------------
const channels = createWidget(qs('[data-widget="channels"]'), {
  name: 'Sales by channel',
  load: (p, signal) => api.get('/dashboard/channels', p, { signal }),
  skeleton: () => skeletonRows(4),
  isEmpty: (d) => d.total === 0,
  empty: 'No sales in this period.',
  render(data, body) {
    qs('[data-channels-total]').textContent = `${fmt.currency(data.total)} net revenue`
    const parts = data.data.map((c, i) => ({ ...c, value: c.revenue, slot: i + 1 }))
    setHtml(
      body,
      segmentedBar(parts, {
        label: `Revenue split by channel: ${parts.map((p) => `${p.name} ${fmt.percent(p.share)}`).join(', ')}`,
        format: fmt.currencyCompact,
        formatShare: (s) => fmt.percent(s, 0),
      }),
    )
    enableTooltips(body)
  },
})

const products = createWidget(qs('[data-widget="products"]'), {
  name: 'Top products',
  load: (p, signal) => api.get('/dashboard/top-products', { ...p, limit: 6 }, { signal }),
  skeleton: () => skeletonRows(5),
  isEmpty: (d) => d.data.length === 0,
  empty: 'No products sold in this period.',
  render(data, body) {
    const max = Math.max(...data.data.map((p) => p.revenue))
    setHtml(
      body,
      meterList(
        data.data.map((p) => ({
          name: p.name,
          href: `products.html?product=${encodeURIComponent(p.id)}`,
          meta: `${p.category}, ${fmt.number(p.units)} units`,
          value: fmt.currency(p.revenue),
          ratio: p.revenue / max,
        })),
        { label: 'Top products by revenue' },
      ),
    )
  },
})

const cities = createWidget(qs('[data-widget="cities"]'), {
  name: 'Sales by city',
  load: (p, signal) => api.get('/dashboard/top-cities', { ...p, limit: 6 }, { signal }),
  skeleton: () => skeletonRows(5),
  isEmpty: (d) => d.data.length === 0,
  empty: 'No sales in this period.',
  render(data, body) {
    const max = Math.max(...data.data.map((c) => c.revenue))
    setHtml(
      body,
      meterList(
        data.data.map((c) => ({
          name: c.city,
          meta: `${fmt.number(c.orders)} orders, ${fmt.percent(c.share, 0)} of revenue`,
          value: fmt.currency(c.revenue),
          ratio: c.revenue / max,
        })),
        { label: 'Top cities by revenue' },
      ),
    )
  },
})

const stock = createWidget(qs('[data-widget="stock"]'), {
  name: 'Restock list',
  load: (_p, signal) => api.get('/inventory/low-stock', { limit: 5 }, { signal }),
  skeleton: () => skeletonRows(4),
  isEmpty: (d) => d.total === 0,
  empty: 'Every product is above its reorder point.',
  render(data, body) {
    setHtml(
      body,
      meterList(
        data.data.map((p) => {
          const s = p.stock
          const left = s.status === 'out' ? 'Sold out' : s.daysOfCover === null ? 'No recent sales' : `About ${Math.round(s.daysOfCover)} days left`
          return {
            name: p.name,
            href: `products.html?product=${encodeURIComponent(p.id)}`,
            meta: `${fmt.number(s.onHand)} on hand, reorder at ${fmt.number(s.reorderPoint)}`,
            value: left,
            ratio: s.onHand / s.reorderPoint,
            barClass: s.status === 'out' || s.status === 'critical' ? 'bg-danger' : 'bg-warning',
            badge: stockStatusBadge(s.status),
          }
        }),
        { label: 'Products to restock', valueClass: 'meter-value-text' },
      ),
    )
  },
})

// ---------------------------------------------------------------------------
// Recent orders and activity (not range-bound)
// ---------------------------------------------------------------------------
const recent = createWidget(qs('[data-widget="recent"]'), {
  name: 'Recent orders',
  load: (_p, signal) => api.get('/orders', { pageSize: 7, sort: 'placedAt', dir: 'desc' }, { signal }),
  skeleton: () => skeletonRows(6, { withBar: false }),
  isEmpty: (d) => d.data.length === 0,
  empty: 'No orders yet.',
  render({ data }, body) {
    const now = snapshotNow(meta.asOf)
    setHtml(
      body,
      html`<div class="table-responsive">
        <table class="table table-hover table-store table-stack mb-0">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Customer</th>
              <th scope="col">Channel</th>
              <th scope="col">Status</th>
              <th scope="col" class="text-end">Total</th>
              <th scope="col" class="text-end">Placed</th>
            </tr>
          </thead>
          <tbody>
            ${data.map(
              (o) => html`
                <tr data-href="orders.html?order=${encodeURIComponent(o.id)}">
                  <td data-label="Order"><a class="order-id" href="orders.html?order=${encodeURIComponent(o.id)}">${o.id}</a></td>
                  <td data-label="Customer">
                    <span class="d-block text-body-emphasis">${o.customer.name}</span>
                    <span class="small text-muted">${o.customer.city}</span>
                  </td>
                  <td data-label="Channel">${channelLabel(o.channel)}</td>
                  <td data-label="Status">${orderStatusBadge(o.status)}</td>
                  <td data-label="Total" class="text-end num">${fmt.currency(o.total)}</td>
                  <td data-label="Placed" class="text-end text-muted"><time datetime="${o.placedAt}" title="${fmt.dateTime(o.placedAt)}">${fmt.relative(o.placedAt, now)}</time></td>
                </tr>`,
            )}
          </tbody>
        </table>
      </div>`,
    )
  },
})

const activity = createWidget(qs('[data-widget="activity"]'), {
  name: 'Store activity',
  load: (_p, signal) => api.get('/activity', { limit: 7 }, { signal }),
  skeleton: () => skeletonRows(6, { withBar: false }),
  isEmpty: (d) => d.data.length === 0,
  empty: 'Nothing has happened yet today.',
  render({ data }, body) {
    const now = snapshotNow(meta.asOf)
    setHtml(body, html`<ul class="activity-list list-unstyled mb-0">${data.map((a) => activityItem(a, now))}</ul>`)
  },
})

// Whole-row click for the recent orders table (the order ID link stays the
// keyboard-accessible target)
on(qs('[data-widget="recent"]'), 'click', 'tr[data-href]', (e, row) => {
  if (e.target.closest('a, button')) return
  window.location.assign(row.dataset.href)
})

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------
function syncControls(range) {
  qsa('input[name="range"]').forEach((r) => (r.checked = r.value === range))
  const label = qs('[data-period-label]')
  if (label && meta) label.textContent = `${RANGE_LABELS[range]}, data as of ${fmt.date(meta.asOf)}`
}

function refreshRangeWidgets() {
  const range = validRange(state.get().range)
  syncControls(range)
  summary.refresh({ range })
  trend.refresh({ range, metric })
  channels.refresh({ range })
  products.refresh({ range })
  cities.refresh({ range })
}

qsa('input[name="range"]').forEach((input) =>
  input.addEventListener('change', () => {
    try {
      localStorage.setItem(RANGE_KEY, input.value)
    } catch {
      /* ignore */
    }
    state.set({ range: input.value })
  }),
)

qsa('input[name="metric"]').forEach((input) =>
  input.addEventListener('change', () => {
    metric = input.value
    trend.refresh({ range: validRange(state.get().range), metric })
  }),
)

qs('[data-export]').addEventListener('click', async (e) => {
  const btn = e.currentTarget
  const range = validRange(state.get().range)
  btn.disabled = true
  try {
    const [rev, ord] = await Promise.all([
      api.get('/dashboard/trend', { range, metric: 'revenue' }),
      api.get('/dashboard/trend', { range, metric: 'orders' }),
    ])
    const rows = rev.current.map((p, i) => ({
      start: p.start,
      end: p.end,
      revenue: p.value,
      orders: ord.current[i].value,
      prevStart: rev.previous[i]?.start,
      prevRevenue: rev.previous[i]?.value,
      prevOrders: ord.previous[i]?.value,
    }))
    downloadCsv(`leafline-sales-${range}-${rev.to}.csv`, rows, [
      { key: 'start', label: 'Period start' },
      { key: 'end', label: 'Period end' },
      { key: 'revenue', label: 'Net revenue (INR)' },
      { key: 'orders', label: 'Orders' },
      { key: 'prevStart', label: 'Previous period start' },
      { key: 'prevRevenue', label: 'Previous net revenue (INR)' },
      { key: 'prevOrders', label: 'Previous orders' },
    ])
    toast(`Exported ${rows.length} ${rev.bucket === 'week' ? 'weeks' : 'days'} of sales`, { variant: 'success' })
  } catch (err) {
    toast(`Export failed: ${err.message}`, { variant: 'danger' })
  } finally {
    btn.disabled = false
  }
})

state.subscribe(refreshRangeWidgets)

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  try {
    meta = await initShell()
  } catch {
    meta = { asOf: new Date().toISOString().slice(0, 10) }
  }
  refreshRangeWidgets()
  stock.refresh()
  recent.refresh()
  activity.refresh()
}
boot()
