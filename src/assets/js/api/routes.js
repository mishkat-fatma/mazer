/**
 * Leafline mock API: route table and handlers.
 *
 * Every handler is a pure function of (db, params, query) -> JSON body. There
 * is no DOM, fetch or Node API in this file, which is what lets the exact same
 * code run in two places:
 *
 *   1. In the browser (static mode): api/client.js loads data/data.json once
 *      and resolves requests in-memory through `handle()`. Works on any static
 *      host, e.g. GitHub Pages.
 *   2. In Node (http mode): mock-api/vite-plugin-mock-api.js mounts `handle()`
 *      as Vite dev/preview middleware under /api, so the UI talks to real HTTP
 *      endpoints with status codes, query strings and network latency.
 *
 * A real backend only has to return the same response shapes (documented in
 * the README) for the UI to work unchanged.
 */

export const API_VERSION = '1.0'

/** Order states that count towards revenue. Cancelled and refunded do not. */
export const REVENUE_STATUSES = ['pending', 'processing', 'shipped', 'delivered']
export const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']

/** Range presets in days. "12m" is 52 whole weeks so weekly buckets line up. */
export const RANGES = { '7d': 7, '30d': 30, '90d': 90, '12m': 364 }

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

// ---------------------------------------------------------------------------
// Date helpers. Calendar days are 'YYYY-MM-DD' strings in store time (IST);
// arithmetic runs on UTC midnights so the host timezone never shifts a day.
// ---------------------------------------------------------------------------
const DAY = 86400000
const toUTC = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))
const fromUTC = (ms) => new Date(ms).toISOString().slice(0, 10)
export const addDays = (d, n) => fromUTC(toUTC(d) + n * DAY)
const dayOf = (iso) => iso.slice(0, 10)

// ---------------------------------------------------------------------------
// Indexes are built once per dataset object and cached.
// ---------------------------------------------------------------------------
const indexCache = new WeakMap()
function indexes(db) {
  let ix = indexCache.get(db)
  if (ix) return ix
  ix = {
    products: new Map(db.products.map((p) => [p.id, p])),
    customers: new Map(db.customers.map((c) => [c.id, c])),
    orders: new Map(db.orders.map((o) => [o.id, o])),
    channels: new Map(db.channels.map((c) => [c.id, c])),
    categories: new Map(db.categories.map((c) => [c.id, c])),
    salesByDay: new Map(db.dailySales.map((r) => [r.date, r])),
  }
  indexCache.set(db, ix)
  return ix
}

// ---------------------------------------------------------------------------
// Param parsing
// ---------------------------------------------------------------------------
function parseRange(value = '30d', { allowAll = false } = {}) {
  if (allowAll && value === 'all') return null
  const days = RANGES[value]
  if (!days) {
    throw new HttpError(400, `Unknown range "${value}"`, { allowed: Object.keys(RANGES).concat(allowAll ? ['all'] : []) })
  }
  return days
}

function intParam(value, fallback, { min = 1, max = Infinity } = {}) {
  if (value === undefined || value === null || value === '') return fallback
  const n = Number.parseInt(value, 10)
  if (!Number.isFinite(n)) throw new HttpError(400, `Expected an integer, got "${value}"`)
  return Math.min(Math.max(n, min), max)
}

/** Window of `days` ending on `asOf` (inclusive), plus the window before it. */
function windowFor(db, days) {
  const to = db.meta.asOf
  const from = addDays(to, -(days - 1))
  const prevTo = addDays(from, -1)
  const prevFrom = addDays(prevTo, -(days - 1))
  return { from, to, previous: { from: prevFrom, to: prevTo } }
}

function salesRows(db, from, to) {
  const { salesByDay } = indexes(db)
  const rows = []
  for (let d = from; d <= to; d = addDays(d, 1)) {
    rows.push(salesByDay.get(d) || { date: d, orders: 0, revenue: 0, refunds: 0, cancelled: 0, units: 0, byChannel: {} })
  }
  return rows
}

