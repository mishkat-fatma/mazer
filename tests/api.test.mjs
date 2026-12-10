// Unit tests for the mock API handlers (src/assets/js/api/routes.js).
// Run with `yarn test` (Node's built-in test runner, no extra dependencies).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { handle, matchRoute, RANGES } from '../src/assets/js/api/routes.js'

const db = JSON.parse(readFileSync(new URL('../src/data/data.json', import.meta.url), 'utf8'))
const get = (path, query = {}) => handle(db, 'GET', path, query)

test('routes match, including path params', () => {
  assert.equal(matchRoute('GET', '/orders/LF-1')?.params.id, 'LF-1')
  assert.equal(matchRoute('GET', '/orders/export')?.route.path, '/orders/export')
  assert.equal(matchRoute('POST', '/orders'), null)
})

test('unknown routes and bad params return 404 / 400 with a message', () => {
  assert.equal(get('/nope').status, 404)
  assert.equal(get('/orders/LF-0').status, 404)
  const bad = get('/dashboard/summary', { range: '5y' })
  assert.equal(bad.status, 400)
  assert.match(bad.body.error.message, /Unknown range/)
  assert.equal(get('/orders', { sort: 'colour' }).status, 400)
  assert.equal(get('/orders', { status: 'lost' }).status, 400)
})

test('daily sales reconcile exactly with the order list', () => {
  const live = ['pending', 'processing', 'shipped', 'delivered']
  const fromOrders = db.orders.filter((o) => live.includes(o.status)).reduce((s, o) => s + o.total, 0)
  const fromDaily = db.dailySales.slice(-365).reduce((s, r) => s + r.revenue, 0)
  assert.equal(fromOrders, fromDaily)
})

test('summary KPIs agree with the trend chart for every range', () => {
  for (const range of Object.keys(RANGES)) {
    const summary = get('/dashboard/summary', { range }).body
    const trend = get('/dashboard/trend', { range, metric: 'revenue' }).body
    const orders = get('/dashboard/trend', { range, metric: 'orders' }).body
    const kpi = Object.fromEntries(summary.kpis.map((k) => [k.id, k]))
    assert.equal(kpi.revenue.value, trend.total, `revenue ${range}`)
    assert.equal(kpi.orders.value, orders.total, `orders ${range}`)
    assert.equal(trend.current.length, trend.previous.length)
  }
})

test('channel shares sum to 1 and keep a fixed order', () => {
  const { data } = get('/dashboard/channels', { range: '90d' }).body
  assert.deepEqual(data.map((c) => c.id), db.channels.map((c) => c.id))
  assert.ok(Math.abs(data.reduce((s, c) => s + c.share, 0) - 1) < 1e-9)
})

test('orders: filters, facets, sorting and pagination', () => {
  const res = get('/orders', { status: 'shipped', sort: 'total', dir: 'desc', pageSize: 5 }).body
  assert.ok(res.data.every((o) => o.status === 'shipped'))
  assert.equal(res.data.length, 5)
  const totals = res.data.map((o) => o.total)
  assert.deepEqual(totals, [...totals].sort((a, b) => b - a))
  // Facets ignore the status filter so every tab can show its count
  const facetSum = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'].reduce((s, k) => s + res.facets.status[k], 0)
  assert.equal(facetSum, res.facets.status.all)
  assert.equal(res.facets.status.shipped, res.pagination.total)
})

test('orders: page numbers are clamped and search matches city', () => {
  const res = get('/orders', { q: 'kochi', page: 999 }).body
  assert.equal(res.pagination.page, res.pagination.totalPages)
  assert.ok(res.data.every((o) => o.customer.city === 'Kochi'))
})

test('order detail joins products and customer', () => {
  const id = db.orders[0].id
  const o = get(`/orders/${id}`).body
  assert.equal(o.id, id)
  assert.ok(o.customer.name)
  assert.ok(o.items.every((l) => l.name && l.lineTotal === l.qty * l.unitPrice))
  assert.equal(o.subtotal - o.discount + o.shipping, o.total)
})

test('products: stock status and facets', () => {
  const res = get('/products', { stock: 'out' }).body
  assert.ok(res.data.length > 0)
  assert.ok(res.data.every((p) => p.stock.onHand === 0 && p.stock.status === 'out'))
  const all = get('/products').body
  assert.equal(all.facets.stock.ok + all.facets.stock.low + all.facets.stock.out, all.facets.stock.all)
  const low = get('/inventory/low-stock', { limit: 50 }).body
  assert.ok(low.data.every((p) => p.stock.onHand <= p.stock.reorderPoint))
})
