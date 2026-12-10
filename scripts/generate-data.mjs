#!/usr/bin/env node
/**
 * Generates src/data/data.json for the Leafline Tea Co. admin.
 *
 * The output is deterministic: a seeded PRNG drives every random choice, so
 * running this script twice produces byte-identical JSON. Change SEED or
 * AS_OF to get a different (but still reproducible) store.
 *
 *   node scripts/generate-data.mjs            # write src/data/data.json
 *   node scripts/generate-data.mjs --stdout   # print instead of writing
 *
 * Shape of the output (see README "Data model" for field-level detail):
 *   meta        store name, currency, locale, the "as of" date
 *   user        the signed-in admin shown in the top bar
 *   channels    sales channels (website, app, marketplaces, wholesale)
 *   categories  product categories
 *   products    catalogue with price, cost, stock and reorder point
 *   customers   every customer referenced by an order in `orders`
 *   orders      every order placed in the last 365 days, with line items
 *   dailySales  one row per day for the last 730 days (pre-aggregated, so
 *               365-day ranges can be compared with the year before)
 *   activity    recent store events for the dashboard feed
 *
 * dailySales for the most recent 365 days is aggregated from the exact same
 * orders that are written to `orders`, so totals always reconcile.
 */
import { writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, '../src/data/data.json')

const SEED = 20261210
const AS_OF = '2026-12-10' // last day with data, in store time (IST)
const HISTORY_DAYS = 730 // dailySales window
const ORDER_DAYS = 365 // detailed orders window

// ---------------------------------------------------------------------------
// Seeded randomness
// ---------------------------------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = mulberry32(SEED)
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min
const pick = (arr) => arr[Math.floor(rand() * arr.length)]
function weighted(items, weightOf = (x) => x.weight) {
  const total = items.reduce((s, x) => s + weightOf(x), 0)
  let r = rand() * total
  for (const item of items) {
    r -= weightOf(item)
    if (r <= 0) return item
  }
  return items[items.length - 1]
}
function poisson(lambda) {
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rand()
  } while (p > L)
  return k - 1
}

// ---------------------------------------------------------------------------
// Date helpers (all dates are calendar days in IST, handled as UTC midnights
// so that no local timezone can shift them)
// ---------------------------------------------------------------------------
const DAY = 86400000
const toUTC = (ymd) => Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10))
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10)
const addDays = (d, n) => ymd(toUTC(d) + n * DAY)
const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / DAY)
const pad = (n) => String(n).padStart(2, '0')

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------
const channels = [
  { id: 'web', name: 'Website', weight: 46 },
  { id: 'app', name: 'Mobile app', weight: 27 },
  { id: 'marketplace', name: 'Marketplaces', weight: 23 },
  { id: 'wholesale', name: 'Wholesale', weight: 4 },
]

const categories = [
  { id: 'black', name: 'Black tea' },
  { id: 'green', name: 'Green tea' },
  { id: 'oolong-white', name: 'Oolong & white' },
  { id: 'chai', name: 'Chai blends' },
  { id: 'herbal', name: 'Herbal infusions' },
  { id: 'teaware', name: 'Teaware' },
  { id: 'gifts', name: 'Gift sets' },
]