/** Split rows into consecutive buckets of `size` days, keeping date bounds. */
function bucketize(rows, size) {
  const buckets = []
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size)
    buckets.push({ start: chunk[0].date, end: chunk[chunk.length - 1].date, rows: chunk })
  }
  return buckets
}

function totals(rows) {
  const t = { orders: 0, revenue: 0, refunds: 0, cancelled: 0, units: 0 }
  for (const r of rows) {
    t.orders += r.orders
    t.revenue += r.revenue
    t.refunds += r.refunds
    t.cancelled += r.cancelled
    t.units += r.units
  }
  const paidOrders = t.orders - t.refunds - t.cancelled
  return {
    ...t,
    aov: paidOrders > 0 ? t.revenue / paidOrders : 0,
    refundRate: t.orders > 0 ? t.refunds / t.orders : 0,
  }
}

const change = (curr, prev) => (prev ? (curr - prev) / prev : null)

function ordersInWindow(db, from, to) {
  return db.orders.filter((o) => {
    const d = dayOf(o.placedAt)
    return d >= from && d <= to
  })
}

const bucketSizeFor = (days) => (days > 90 ? 7 : 1)

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

function getMeta(db) {
  return {
    apiVersion: API_VERSION,
    ...db.meta,
    user: db.user,
    channels: db.channels,
    categories: db.categories,
    statuses: ORDER_STATUSES,
    ranges: Object.keys(RANGES),
    counts: {
      orders: db.orders.length,
      customers: db.customers.length,
      products: db.products.length,
      openOrders: db.orders.filter((o) => o.status === 'pending' || o.status === 'processing').length,
    },
  }
}

const KPI_DEFS = [
  { id: 'orders', label: 'Orders', format: 'number', better: 'up', pick: (t) => t.orders },
  { id: 'revenue', label: 'Net revenue', format: 'currency', better: 'up', pick: (t) => t.revenue },
  { id: 'aov', label: 'Avg. order value', format: 'currency', better: 'up', pick: (t) => t.aov },
  { id: 'refundRate', label: 'Refund rate', format: 'percent', better: 'down', pick: (t) => t.refundRate },
]

function getSummary(db, _params, query) {
  const days = parseRange(query.range)
  const w = windowFor(db, days)
  const curr = totals(salesRows(db, w.from, w.to))
  const prev = totals(salesRows(db, w.previous.from, w.previous.to))
  const sparkSize = days > 30 ? 7 : 1
  const sparkRanges = bucketize(salesRows(db, w.from, w.to), sparkSize)
  const sparkBuckets = sparkRanges.map((b) => totals(b.rows))
  return {
    range: query.range || '30d',
    ...w,
    spark: { bucket: sparkSize === 1 ? 'day' : 'week', starts: sparkRanges.map((b) => b.start) },
    kpis: KPI_DEFS.map((k) => ({
      id: k.id,
      label: k.label,
      format: k.format,
      better: k.better,
      value: k.pick(curr),
      previous: k.pick(prev),
      change: change(k.pick(curr), k.pick(prev)),
      spark: sparkBuckets.map((t) => +k.pick(t).toFixed(4)),
    })),
  }
}

function getTrend(db, _params, query) {
  const days = parseRange(query.range)
  const metric = query.metric || 'revenue'
  if (!['revenue', 'orders'].includes(metric)) {
    throw new HttpError(400, `Unknown metric "${metric}"`, { allowed: ['revenue', 'orders'] })
  }
  const w = windowFor(db, days)
  const size = bucketSizeFor(days)
  const series = (from, to) =>
    bucketize(salesRows(db, from, to), size).map((b) => ({
      start: b.start,
      end: b.end,
      value: b.rows.reduce((s, r) => s + r[metric], 0),
    }))
  const current = series(w.from, w.to)
  const previous = series(w.previous.from, w.previous.to)
  return {
    range: query.range || '30d',
    metric,
    bucket: size === 1 ? 'day' : 'week',
    ...w,
    total: current.reduce((s, p) => s + p.value, 0),
    previousTotal: previous.reduce((s, p) => s + p.value, 0),
    current,
    previous,
  }
}

