/**
 * Bar-based components built on Bootstrap's progress markup.
 *
 * segmentedBar: one whole split into parts (sales by channel). Built on
 *   .progress-stacked, with a 2px gap between segments and a legend that
 *   repeats every value as text (colour is never the only cue).
 * meterList: ranked rows of name, value and a single-hue bar (top products,
 *   top cities, stock levels).
 */
import { html } from '../lib/dom.js'

export function segmentedBar(parts, { label, format, formatShare }) {
  const visible = parts.filter((p) => p.value > 0)
  return html`
    <div class="segmented" role="img" aria-label="${label}">
      <div class="progress-stacked segmented-bar">
        ${visible.map(
          (p) => html`
            <div class="progress" role="presentation" style="width:${(p.share * 100).toFixed(2)}%"
                 data-bs-toggle="tooltip" data-bs-title="${p.name}: ${format(p.value)} (${formatShare(p.share)})">
              <div class="progress-bar" style="background-color:var(--lf-series-${p.slot})"></div>
            </div>`,
        )}
      </div>
    </div>
    <ul class="legend-list list-unstyled mb-0">
      ${parts.map(
        (p) => html`
          <li>
            <span class="legend-swatch" style="background-color:var(--lf-series-${p.slot})" aria-hidden="true"></span>
            <span class="legend-name">${p.name}</span>
            <span class="legend-value">${format(p.value)}</span>
            <span class="legend-share">${formatShare(p.share)}</span>
          </li>`,
      )}
    </ul>`
}

/**
 * rows: [{ name, meta, value, ratio (0..1), href?, badge?, barClass? }]
 * With a badge, the badge and meta share a full-width line under the name.
 */
export function meterList(rows, { label, valueClass = '' } = {}) {
  return html`
    <ol class="meter-list list-unstyled mb-0" aria-label="${label}">
      ${rows.map(
        (r) => html`
          <li class="meter-row">
            <div class="meter-head">
              <div class="meter-name">
                ${r.href ? html`<a href="${r.href}">${r.name}</a>` : html`<span>${r.name}</span>`}
                ${r.meta && !r.badge ? html`<span class="meter-meta">${r.meta}</span>` : ''}
              </div>
              <div class="meter-value ${valueClass}">${r.value}</div>
            </div>
            ${r.badge ? html`<div class="meter-sub">${r.badge}<span>${r.meta || ''}</span></div>` : ''}
            <div class="progress meter-bar" role="presentation">
              <div class="progress-bar ${r.barClass || ''}" style="width:${Math.max(1.5, Math.min(100, r.ratio * 100)).toFixed(1)}%"></div>
            </div>
          </li>`,
      )}
    </ol>`
}

/** Enable Bootstrap tooltips inside a container (call after rendering). */
export function enableTooltips(root) {
  if (!window.bootstrap) return
  root.querySelectorAll('[data-bs-toggle="tooltip"]').forEach((el) => window.bootstrap.Tooltip.getOrCreateInstance(el))
}