// [id, sku, name, category, origin, pack, price, cost, stock, reorderPoint, popularity, rating]
const productRows = [
  ['P-1001', 'DAR-FF-100', 'Darjeeling First Flush', 'black', 'Darjeeling, West Bengal', '100 g', 899, 410, 46, 30, 9, 4.7],
  ['P-1002', 'DAR-SF-100', 'Darjeeling Second Flush Muscatel', 'black', 'Darjeeling, West Bengal', '100 g', 949, 440, 18, 30, 7, 4.8],
  ['P-1003', 'ASM-GT-250', 'Assam Orthodox Gold Tips', 'black', 'Dibrugarh, Assam', '250 g', 749, 300, 84, 40, 10, 4.6],
  ['P-1004', 'ASM-CTC-500', 'Assam CTC Breakfast', 'black', 'Jorhat, Assam', '500 g', 399, 150, 212, 80, 16, 4.5],
  ['P-1005', 'NIL-FR-100', 'Nilgiri Frost Tea', 'black', 'Coonoor, Tamil Nadu', '100 g', 649, 270, 37, 25, 5, 4.4],
  ['P-1006', 'KNG-GR-100', 'Kangra Green', 'green', 'Palampur, Himachal Pradesh', '100 g', 549, 220, 61, 30, 6, 4.3],
  ['P-1007', 'HIM-SEN-100', 'Himalayan Green Sencha', 'green', 'Ilam Valley', '100 g', 599, 250, 3, 25, 6, 4.4],
  ['P-1008', 'JAS-PRL-50', 'Jasmine Dragon Pearls', 'green', 'Fujian', '50 g', 799, 360, 28, 20, 4, 4.6],
  ['P-1009', 'DAR-WM-50', 'Darjeeling White Moonlight', 'oolong-white', 'Darjeeling, West Bengal', '50 g', 1149, 560, 14, 15, 3, 4.9],
  ['P-1010', 'SLV-NDL-50', 'Silver Needle White', 'oolong-white', 'Nilgiris, Tamil Nadu', '50 g', 1299, 640, 0, 12, 2, 4.8],
  ['P-1011', 'DAR-OOL-100', 'Darjeeling Oolong', 'oolong-white', 'Kurseong, West Bengal', '100 g', 999, 470, 33, 20, 4, 4.6],
  ['P-1012', 'CHI-MAS-250', 'Masala Chai Classic', 'chai', 'House blend', '250 g', 449, 170, 158, 60, 18, 4.7],
  ['P-1013', 'CHI-ELC-250', 'Elaichi Chai', 'chai', 'House blend', '250 g', 459, 175, 21, 60, 12, 4.6],
  ['P-1014', 'CHI-GTU-250', 'Ginger Tulsi Chai', 'chai', 'House blend', '250 g', 429, 165, 97, 50, 11, 4.5],
  ['P-1015', 'KAH-KSH-100', 'Kashmiri Kahwa', 'chai', 'Srinagar, Jammu & Kashmir', '100 g', 499, 210, 44, 30, 8, 4.7],
  ['P-1016', 'HRB-CHL-50', 'Chamomile Lavender', 'herbal', 'House blend', '50 g', 549, 230, 39, 20, 5, 4.4],
  ['P-1017', 'HRB-HIB-75', 'Hibiscus Rose', 'herbal', 'House blend', '75 g', 479, 190, 25, 20, 5, 4.3],
  ['P-1018', 'HRB-LMN-75', 'Lemongrass Mint', 'herbal', 'House blend', '75 g', 399, 150, 72, 25, 6, 4.2],
  ['P-1019', 'HRB-BPF-50', 'Butterfly Pea Flower', 'herbal', 'Kerala', '50 g', 529, 220, 0, 15, 3, 4.5],
  ['P-1020', 'HRB-TUR-100', 'Turmeric Ginger Wellness', 'herbal', 'House blend', '100 g', 449, 180, 66, 25, 5, 4.4],
  ['P-1021', 'TWR-GLS-600', 'Glass Teapot with Infuser', 'teaware', '600 ml', '1 unit', 1499, 700, 23, 10, 3, 4.6],
  ['P-1022', 'TWR-INF-01', 'Steel Mesh Infuser', 'teaware', 'Stainless steel', '1 unit', 349, 120, 140, 40, 7, 4.3],
  ['P-1023', 'TWR-KUL-6', 'Terracotta Kulhad Set', 'teaware', 'Set of 6', '6 cups', 699, 280, 11, 15, 3, 4.5],
  ['P-1024', 'GFT-DAR-BOX', 'Darjeeling Discovery Box', 'gifts', '4 x 50 g', '1 box', 1999, 900, 31, 15, 3, 4.8],
  ['P-1025', 'GFT-CHI-HMP', "Chai Lover's Hamper", 'gifts', 'Tea, kulhads, infuser', '1 hamper', 2499, 1150, 19, 12, 2, 4.9],
]
const products = productRows.map(
  ([id, sku, name, category, origin, pack, price, cost, stock, reorderPoint, popularity, rating]) => ({
    id, sku, name, category, origin, pack, price, cost, stock, reorderPoint, popularity, rating,
  }),
)

