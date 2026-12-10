/**
 * Status badges. Every status carries an icon and a text label, so meaning
 * never depends on colour alone.
 */
import { html } from '../lib/dom.js'

export const ORDER_STATUS = {
  pending: { label: 'Pending', icon: 'hourglass-split', tone: 'warning' },
  processing: { label: 'Processing', icon: 'box-seam', tone: 'info' },
  shipped: { label: 'Shipped', icon: 'truck', tone: 'primary' },
  delivered: { label: 'Delivered', icon: 'check-circle', tone: 'success' },
  cancelled: { label: 'Cancelled', icon: 'x-circle', tone: 'secondary' },
  refunded: { label: 'Refunded', icon: 'arrow-counterclockwise', tone: 'danger' },
}

export const STOCK_STATUS = {
  ok: { label: 'In stock', icon: 'check-circle', tone: 'success' },
  low: { label: 'Low stock', icon: 'arrow-down-circle', tone: 'warning' },
  critical: { label: 'Under a week left', icon: 'exclamation-triangle', tone: 'warning' },
  out: { label: 'Out of stock', icon: 'x-octagon', tone: 'danger' },
}

export const CHANNEL_ICONS = {
  web: 'globe2',
  app: 'phone',
  marketplace: 'shop',
  wholesale: 'building',
}

function badge({ label, icon, tone }) {
  return html`<span class="status-badge text-${tone}-emphasis bg-${tone}-subtle border border-${tone}-subtle"><i class="bi bi-${icon}" aria-hidden="true"></i>${label}</span>`
}

export const orderStatusBadge = (status) => badge(ORDER_STATUS[status] || { label: status, icon: 'circle', tone: 'secondary' })
export const stockStatusBadge = (status) => badge(STOCK_STATUS[status] || STOCK_STATUS.ok)

export const channelLabel = (channel) =>
  html`<span class="channel-label"><i class="bi bi-${CHANNEL_ICONS[channel.id] || 'dot'}" aria-hidden="true"></i>${channel.name}</span>`

/**
 * Change indicator for KPIs. `better` says which direction is good, so a
 * falling refund rate reads as positive. Arrow + sign + colour together.
 */
export function changeIndicator(change, better = 'up', formatted) {
  if (change === null || change === undefined || !Number.isFinite(change)) {
    return html`<span class="delta delta-flat"><i class="bi bi-dash" aria-hidden="true"></i>No prior data</span>`
  }
  if (Math.abs(change) < 0.0005) {
    return html`<span class="delta delta-flat"><i class="bi bi-dash" aria-hidden="true"></i>${formatted}</span>`
  }
  const up = change > 0
  const good = better === 'up' ? up : !up
  return html`<span class="delta ${good ? 'delta-good' : 'delta-bad'}"><i class="bi bi-arrow-${up ? 'up' : 'down'}-right" aria-hidden="true"></i>${formatted}<span class="visually-hidden">${good ? ' (improvement)' : ' (decline)'}</span></span>`
}
