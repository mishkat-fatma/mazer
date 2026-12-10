# Leafline Admin: a customized Mazer dashboard

A store admin for **Leafline Tea Co.**, a fictional Indian direct-to-consumer tea brand, built by adapting the open-source [Mazer](https://github.com/zuramai/mazer) Bootstrap 5 admin template (v2.3.1, MIT).

**Live demo:** https://mishkat-fatma.github.io/mazer/ (served from the `gh-pages` branch, using the static `data.json` source)

Every number on the Overview, Orders and Products pages comes from data: either a sample `data.json` queried in the browser, or a set of REST endpoints served by a Vite mock API. You can switch between the two from the top bar without changing any UI code.

![Store overview, light theme](docs/screenshots/overview-light.png)

| Dark theme, 12-month view | Order detail drawer |
| --- | --- |
| ![Overview in dark mode](docs/screenshots/overview-dark.png) | ![Orders page with the detail drawer open](docs/screenshots/orders-drawer.png) |

| Products | Per-widget error state (`?mockError=channels`) | Mobile |
| --- | --- | --- |
| ![Products grid](docs/screenshots/products.png) | ![A failed widget with a retry button](docs/screenshots/error-state.png) | ![Orders on a phone](docs/screenshots/mobile-orders.png) |

---

## Contents

1. [Quick start](#quick-start)
2. [What I changed](#what-i-changed)
3. [Pages and features](#pages-and-features)
4. [How the data binding works](#how-the-data-binding-works)
5. [API reference](#api-reference)
6. [Data model (`data.json`)](#data-model-datajson)
7. [Theming](#theming)
8. [Responsiveness and accessibility](#responsiveness-and-accessibility)
9. [Project structure](#project-structure)
10. [Testing](#testing)
11. [Decisions and trade-offs](#decisions-and-trade-offs)
12. [Credits and license](#credits-and-license)

---

## Quick start

Requirements: Node 18 or newer (tested on Node 22) and Yarn 1.

```bash
git clone https://github.com/mishkat-fatma/mazer.git leafline-admin
cd leafline-admin
yarn install          # uses the committed yarn.lock

yarn dev              # dev server with hot reload and the mock API at /api
yarn build            # production build into dist/
yarn preview          # serve dist/ (the mock API is mounted here too)
yarn test             # unit tests for the API handlers
yarn data             # regenerate src/data/data.json (deterministic)
```

Open `http://localhost:5173/index.html` after `yarn dev`.

**Deployment:** the live demo is the contents of `dist/` on the `gh-pages` branch, served by GitHub Pages (*Settings > Pages > Deploy from a branch > gh-pages*). `.github/workflows/deploy-pages.yml` rebuilds and republishes it on every push to `main` once Actions are enabled for the repository. Pages has no server, so the demo uses the static `data.json` source; the REST source needs `yarn dev` or `yarn preview`.

> **npm users:** upstream Mazer pins `vite@5.0.2` alongside `vite-plugin-static-copy@0.13`, whose peer range stops at Vite 4, so a plain `npm install` fails with `ERESOLVE`. Use Yarn (the repo ships a Yarn lockfile) or `npm install --legacy-peer-deps`.

Optional configuration lives in `.env` (see [`.env.example`](.env.example)):

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_SOURCE` | `static` | `static` reads `data.json` in the browser, `http` calls the REST API |
| `VITE_API_BASE_URL` | `api` | Base URL for `http` mode; point it at a real backend in production |
| `VITE_DATA_URL` | `data/data.json` | Where the static source loads the dataset from |

---

## What I changed

The brief was to adapt an existing codebase rather than start from scratch, so the work is layered on top of Mazer's own build, layouts and SCSS instead of replacing them. The original UI-kit pages still work and pick up the new theme automatically.

| Area | Change | Main files |
| --- | --- | --- |
| Data | Seeded generator for two years of store activity; `data.json` with orders, customers, products, daily sales and activity | `scripts/generate-data.mjs`, `src/data/data.json` |
| API | 13 GET endpoints implemented once as pure functions, used by both the browser and a Vite middleware | `src/assets/js/api/*`, `mock-api/vite-plugin-mock-api.js` |
| Theme | Brand layer that overrides Mazer's `!default` variables; new palette, Anek Latin type, retinted dark theme, logo and favicon | `src/assets/scss/_brand.scss`, `themes/dark/*`, `_fonts.scss` |
| Layout | New store layout with a top bar (order search, data source switch, activity, user menu); sidebar regrouped with live badges | `src/layouts/store.html`, `src/partials/topbar.html`, `src/sidebar-items.json` |
| Pages | Overview rebuilt; Orders and Products added | `src/index.html`, `src/orders.html`, `src/products.html`, `src/assets/js/pages/*` |
| Components | Widget lifecycle, KPI strip, sparkline, trend chart, segmented bar, meter list, status badges, pagination | `src/assets/js/components/*`, `src/assets/scss/pages/store.scss` |
| Build | Mock API plugin registered, `data.json` copied into `dist/data`, named shared chunks | `vite.config.js` |
| Tests | Node unit tests for the API, Playwright smoke test for the built site | `tests/` |

### Fixes to upstream Mazer found along the way

* **Theme toggle left two classes on `<body>`.** `setTheme()` only added a class, so after a toggle `<body>` carried both `light` and `dark`. It now swaps them and also dispatches a `themechange` event that charts listen to (`src/assets/static/js/components/dark.js`).
* **Offcanvas panels stayed white in dark mode.** `$offcanvas-bg-color` was resolved from `$white` in the light build. The dark variables now point it at the dark modal surface.
* **Sidebar icon colour was hardcoded.** Added a `$sidebar-icon-color` variable so themes can set it.
* **Muted text failed contrast.** Mazer's `#7c8db5` on white is about 3.4:1; the new muted colour is 4.7:1 (WCAG AA).

---

## Pages and features

### Overview (`index.html`)

* **Date range** switch (7D, 30D, 90D, 12M). The choice is kept in the URL (`?range=90d`) and remembered for next time.
* **KPI strip**: orders, net revenue, average order value and refund rate, each with the change against the previous period of the same length. Arrows, signs and colour all carry the direction, and a falling refund rate is shown as an improvement. Hover a sparkline to read any day or week.
* **Trend chart** (ApexCharts): this period as an area and the previous period as a dashed line on the same axis, with a Revenue or Orders switch. Daily points up to 90 days, weekly for 12 months.
* **Sales by channel** as a segmented bar plus a legend that repeats every value as text.
* **Top products**, **sales by city** and a **restock list** that estimates days of stock left from the 30-day sales rate.
* **Recent orders** and a **store activity** feed, both linking into the Orders and Products pages.
* **Export CSV** of sales by day or week for the selected range.

### Orders (`orders.html`)

* Status tabs with live counts, debounced search (order ID, customer, city), channel and date filters.
* Sortable columns (with `aria-sort`), page size, pagination with ellipses.
* Everything lives in the query string, so filtered views can be shared and the back button works: `orders.html?status=shipped&sort=total&dir=desc&page=2`.
* Detail drawer (Bootstrap offcanvas) with items, totals, customer history and a progress timeline. `?order=LF-23262` opens it directly.
* Below 768px the table turns into stacked cards.
* CSV export of the filtered orders.

### Products (`products.html`)

* Category chips and a stock filter with counts, search by name, SKU or origin, six sort orders.
* Grid or list layout (remembered per browser).
* Detail modal with 30-day units and revenue, days of stock left, a 12-week units chart with tooltips, and the latest orders containing the product.

### Shared shell

* Top-bar search jumps to Orders with the query applied (press `/` to focus it from anywhere).
* Sidebar badges show open orders and products needing restock, loaded from the API.
* Activity dropdown, user menu, data source switch, light and dark themes.

---

## How the data binding works

```
             +---------------------------+
 pages/*.js  |  api.get('/orders', {...}) |   one client for the whole UI
             +-------------+-------------+
                           |
          source = static  |  source = http
        +------------------+------------------+
        |                                     |
 fetch data/data.json once            fetch `${VITE_API_BASE_URL}/orders?...`
 handle(db, 'GET', path, query)               |
        |                          Vite mock API middleware (dev and preview)
        |                          handle(db, 'GET', path, query)
        +------------------+------------------+
                           |
              src/assets/js/api/routes.js
       pure handlers: filter, sort, paginate, aggregate
```

* **One set of handlers.** `routes.js` has no DOM or Node APIs, so the same functions run in the browser (static mode) and in the Vite middleware (http mode). Both sources return identical JSON, which is what lets a real backend drop in later: it only has to return the same shapes.
* **Static mode** works on any static host, including GitHub Pages, because nothing needs a server. It adds a small random latency so loading states are visible.
* **Switching sources**: use the "Data" menu in the top bar, add `?source=http` to any URL, or set `VITE_API_SOURCE`. The choice is stored in `localStorage`.
* **Widgets own their lifecycle.** Each card is created with `createWidget({ load, render, isEmpty, empty, skeleton })` and moves through loading, ready, empty or error. Errors show the status and message with a "Try again" button, and only that card is affected. In-flight requests are cancelled with `AbortController` when filters change, so a slow old response can never overwrite a newer one.
* **URL as state.** `createUrlState()` reads and writes the query string and notifies subscribers on change and on back/forward.
* **Safe rendering.** Templates use a small `html` tagged template that escapes every interpolated value.

### Reviewing loading and error states

Two URL flags inject faults in either data source:

| Flag | Effect |
| --- | --- |
| `?mockDelay=2000` | Every request takes 2 seconds, so skeletons are visible |
| `?mockError=channels,top-cities` | Any endpoint whose path contains one of these fails with 503 |

Try `index.html?mockError=channels` or `orders.html?order=LF-00000` (a 404 in the drawer).

---

## API reference

All endpoints are `GET`, return JSON, and live under `/api` in http mode. Errors use one shape: `{ "error": { "status": 400, "message": "Unknown range \"5y\"", "details": { "allowed": [...] } } }`. Visit `/api` in dev for the list.

| Endpoint | Query parameters | Returns |
| --- | --- | --- |
| `/meta` | | Store info, signed-in user, channels, categories, counts |
| `/dashboard/summary` | `range` | Four KPIs with value, previous value, change and sparkline |
| `/dashboard/trend` | `range`, `metric` (`revenue` or `orders`) | Current and previous series, bucketed by day or week, with totals |
| `/dashboard/channels` | `range` | Revenue and share per channel, in fixed channel order |
| `/dashboard/top-products` | `range`, `limit` | Products ranked by revenue, with units and orders |
| `/dashboard/top-cities` | `range`, `limit` | Cities ranked by revenue, with orders and share |
| `/inventory/low-stock` | `limit` | Products at or below reorder point, with days of stock left |
| `/activity` | `limit` | Recent store events |
| `/orders` | `q`, `status`, `channel`, `range`, `sort`, `dir`, `page`, `pageSize` | Page of orders, pagination, status facet counts, net value |
| `/orders/export` | same filters as `/orders` | Every matching order (used for CSV) |
| `/orders/:id` | | Order with line items, customer and timeline |
| `/products` | `q`, `category`, `stock`, `sort` | Products with 30-day sales and stock status, plus facets |
| `/products/:id` | | Product detail, 12 weeks of units, latest orders |

`range` is one of `7d`, `30d`, `90d`, `12m` (and `all` for orders). `12m` is 52 whole weeks so weekly buckets line up exactly.

### Metric definitions

* **Net revenue**: sum of order totals, excluding cancelled and refunded orders.
* **Orders**: every order placed in the period.
* **Average order value**: net revenue divided by orders that were not cancelled or refunded.
* **Refund rate**: refunded orders divided by orders placed.
* **Days of stock left**: units on hand divided by average daily units sold over the last 30 days.

---

## Data model (`data.json`)

Generated by `scripts/generate-data.mjs` with a seeded random generator, so `yarn data` always produces the same file. Names and emails are invented and use `example.com`. The dataset is a snapshot "as of" **10 Dec 2026**; ranges and relative times ("2 hours ago") are measured from that date, not from today's clock, so the UI looks the same whenever it is opened.

| Key | Contents |
| --- | --- |
| `meta` | Store name, currency (INR), locale, timezone, `asOf` date, seed |
| `user` | Signed-in admin shown in the top bar |
| `channels`, `categories` | 4 sales channels, 7 product categories |
| `products` (25) | SKU, name, category, origin, pack, price, cost, stock, reorder point, rating |
| `customers` (1,142) | Name, email, city, state, type, joined date, lifetime orders and value |
| `orders` (1,939) | Last 365 days: ID, IST timestamp, customer, channel, status, payment, line items, subtotal, discount, shipping, total |
| `dailySales` (730) | Pre-aggregated daily orders, revenue, refunds, units and revenue by channel |
| `activity` | Recent events for the feed |

The simulation includes a growth trend, a weekly rhythm, seasonal and festival peaks (Diwali, Holi), a realistic channel mix, an order lifecycle by age (pending, processing, shipped, delivered, cancelled, refunded) and free shipping above Rs 999. `dailySales` for the last 365 days is aggregated from the same orders written to `orders`, and a unit test checks that the totals reconcile exactly. Two years of daily totals let every range, including 12 months, be compared with the period before it.

The file is about 930 KB on disk and about 100 KB gzipped. Large arrays are written one record per line so the file stays readable in diffs.

---

## Theming

* **Brand layer.** `src/assets/scss/_brand.scss` is imported at the top of Mazer's `_variables.scss`. Because almost every Mazer and Bootstrap variable is declared with `!default`, setting them here first rebrands Bootstrap components, Mazer components and the untouched UI-kit pages in one place.
* **Palette.** Leaf green `#0e7a55` (primary), saffron `#e3a21a` (warning), chili `#cf4436` (danger), sky `#3b74d1` (info), mist `#f1f5f3` (page), ink `#17322a` (headings).
* **Type.** [Anek Latin](https://fonts.google.com/specimen/Anek+Latin) by Ek Type, loaded through `@fontsource`. It has tabular figures (every number in tables and KPIs uses them, so columns line up) and a proper rupee glyph.
* **Dark mode.** Mazer's dark surfaces were blue-violet; they are retinted to green-tinted neutrals, and links use a lighter primary so they stay legible.
* **Charts.** Series colours are CSS custom properties with separate light and dark values. The four channel colours were checked for colour-blind separation and contrast against both card surfaces; the one light-mode colour under 3:1 (saffron) always appears next to its value in text. Charts read these variables when they render and again on `themechange`.
* **Specificity.** Mazer's dark build re-emits all of Bootstrap under `html[data-bs-theme="dark"]`, which outranks single-class selectors. The store styles are scoped under `html:root body` so they win in both themes regardless of stylesheet order, without `!important`.

---

## Responsiveness and accessibility

* Layouts use the Bootstrap grid plus CSS grid for the KPI strip and product cards; checked at 390px, 768px, 1024px and 1440px.
* Tables become stacked cards on phones, secondary order columns (items, payment) appear from 992px, and the trend chart shows fewer date labels on narrow screens.
* Skip link, visible focus, keyboard-reachable rows (each row's order ID is a button), `aria-sort` on sortable headers, `aria-pressed` on status tabs, `aria-busy` on loading widgets, live region for result counts.
* Status is never colour alone: every badge has an icon and a label, and KPI changes carry an arrow and sign.
* `prefers-reduced-motion` turns off chart animation and card hover motion.

---

## Project structure

New or changed files only. Everything else is upstream Mazer.

```
mock-api/
  vite-plugin-mock-api.js     REST endpoints for yarn dev / yarn preview
scripts/
  generate-data.mjs           seeded dataset generator (yarn data)
src/
  data/data.json              sample dataset
  index.html                  Overview (rebuilt)
  orders.html                 Orders (new)
  products.html               Products (new)
  layouts/store.html          store layout, extends master.html
  layouts/master.html         header block, skip link, meta
  layouts/sidebar.html        themable logo, badge slots
  partials/topbar.html        search, data source, activity, user
  sidebar-items.json          Store section + Mazer UI kit
  assets/js/
    api/      config.js  client.js  routes.js
    lib/      format.js  dom.js  url-state.js  theme.js  toast.js  csv.js
    components/ widget.js  status.js  sparkline.js  bars.js  trend-chart.js  pagination.js
    layout/   shell.js
    pages/    dashboard.js  orders.js  products.js
  assets/scss/
    _brand.scss               brand overrides (imported first)
    _leafline.scss            global additions
    pages/store.scss          store components, light and dark
    themes/dark/*             retinted dark theme, offcanvas fix
tests/
  api.test.mjs                Node unit tests (yarn test)
  e2e/smoke.py                Playwright smoke test of the built site
```

Store pages use native ES modules that Vite bundles into `store-core.js`, `vendor-apexcharts.js` and one small file per page. The original pages keep loading Mazer's UMD `app.js` and their own scripts exactly as before.

---

## Testing

* `yarn test` runs 9 unit tests against the handlers: routing, 400 and 404 errors, revenue reconciliation between orders and daily sales, KPI totals matching chart totals for every range, channel shares, order filters, facets, sorting, pagination clamping, order joins and stock status.
* `tests/e2e/smoke.py` drives the production build in Chromium and checks 26 interactions: filters, search, sorting, pagination, the back button, the order drawer and its URL, a 404 order, CSV export, range and metric switches, the theme toggle, product filters, list view, the product modal and switching to the REST source. Run it with `pip install playwright && playwright install chromium`, then `yarn build && yarn preview` and `python tests/e2e/smoke.py http://localhost:4173`.

---

## Decisions and trade-offs

* **Vanilla ES modules, no framework.** Mazer is a server-rendered Bootstrap template, so the pages stay plain HTML with Nunjucks layouts and small modules, which keeps them in the same style as the rest of the template.
* **One y-axis.** Revenue and order count have different scales, so the trend card switches between them instead of drawing two axes.
* **Pre-aggregated daily sales** alongside raw orders, like a reporting table next to a transactional one. KPIs and charts read the aggregate; ranked lists and tables read orders.
* **Snapshot date.** Data is fixed at 10 Dec 2026 so screenshots, relative times and test expectations stay stable.
* **Product imagery.** There are no product photos; each category gets a coloured "tin" with an icon instead of stock images.
* **Mock API in Vite.** No separate server process to run; the endpoints exist wherever `yarn dev` or `yarn preview` runs.

---

## Credits and license

* Template: [Mazer](https://github.com/zuramai/mazer) by [Saugi](https://github.com/zuramai), MIT License (see [LICENSE](LICENSE)). The original README is kept at [docs/MAZER_README.md](docs/MAZER_README.md).
* Font: Anek Latin by Ek Type, SIL Open Font License, via [@fontsource](https://fontsource.org).
* Icons: Bootstrap Icons. Charts: ApexCharts.
* Leafline Tea Co., its customers and all figures are fictional and generated.