const cities = [
  ['Bengaluru', 'Karnataka', 16], ['Mumbai', 'Maharashtra', 15], ['Delhi', 'Delhi', 14],
  ['Pune', 'Maharashtra', 9], ['Hyderabad', 'Telangana', 9], ['Chennai', 'Tamil Nadu', 8],
  ['Kolkata', 'West Bengal', 8], ['Gurugram', 'Haryana', 5], ['Ahmedabad', 'Gujarat', 4],
  ['Jaipur', 'Rajasthan', 3], ['Kochi', 'Kerala', 3], ['Lucknow', 'Uttar Pradesh', 2],
  ['Chandigarh', 'Chandigarh', 2], ['Indore', 'Madhya Pradesh', 2], ['Guwahati', 'Assam', 2],
  ['Bhubaneswar', 'Odisha', 1],
].map(([name, state, weight]) => ({ name, state, weight }))

const firstNames = [
  'Aarav', 'Aditi', 'Akash', 'Ananya', 'Arjun', 'Diya', 'Farhan', 'Gauri', 'Harsh', 'Ishita',
  'Kabir', 'Kavya', 'Meera', 'Mohit', 'Nandini', 'Neha', 'Nikhil', 'Pooja', 'Pranav', 'Priya',
  'Rahul', 'Ritika', 'Rohan', 'Sana', 'Shreya', 'Siddharth', 'Sneha', 'Tanvi', 'Varun', 'Zoya',
  'Aisha', 'Dev', 'Ira', 'Kunal', 'Lakshmi', 'Manav', 'Nisha', 'Omkar', 'Parth', 'Rhea',
  'Samir', 'Tara', 'Uday', 'Vikram', 'Yash', 'Anjali', 'Bhavya', 'Chetan', 'Divya', 'Esha',
]
const lastNames = [
  'Sharma', 'Iyer', 'Banerjee', 'Reddy', 'Khan', 'Patel', 'Nair', 'Menon', 'Gupta', 'Das',
  'Singh', 'Mukherjee', 'Rao', 'Kulkarni', 'Joshi', 'Chatterjee', 'Pillai', 'Ahmed', 'Bose', 'Mehta',
  'Shetty', 'Sen', 'Kapoor', 'Desai', 'Verma', 'Hussain', 'Bhat', 'Ghosh', 'Agarwal', 'Fernandes',
]
const businessNames = [
  'Chai Point Cafe', 'The Brew Room', 'Kettle & Co. Cafe', 'Second Cup Bistro', 'Leaf Lounge',
  'Monsoon Cafe', 'Hill Station Bakery', 'Teapot Corner', 'Courtyard Cafe', 'Aroma House',
]

const payments = {
  retail: [
    { id: 'UPI', weight: 52 },
    { id: 'Card', weight: 22 },
    { id: 'Cash on delivery', weight: 18 },
    { id: 'Netbanking', weight: 8 },
  ],
  wholesale: [{ id: 'Bank transfer', weight: 1 }],
}

// Festival peaks (gifting season) and their multipliers
const festivals = [
  { date: '2025-10-20', name: 'Diwali' },
  { date: '2026-11-08', name: 'Diwali' },
  { date: '2025-03-14', name: 'Holi' },
  { date: '2026-03-04', name: 'Holi' },
]
const monthFactor = [1.12, 1.0, 0.95, 0.85, 0.78, 0.8, 0.88, 0.92, 0.98, 1.12, 1.22, 1.18]

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
const startDay = addDays(AS_OF, -(HISTORY_DAYS - 1))
const orderStart = addDays(AS_OF, -(ORDER_DAYS - 1))

