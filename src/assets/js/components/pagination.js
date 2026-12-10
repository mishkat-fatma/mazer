/**
 * Bootstrap pagination with first/last pages, ellipses and a window of
 * neighbours around the current page: « 1 … 4 5 [6] 7 8 … 42 »
 */
import { html } from '../lib/dom.js'

export function pageWindow(page, totalPages, neighbours = 1) {
  const pages = new Set([1, totalPages])
  for (let p = page - neighbours; p <= page + neighbours; p++) if (p >= 1 && p <= totalPages) pages.add(p)
  const sorted = [...pages].sort((a, b) => a - b)
  const out = []
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push('…')
    out.push(p)
  })
  return out
}

export function pagination({ page, totalPages }, { label = 'Pagination' } = {}) {
  if (totalPages <= 1) return ''
  const item = (p, text, { disabled = false, active = false, aria } = {}) => html`
    <li class="page-item ${disabled ? 'disabled' : ''} ${active ? 'active' : ''}">
      ${disabled || active
        ? html`<span class="page-link" ${active ? html`aria-current="page"` : ''}>${text}</span>`
        : html`<button type="button" class="page-link" data-page="${p}" aria-label="${aria || `Page ${p}`}">${text}</button>`}
    </li>`
  return html`
    <nav aria-label="${label}">
      <ul class="pagination pagination-primary mb-0">
        ${item(page - 1, html`<i class="bi bi-chevron-left" aria-hidden="true"></i>`, { disabled: page <= 1, aria: 'Previous page' })}
        ${pageWindow(page, totalPages).map((p) =>
          p === '…' ? html`<li class="page-item disabled d-none d-sm-block"><span class="page-link">…</span></li>` : item(p, p, { active: p === page }),
        )}
        ${item(page + 1, html`<i class="bi bi-chevron-right" aria-hidden="true"></i>`, { disabled: page >= totalPages, aria: 'Next page' })}
      </ul>
    </nav>`
}
