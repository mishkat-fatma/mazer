/**
 * The one place the UI gets data from.
 *
 *   import { api } from '../api/client.js'
 *   const { data, pagination } = await api.get('/orders', { status: 'shipped', page: 2 })
 *
 * Components never know whether the answer came from data.json or from an
 * HTTP endpoint: both paths return the same JSON body or throw an ApiError.
 */
import { config } from './config.js'
import { handle } from './routes.js'

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const jitter = ([min, max]) => min + Math.random() * (max - min)

/** Drop empty values so URLs stay clean and handlers see real defaults. */
function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  )
}

function injectedFault(path) {
  const hit = config.mockError.find((needle) => path.includes(needle))
  if (hit) {
    return new ApiError(503, `Simulated outage for ${path}`, { reason: `mockError=${hit}` })
  }
  return null
}

// ---------------------------------------------------------------------------
// Static source: data.json + in-browser handlers
// ---------------------------------------------------------------------------
let datasetPromise = null
function loadDataset() {
  if (!datasetPromise) {
    datasetPromise = fetch(config.dataUrl, { headers: { Accept: 'application/json' } })
      .then((res) => {
        if (!res.ok) throw new ApiError(res.status, `Could not load ${config.dataUrl} (${res.status})`)
        return res.json()
      })
      .catch((err) => {
        datasetPromise = null // allow a retry after a failed load
        throw err instanceof ApiError ? err : new ApiError(0, `Could not load ${config.dataUrl}`, err.message)
      })
  }
  return datasetPromise
}

async function staticRequest(path, params) {
  const [db] = await Promise.all([loadDataset(), sleep(config.mockDelay || jitter(config.latency))])
  const { status, body } = handle(db, 'GET', path, params)
  if (status >= 400) throw new ApiError(status, body.error.message, body.error.details)
  return body
}

// ---------------------------------------------------------------------------
// HTTP source: fetch against VITE_API_BASE_URL
// ---------------------------------------------------------------------------
async function httpRequest(path, params, signal) {
  const qs = new URLSearchParams(params).toString()
  const url = `${config.baseUrl}${path}${qs ? `?${qs}` : ''}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), config.timeout)
  signal?.addEventListener('abort', () => controller.abort(signal.reason), { once: true })
  if (config.mockDelay) await sleep(config.mockDelay)

  let res
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal })
  } catch (err) {
    if (err?.name === 'AbortError' && signal?.aborted) throw err
    const timedOut = controller.signal.reason?.name === 'TimeoutError'
    throw new ApiError(0, timedOut ? `Request to ${path} timed out` : `Network error calling ${path}`, err?.message)
  } finally {
    clearTimeout(timer)
  }

  const isJson = (res.headers.get('content-type') || '').includes('application/json')
  const body = isJson ? await res.json() : null
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.message || `${res.status} ${res.statusText}`, body?.error?.details)
  }
  if (!isJson) throw new ApiError(res.status, `Expected JSON from ${path}`)
  return body
}

// ---------------------------------------------------------------------------
// Public client
// ---------------------------------------------------------------------------
async function get(path, params = {}, { signal } = {}) {
  const clean = cleanParams(params)
  const fault = injectedFault(path)
  if (fault) {
    await sleep(config.mockDelay || jitter(config.latency))
    throw fault
  }
  const body = config.source === 'http' ? await httpRequest(path, clean, signal) : await staticRequest(path, clean)
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  return body
}

export const api = { get, source: () => config.source }

/** True for errors caused by a superseded request we cancelled on purpose. */
export const isAbort = (err) => err?.name === 'AbortError'