const customers = []
let nextCustomer = 1001
function newCustomer(day, isBusiness) {
  const city = weighted(cities)
  let name
  let email
  if (isBusiness) {
    name = `${pick(businessNames)}, ${city.name}`
    email = `orders@${name.split(',')[0].toLowerCase().replace(/[^a-z]+/g, '')}.example.com`
  } else {
    const first = pick(firstNames)
    const last = pick(lastNames)
    name = `${first} ${last}`
    email = `${first}.${last}${randInt(1, 99)}@example.com`.toLowerCase()
  }
  const c = {
    id: `C-${nextCustomer++}`,
    name,
    email,
    city: city.name,
    state: city.state,
    type: isBusiness ? 'business' : 'consumer',
    joinedAt: day,
  }
  customers.push(c)
  return c
}

function demandFor(day, t) {
  const date = new Date(toUTC(day))
  const dow = date.getUTCDay()
  const growth = 2.4 + 3.4 * t // orders per day trend, ~2.4 to ~5.8
  const weekday = [1.25, 0.9, 0.95, 0.97, 1.0, 1.08, 1.3][dow]
  let fest = 1
  for (const f of festivals) {
    const d = daysBetween(day, f.date) // days until the festival
    if (d >= 0 && d <= 12) fest = Math.max(fest, 1 + 0.9 * (1 - d / 12) + 0.25)
    if (d < 0 && d >= -2) fest = Math.max(fest, 0.8)
  }
  return growth * weekday * monthFactor[date.getUTCMonth()] * fest
}

function statusFor(ageDays, channel) {
  if (ageDays <= 0) return weighted([{ s: 'pending', w: 55 }, { s: 'processing', w: 45 }], (x) => x.w).s
  if (ageDays <= 1) return weighted([{ s: 'pending', w: 10 }, { s: 'processing', w: 55 }, { s: 'shipped', w: 35 }], (x) => x.w).s
  if (ageDays <= 4) return weighted([{ s: 'processing', w: 10 }, { s: 'shipped', w: 70 }, { s: 'delivered', w: 18 }, { s: 'cancelled', w: 2 }], (x) => x.w).s
  if (ageDays <= 8) return weighted([{ s: 'shipped', w: 22 }, { s: 'delivered', w: 74 }, { s: 'cancelled', w: 2 }, { s: 'refunded', w: 2 }], (x) => x.w).s
  const refundW = channel === 'marketplace' ? 4.5 : 2.2
  return weighted([{ s: 'delivered', w: 100 - refundW - 2.5 }, { s: 'cancelled', w: 2.5 }, { s: 'refunded', w: refundW }], (x) => x.w).s
}

function lineItemsFor(channel, day) {
  const isWholesale = channel === 'wholesale'
  const lines = isWholesale ? randInt(2, 3) : weighted([{ n: 1, w: 48 }, { n: 2, w: 32 }, { n: 3, w: 14 }, { n: 4, w: 6 }], (x) => x.w).n
  const month = +day.slice(5, 7)
  const festive = month === 10 || month === 11
  const chosen = new Map()
  for (let i = 0; i < lines; i++) {
    const p = weighted(products, (x) => {
      let w = x.popularity
      if (isWholesale && (x.category === 'gifts' || x.category === 'teaware')) w *= 0.1
      if (festive && x.category === 'gifts') w *= 4
      if (month >= 4 && month <= 6 && x.category === 'herbal') w *= 1.6
      return w
    })
    const qty = isWholesale ? randInt(3, 10) : weighted([{ q: 1, w: 70 }, { q: 2, w: 24 }, { q: 3, w: 6 }], (x) => x.w).q
    chosen.set(p.id, (chosen.get(p.id) || 0) + qty)
  }
  return [...chosen.entries()].map(([productId, qty]) => {
    const p = products.find((x) => x.id === productId)
    // Wholesale gets a 22% trade discount baked into the unit price
    const unitPrice = isWholesale ? Math.round(p.price * 0.78) : p.price
    return { productId, qty, unitPrice }
  })
}