function getChannels(db, _params, query) {
  const days = parseRange(query.range)
  const w = windowFor(db, days)
  const rows = salesRows(db, w.from, w.to)
  const sums = Object.fromEntries(db.channels.map((c) => [c.id, 0]))
  for (const r of rows) for (const [id, v] of Object.entries(r.byChannel)) sums[id] = (sums[id] || 0) + v
  const total = Object.values(sums).reduce((a, b) => a + b, 0)
  return {
    range: query.range || '30d',
    ...w,
    total,
    // Fixed channel order (not ranked) so each channel keeps its colour
    data: db.channels.map((c) => ({ id: c.id, name: c.name, revenue: sums[c.id], share: total ? sums[c.id] / total : 0 })),
  }
}

function getTopProducts(db, _params, query) {
  const days = parseRange(query.range)
  const limit = intParam(query.limit, 5, { max: 50 })
  const w = windowFor(db, days)
  const { products, categories } = indexes(db)
  const agg = new Map()
  for (const o of ordersInWindow(db, w.from, w.to)) {
    if (!REVENUE_STATUSES.includes(o.status)) continue
    for (const line of o.items) {
      const a = agg.get(line.productId) || { units: 0, revenue: 0, orders: 0 }
      a.units += line.qty
      a.revenue += line.qty * line.unitPrice
      a.orders += 1
      agg.set(line.productId, a)
    }
  }
  const data = [...agg.entries()]
    .map(([id, a]) => {
      const p = products.get(id)
      return { id, name: p.name, category: categories.get(p.category)?.name, ...a }
    })
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit)
  return { range: query.range || '30d', ...w, data }
}

function getTopCities(db, _params, query) {
  const days = parseRange(query.range)
  const limit = intParam(query.limit, 6, { max: 50 })
  const w = windowFor(db, days)
  const { customers } = indexes(db)
  const agg = new Map()
  let total = 0
  for (const o of ordersInWindow(db, w.from, w.to)) {
    if (!REVENUE_STATUSES.includes(o.status)) continue
    const c = customers.get(o.customerId)
    const key = c.city
    const a = agg.get(key) || { city: c.city, state: c.state, orders: 0, revenue: 0 }
    a.orders += 1
    a.revenue += o.total
    total += o.total
    agg.set(key, a)
  }
  const data = [...agg.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit)
    .map((a) => ({ ...a, share: total ? a.revenue / total : 0 }))
  return { range: query.range || '30d', ...w, total, data }
}

/** Average daily units sold per product over the trailing `days`. */
function runRates(db, days = 30) {
  const to = db.meta.asOf
  const from = addDays(to, -(days - 1))
  const units = new Map()
  const revenue = new Map()
  for (const o of ordersInWindow(db, from, to)) {
    if (!REVENUE_STATUSES.includes(o.status)) continue
    for (const l of o.items) {
      units.set(l.productId, (units.get(l.productId) || 0) + l.qty)
      revenue.set(l.productId, (revenue.get(l.productId) || 0) + l.qty * l.unitPrice)
    }
  }
  return { units, revenue, days }
}

function stockStatus(p, dailyRate) {
  const cover = dailyRate > 0 ? p.stock / dailyRate : null
  let status = 'ok'
  if (p.stock === 0) status = 'out'
  else if (p.stock <= p.reorderPoint) status = cover !== null && cover < 7 ? 'critical' : 'low'
  return { status, daysOfCover: cover === null ? null : Math.round(cover * 10) / 10 }
}

