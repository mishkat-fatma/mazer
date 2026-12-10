/**
 * Vite plugin: serves the Leafline mock REST API from src/data/data.json.
 *
 * Mounted on both the dev server (`yarn dev`) and the preview server
 * (`yarn preview`), under /api. It reuses src/assets/js/api/routes.js, the
 * same handlers the browser runs in static mode, so both data sources always
 * return identical responses.
 *
 *   GET /api/orders?status=shipped&page=2   ->  200 application/json
 *   GET /api/orders/LF-00000                 ->  404 { error: { ... } }
 *
 * The JSON file is re-read whenever it changes on disk, so regenerating the
 * data (`yarn data`) is picked up without restarting Vite.
 */
import { readFileSync, statSync } from 'node:fs'
import { handle, routes } from '../src/assets/js/api/routes.js'

export default function mockApi({ dataFile, prefix = '/api', latency = [80, 260] } = {}) {
  let cache = null
  let cachedMtime = 0

  function load() {
    const { mtimeMs } = statSync(dataFile)
    if (!cache || mtimeMs !== cachedMtime) {
      cache = JSON.parse(readFileSync(dataFile, 'utf8'))
      cachedMtime = mtimeMs
    }
    return cache
  }

  function middleware(req, res) {
    const url = new URL(req.url || '/', 'http://localhost')
    const send = (status, body) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Data-Source', 'leafline-mock-api')
      const delay = latency[0] + Math.random() * (latency[1] - latency[0])
      setTimeout(() => res.end(JSON.stringify(body)), delay)
    }

    if (url.pathname === '/' || url.pathname === '') {
      // Index of available endpoints, useful when exploring in a browser
      return send(200, { endpoints: routes.map((r) => `${r.method} ${prefix}${r.path}`) })
    }

    try {
      const { status, body } = handle(load(), req.method || 'GET', url.pathname, Object.fromEntries(url.searchParams))
      send(status, body)
    } catch (err) {
      send(500, { error: { status: 500, message: 'Mock API failed to load data', details: String(err.message) } })
    }
  }

  return {
    name: 'leafline-mock-api',
    configureServer(server) {
      server.middlewares.use(prefix, middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(prefix, middleware)
    },
  }
}