const allOrders = []
let nextOrder = 20001
const totalDays = HISTORY_DAYS
for (let i = 0; i < totalDays; i++) {
  const day = addDays(startDay, i)
  const ageDays = daysBetween(day, AS_OF)
  const count = poisson(demandFor(day, i / (totalDays - 1)))
  const times = Array.from({ length: count }, () => {
    // Most orders land between 8am and 11pm IST, with an evening bump
    const hour = weighted(
      Array.from({ length: 24 }, (_, h) => ({ h, w: h < 7 ? 0.3 : h < 12 ? 3 : h < 18 ? 4 : h < 23 ? 6 : 1.5 })),
      (x) => x.w,
    ).h
    return hour * 60 + randInt(0, 59)
  }).sort((a, b) => a - b)

  for (const minutes of times) {
    const channel = weighted(channels).id
    const isWholesale = channel === 'wholesale'
    // Reuse an existing customer (repeat purchase) or create a new one
    const pool = customers.filter((c) => (c.type === 'business') === isWholesale)
    const repeatChance = isWholesale ? 0.85 : 0.6
    const customer = pool.length > 8 && rand() < repeatChance ? pick(pool) : newCustomer(day, isWholesale)

    const items = lineItemsFor(channel, day)
    const subtotal = items.reduce((s, x) => s + x.qty * x.unitPrice, 0)
    const discount = !isWholesale && rand() < 0.18 ? Math.round(subtotal * 0.1) : 0
    const shipping = isWholesale || subtotal - discount >= 999 ? 0 : 79
    const total = subtotal - discount + shipping
    const status = statusFor(ageDays, channel)

    allOrders.push({
      id: `LF-${nextOrder++}`,
      placedAt: `${day}T${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}:00+05:30`,
      customerId: customer.id,
      channel,
      status,
      payment: weighted(isWholesale ? payments.wholesale : payments.retail).id,
      items,
      subtotal,
      discount,
      shipping,
      total,
    })
  }
}

// ---------------------------------------------------------------------------
// Aggregates
// ---------------------------------------------------------------------------
const REVENUE_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered'])
const dailyMap = new Map()
for (let i = 0; i < HISTORY_DAYS; i++) {
  const date = addDays(startDay, i)
  dailyMap.set(date, {
    date,
    orders: 0,
    revenue: 0,
    refunds: 0,
    cancelled: 0,
    units: 0,
    byChannel: Object.fromEntries(channels.map((c) => [c.id, 0])),
  })
}
for (const o of allOrders) {
  const row = dailyMap.get(o.placedAt.slice(0, 10))
  row.orders += 1
  if (o.status === 'refunded') row.refunds += 1
  if (o.status === 'cancelled') row.cancelled += 1
  if (REVENUE_STATUSES.has(o.status)) {
    row.revenue += o.total
    row.byChannel[o.channel] += o.total
    row.units += o.items.reduce((s, x) => s + x.qty, 0)
  }
}
const dailySales = [...dailyMap.values()]

const orders = allOrders.filter((o) => o.placedAt.slice(0, 10) >= orderStart).reverse()

// Customer stats across the full simulated history (lifetime figures)
const custStats = new Map()
for (const o of allOrders) {
  const s = custStats.get(o.customerId) || { orders: 0, spent: 0, last: '' }
  s.orders += 1
  if (REVENUE_STATUSES.has(o.status)) s.spent += o.total
  if (o.placedAt > s.last) s.last = o.placedAt
  custStats.set(o.customerId, s)
}
const referenced = new Set(orders.map((o) => o.customerId))
const outCustomers = customers
  .filter((c) => referenced.has(c.id))
  .map((c) => {
    const s = custStats.get(c.id)
    return { ...c, ordersCount: s.orders, lifetimeValue: s.spent, lastOrderAt: s.last }
  })