function enrichProduct(db, p, rates) {
  const { categories } = indexes(db)
  const units30d = rates.units.get(p.id) || 0
  const dailyRate = units30d / rates.days
  const { stock, reorderPoint, ...rest } = p
  return {
    ...rest,
    categoryName: categories.get(p.category)?.name,
    margin: p.price ? (p.price - p.cost) / p.price : 0,
    units30d,
    revenue30d: rates.revenue.get(p.id) || 0,
    stock: { onHand: p.stock, reorderPoint: p.reorderPoint, ...stockStatus(p, dailyRate) },
  }
}

function getLowStock(db, _params, query) {
  const limit = intParam(query.limit, 6, { max: 50 })
  const rates = runRates(db, 30)
  const order = { out: 0, critical: 1, low: 2 }
  const data = db.products
    .map((p) => enrichProduct(db, p, rates))
    .filter((p) => p.stock.status !== 'ok')
    .sort((a, b) => order[a.stock.status] - order[b.stock.status] || (a.stock.daysOfCover ?? 0) - (b.stock.daysOfCover ?? 0))
  return { total: data.length, data: data.slice(0, limit) }
}

function getActivity(db, _params, query) {
  const limit = intParam(query.limit, 8, { max: 50 })
  return { data: db.activity.slice(0, limit) }
}

// -- Orders -----------------------------------------------------------------

function summarizeOrder(db, o) {
  const { customers, channels } = indexes(db)
  const c = customers.get(o.customerId)
  return {
    id: o.id,
    placedAt: o.placedAt,
    customer: { id: c.id, name: c.name, city: c.city, type: c.type },
    channel: { id: o.channel, name: channels.get(o.channel)?.name },
    status: o.status,
    payment: o.payment,
    items: o.items.reduce((s, l) => s + l.qty, 0),
    total: o.total,
  }
}

const ORDER_SORTS = {
  placedAt: (o) => o.placedAt,
  total: (o) => o.total,
  customer: (o) => o.customer.name.toLowerCase(),
  status: (o) => ORDER_STATUSES.indexOf(o.status),
  items: (o) => o.items,
  id: (o) => o.id,
}

function filterOrders(db, query, { ignoreStatus = false } = {}) {
  const days = parseRange(query.range || 'all', { allowAll: true })
  const from = days ? addDays(db.meta.asOf, -(days - 1)) : null
  const q = (query.q || '').trim().toLowerCase()
  const channel = query.channel && query.channel !== 'all' ? query.channel : null
  const status = !ignoreStatus && query.status && query.status !== 'all' ? query.status : null
  if (status && !ORDER_STATUSES.includes(status)) {
    throw new HttpError(400, `Unknown status "${status}"`, { allowed: ORDER_STATUSES })
  }
  if (channel && !indexes(db).channels.has(channel)) {
    throw new HttpError(400, `Unknown channel "${channel}"`, { allowed: db.channels.map((c) => c.id) })
  }
  return db.orders
    .filter((o) => {
      if (from && dayOf(o.placedAt) < from) return false
      if (channel && o.channel !== channel) return false
      if (status && o.status !== status) return false
      return true
    })
    .map((o) => summarizeOrder(db, o))
    .filter((o) => {
      if (!q) return true
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.name.toLowerCase().includes(q) ||
        o.customer.city.toLowerCase().includes(q)
      )
    })
}

function sortOrders(list, query) {
  const sort = query.sort || 'placedAt'
  const key = ORDER_SORTS[sort]
  if (!key) throw new HttpError(400, `Unknown sort "${sort}"`, { allowed: Object.keys(ORDER_SORTS) })
  const dir = query.dir === 'asc' ? 1 : -1
  return list.sort((a, b) => {
    const ka = key(a)
    const kb = key(b)
    if (ka < kb) return -1 * dir
    if (ka > kb) return 1 * dir
    return a.id < b.id ? 1 : -1 // stable tiebreak, newest id first
  })
}

