/**
 * Formatting helpers. Everything goes through Intl so numbers follow the
 * Indian system (1,00,000 and lakh/crore abbreviations) and dates are shown
 * in store time (IST) regardless of the viewer's timezone.
 */
const LOCALE = 'en-IN'
const TIME_ZONE = 'Asia/Kolkata'

const inr = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const inrCompact = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 })
const dateFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE })
const shortDateFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', timeZone: TIME_ZONE })
const dateTimeFmt = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: TIME_ZONE,
})
const relativeFmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** 'YYYY-MM-DD' calendar days are anchored at IST noon so no zone can shift them. */
const asDate = (value) => (typeof value === 'string' && value.length === 10 ? new Date(`${value}T12:00:00+05:30`) : new Date(value))

export const fmt = {
  currency: (v) => inr.format(v),
  currencyCompact: (v) => inrCompact.format(v),
  number: (v) => integer.format(v),
  decimal: (v) => decimal.format(v),
  percent: (v, digits = 1) =>
    new Intl.NumberFormat(LOCALE, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v),
  /** Signed percentage change, e.g. +12.4% or -3.0%. Null means "no prior data". */
  change: (v) => {
    if (v === null || v === undefined || !Number.isFinite(v)) return 'n/a'
    const s = new Intl.NumberFormat(LOCALE, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' })
    return s.format(v)
  },
  date: (v) => dateFmt.format(asDate(v)),
  shortDate: (v) => shortDateFmt.format(asDate(v)),
  dateTime: (v) => dateTimeFmt.format(asDate(v)),
  /** Relative time against a reference instant (the dataset's "now"). */
  relative: (v, now) => {
    const diff = (asDate(v).getTime() - asDate(now).getTime()) / 1000
    const abs = Math.abs(diff)
    if (abs < 60) return 'just now'
    if (abs < 3600) return relativeFmt.format(Math.round(diff / 60), 'minute')
    if (abs < 86400) return relativeFmt.format(Math.round(diff / 3600), 'hour')
    return relativeFmt.format(Math.round(diff / 86400), 'day')
  },
  /** Format a KPI value by its declared type. */
  byType: (v, type, { compact = false } = {}) => {
    if (type === 'currency') return compact ? inrCompact.format(v) : inr.format(v)
    if (type === 'percent') return new Intl.NumberFormat(LOCALE, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v)
    return integer.format(v)
  },
}

/** The dataset is a snapshot; "now" is the end of its last day in store time. */
export const snapshotNow = (asOf) => `${asOf}T23:59:00+05:30`

export const RANGE_LABELS = {
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  '12m': 'Last 12 months',
  all: 'All time',
}

export const PREVIOUS_LABELS = {
  '7d': 'previous 7 days',
  '30d': 'previous 30 days',
  '90d': 'previous 90 days',
  '12m': 'previous 12 months',
}