// Activity feed: a balanced mix of recent order, fulfilment and inventory
// events (capped per type so new orders don't crowd everything else out)
const caps = { order: 5, shipped: 4, refund: 3, cancelled: 2 }
const used = { order: 0, shipped: 0, refund: 0, cancelled: 0 }
const activity = []
for (const o of orders.slice(0, 120)) {
  const c = customers.find((x) => x.id === o.customerId)
  let event = null
  if (o.status === 'pending' || o.status === 'processing') {
    event = { type: 'order', at: o.placedAt, orderId: o.id, text: `${c.name} placed ${o.id}`, amount: o.total }
  } else if (o.status === 'shipped') {
    event = { type: 'shipped', at: shiftHours(o.placedAt, 20), orderId: o.id, text: `${o.id} shipped to ${c.city}` }
  } else if (o.status === 'refunded') {
    event = { type: 'refund', at: shiftHours(o.placedAt, 50), orderId: o.id, text: `Refund issued for ${o.id}`, amount: o.total }
  } else if (o.status === 'cancelled') {
    event = { type: 'cancelled', at: shiftHours(o.placedAt, 3), orderId: o.id, text: `${c.name} cancelled ${o.id}` }
  }
  if (event && used[event.type] < caps[event.type]) {
    used[event.type]++
    activity.push(event)
  }
}
for (const p of products.filter((x) => x.stock === 0)) {
  activity.push({ type: 'stockout', at: `${addDays(AS_OF, -1)}T09:15:00+05:30`, productId: p.id, text: `${p.name} sold out` })
}
activity.push({ type: 'restock', at: `${addDays(AS_OF, -2)}T11:40:00+05:30`, productId: 'P-1004', text: 'Restocked Assam CTC Breakfast (+120 units)' })
activity.sort((a, b) => (a.at < b.at ? 1 : -1))

function shiftHours(iso, h) {
  const base = Date.parse(iso) + h * 3600000
  const capped = Math.min(base, Date.parse(`${AS_OF}T23:00:00+05:30`))
  // Re-express in IST
  const ist = new Date(capped + 5.5 * 3600000).toISOString().slice(0, 19)
  return `${ist}+05:30`
}

// ---------------------------------------------------------------------------
// Output: pretty at the top level, one record per line inside big arrays so
// the file stays readable and diff-friendly without ballooning in size.
// ---------------------------------------------------------------------------
const data = {
  meta: {
    store: 'Leafline Tea Co.',
    currency: 'INR',
    locale: 'en-IN',
    timezone: 'Asia/Kolkata',
    asOf: AS_OF,
    generatedBy: 'scripts/generate-data.mjs',
    seed: SEED,
    notes: 'Fictional store. All names, emails and figures are generated.',
  },
  user: { name: 'Ananya Rao', role: 'Store manager', email: 'ananya@leafline.example.com', initials: 'AR' },
  channels: channels.map(({ id, name }) => ({ id, name })),
  categories,
  products: products.map(({ popularity, ...p }) => p),
  customers: outCustomers,
  orders,
  dailySales,
  activity: activity.slice(0, 20),
}

function serialize(obj) {
  const parts = Object.entries(obj).map(([key, value]) => {
    if (Array.isArray(value)) {
      const rows = value.map((v) => '    ' + JSON.stringify(v)).join(',\n')
      return `  ${JSON.stringify(key)}: [\n${rows}\n  ]`
    }
    return `  ${JSON.stringify(key)}: ${JSON.stringify(value, null, 2).replace(/\n/g, '\n  ')}`
  })
  return `{\n${parts.join(',\n')}\n}\n`
}

const json = serialize(data)
if (process.argv.includes('--stdout')) {
  process.stdout.write(json)
} else {
  writeFileSync(OUT, json)
  const kb = (Buffer.byteLength(json) / 1024).toFixed(0)
  console.log(
    `Wrote ${OUT} (${kb} KB): ${orders.length} orders, ${outCustomers.length} customers, ` +
      `${products.length} products, ${dailySales.length} days of sales`,
  )
}