function getOrders(db, _params, query) {
  const pageSize = intParam(query.pageSize, 10, { max: 100 })
  const all = sortOrders(filterOrders(db, query), query)
  const totalPages = Math.max(1, Math.ceil(all.length / pageSize))
  const page = intParam(query.page, 1, { max: totalPages })

  // Facet counts ignore the status filter so each tab shows what it would hold
  const facets = { all: 0 }
  for (const s of ORDER_STATUSES) facets[s] = 0
  for (const o of filterOrders(db, query, { ignoreStatus: true })) {
    facets.all++
    facets[o.status]++
  }

  const totalValue = all.reduce((s, o) => s + (REVENUE_STATUSES.includes(o.status) ? o.total : 0), 0)
  return {
    data: all.slice((page - 1) * pageSize, page * pageSize),
    pagination: { page, pageSize, total: all.length, totalPages },
    facets: { status: facets },
    summary: { netValue: totalValue },
  }
}

function exportOrders(db, _params, query) {
  const all = sortOrders(filterOrders(db, query), query)
  return { generatedAt: db.meta.asOf, count: all.length, data: all }
}

function orderTimeline(o) {
  const placed = { status: 'placed', label: 'Order placed', at: o.placedAt }
  const steps = {
    pending: [placed],
    processing: [placed, { status: 'processing', label: 'Payment confirmed, packing' }],
    shipped: [placed, { status: 'processing', label: 'Packed' }, { status: 'shipped', label: 'Handed to courier' }],
    delivered: [placed, { status: 'processing', label: 'Packed' }, { status: 'shipped', label: 'Handed to courier' }, { status: 'delivered', label: 'Delivered' }],
    cancelled: [placed, { status: 'cancelled', label: 'Cancelled before dispatch' }],
    refunded: [placed, { status: 'shipped', label: 'Handed to courier' }, { status: 'delivered', label: 'Delivered' }, { status: 'refunded', label: 'Returned and refunded' }],
  }
  return steps[o.status] || [placed]
}

function getOrder(db, params) {
  const { orders, products, customers, channels, categories } = indexes(db)
  const o = orders.get(params.id)
  if (!o) throw new HttpError(404, `Order ${params.id} not found`)
  const c = customers.get(o.customerId)
  return {
    ...o,
    channel: { id: o.channel, name: channels.get(o.channel)?.name },
    customer: c,
    items: o.items.map((l) => {
      const p = products.get(l.productId)
      return { ...l, name: p.name, sku: p.sku, pack: p.pack, category: categories.get(p.category)?.name, lineTotal: l.qty * l.unitPrice }
    }),
    timeline: orderTimeline(o),
  }
}

// -- Products ---------------------------------------------------------------

const PRODUCT_SORTS = {
  popular: (a, b) => b.units30d - a.units30d,
  revenue: (a, b) => b.revenue30d - a.revenue30d,
  'price-asc': (a, b) => a.price - b.price,
  'price-desc': (a, b) => b.price - a.price,
  'stock-asc': (a, b) => a.stock.onHand - b.stock.onHand,
  name: (a, b) => a.name.localeCompare(b.name),
}

function getProducts(db, _params, query) {
  const q = (query.q || '').trim().toLowerCase()
  const category = query.category && query.category !== 'all' ? query.category : null
  const stock = query.stock && query.stock !== 'all' ? query.stock : null
  const sort = query.sort || 'popular'
  if (!PRODUCT_SORTS[sort]) throw new HttpError(400, `Unknown sort "${sort}"`, { allowed: Object.keys(PRODUCT_SORTS) })
  if (stock && !['ok', 'low', 'out'].includes(stock)) {
    throw new HttpError(400, `Unknown stock filter "${stock}"`, { allowed: ['ok', 'low', 'out'] })
  }

  const rates = runRates(db, 30)
  const enriched = db.products.map((p) => enrichProduct(db, p, rates))
  const matchesText = (p) => !q || [p.name, p.sku, p.origin].some((s) => s.toLowerCase().includes(q))
  const stockBucket = (p) => (p.stock.status === 'critical' ? 'low' : p.stock.status)

  const facets = { category: { all: 0 }, stock: { all: 0, ok: 0, low: 0, out: 0 } }
  for (const c of db.categories) facets.category[c.id] = 0
  for (const p of enriched) {
    if (!matchesText(p)) continue
    if (!stock || stockBucket(p) === stock) {
      facets.category.all++
      facets.category[p.category]++
    }
    if (!category || p.category === category) {
      facets.stock.all++
      facets.stock[stockBucket(p)]++
    }
  }

  const data = enriched
    .filter((p) => matchesText(p) && (!category || p.category === category) && (!stock || stockBucket(p) === stock))
    .sort(PRODUCT_SORTS[sort])
  return { data, total: data.length, facets }
}

