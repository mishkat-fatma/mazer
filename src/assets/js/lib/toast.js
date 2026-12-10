/**
 * Bootstrap 5 toasts created on demand.
 *   toast('Exported 128 orders', { variant: 'success' })
 */
import { html } from './dom.js'

const ICONS = { success: 'check-circle-fill', danger: 'exclamation-octagon-fill', info: 'info-circle-fill', warning: 'exclamation-triangle-fill' }

export function toast(message, { variant = 'info', delay = 4000 } = {}) {
  const region = document.querySelector('[data-toast-region]')
  if (!region || !window.bootstrap) return
  const el = document.createElement('div')
  el.className = 'toast align-items-center border-0 shadow-sm'
  el.setAttribute('role', variant === 'danger' ? 'alert' : 'status')
  el.innerHTML = String(html`
    <div class="d-flex align-items-center gap-2 px-3 py-2">
      <i class="bi bi-${ICONS[variant] || ICONS.info} text-${variant}" aria-hidden="true"></i>
      <div class="toast-body p-0 flex-grow-1">${message}</div>
      <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>`)
  region.append(el)
  el.addEventListener('hidden.bs.toast', () => el.remove())
  window.bootstrap.Toast.getOrCreateInstance(el, { delay }).show()
}
