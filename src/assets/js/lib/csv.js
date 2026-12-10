/**
 * Build and download a CSV file in the browser.
 *   downloadCsv('orders.csv', [{ id: 'LF-1', total: 450 }], [{ key: 'id', label: 'Order' }, ...])
 */
const cell = (v) => {
  const s = String(v ?? '')
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows, columns) {
  const head = columns.map((c) => cell(c.label)).join(',')
  const body = rows.map((r) => columns.map((c) => cell(typeof c.value === 'function' ? c.value(r) : r[c.key])).join(','))
  return [head, ...body].join('\r\n')
}

export function downloadCsv(filename, rows, columns) {
  // BOM so Excel opens UTF-8 (the rupee sign, names) correctly
  const blob = new Blob(['﻿' + toCsv(rows, columns)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