function getProduct(db, params) {
  const { products } = indexes(db)
  const p = products.get(params.id)
  if (!p) throw new HttpError(404, `Product ${params.id} not found`)
  const product = enrichProduct(db, p, runRates(db, 30))

  // Weekly units sold for the last 12 weeks, oldest first
  const asOf = db.meta.asOf
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const end = addDays(asOf, -7 * (11 - i))
    return { start: addDays(end, -6), end, units: 0 }
  })
  const recentOrders = []
  for (const o of db.orders) {
    const line = o.items.find((l) => l.productId === p.id)
    if (!line) continue
    const d = dayOf(o.placedAt)
    if (REVENUE_STATUSES.includes(o.status)) {
      const wk = weeks.find((w) => d >= w.start && d <= w.end)
      if (wk) wk.units += line.qty
    }
    if (recentOrders.length < 5) recentOrders.push({ ...summarizeOrder(db, o), qty: line.qty })
  }
  return { ...product, weeklyUnits: weeks, recentOrders }
}

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------

export const routes = [
  { method: 'GET', path: '/meta', handler: getMeta },
  { method: 'GET', path: '/dashboard/summary', handler: getSummary },
  { method: 'GET', path: '/dashboard/trend', handler: getTrend },
  { method: 'GET', path: '/dashboard/channels', handler: getChannels },
  { method: 'GET', path: '/dashboard/top-products', handler: getTopProducts },
  { method: 'GET', path: '/dashboard/top-cities', handler: getTopCities },
  { method: 'GET', path: '/inventory/low-stock', handler: getLowStock },
  { method: 'GET', path: '/activity', handler: getActivity },
  { method: 'GET', path: '/orders', handler: getOrders },
  { method: 'GET', path: '/orders/export', handler: exportOrders },
  { method: 'GET', path: '/orders/:id', handler: getOrder },
  { method: 'GET', path: '/products', handler: getProducts },
  { method: 'GET', path: '/products/:id', handler: getProduct },
]

const compiled = routes.map((r) => ({
  ...r,
  keys: [...r.path.matchAll(/:(\w+)/g)].map((m) => m[1]),
  regex: new RegExp('^' + r.path.replace(/:(\w+)/g, '([^/]+)') + '/?$'),
}))

export function matchRoute(method, pathname) {
  for (const r of compiled) {
    if (r.method !== method) continue
    const m = r.regex.exec(pathname)
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))
      return { route: r, params }
    }
  }
  return null
}

/**
 * Resolve one request against the dataset.
 * @returns {{ status: number, body: any }}
 */
export function handle(db, method, pathname, query = {}) {
  const match = matchRoute(method.toUpperCase(), pathname)
  if (!match) {
    return { status: 404, body: { error: { status: 404, message: `No route for ${method} ${pathname}` } } }
  }
  try {
    return { status: 200, body: match.route.handler(db, match.params, query) }
  } catch (err) {
    if (err instanceof HttpError) {
      return { status: err.status, body: { error: { status: err.status, message: err.message, details: err.details } } }
    }
    return { status: 500, body: { error: { status: 500, message: 'Internal error', details: String(err?.message || err) } } }
  }
}
