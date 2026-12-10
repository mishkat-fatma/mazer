"""Interaction smoke test for the Leafline pages (run against vite preview)."""
import re
import sys
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:4173"
results = []


def check(name, cond):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name)


with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    # ---- Orders ------------------------------------------------------------
    page.goto(f"{BASE}/orders.html", wait_until="networkidle")
    page.wait_for_selector("tr[data-order]")
    check("orders: 10 rows by default", page.locator("tbody tr[data-order]").count() == 10)
    total_all = page.locator("[data-status='all'] .tab-count").inner_text()
    check("orders: All tab shows 1,939", total_all == "1,939")

    page.click("[data-status='refunded']")
    page.wait_for_function("location.search.includes('status=refunded')")
    page.wait_for_timeout(700)
    statuses = page.locator("tbody .status-badge").all_inner_texts()
    check("orders: status filter shows only refunded", statuses and all("Refunded" in s for s in statuses))

    page.fill("[data-filters] input[name='q']", "Mumbai")
    page.wait_for_function("location.search.includes('q=Mumbai')")
    page.wait_for_timeout(800)
    cities = page.locator("tbody td[data-label='Customer'] .small").all_inner_texts()
    check("orders: search narrows to Mumbai", cities and all("Mumbai" in c for c in cities))

    page.click("[data-reset]")
    page.wait_for_timeout(800)
    page.click("button[data-sort='total']")
    page.wait_for_function("location.search.includes('sort=total')")
    page.wait_for_timeout(800)
    totals = [int(re.sub(r"[^0-9]", "", t)) for t in page.locator("tbody td[data-label='Total']").all_inner_texts()]
    check("orders: sort by total descending", totals == sorted(totals, reverse=True) and len(totals) == 10)
    check("orders: aria-sort set on Total", page.locator("th[aria-sort='descending'] [data-sort='total']").count() == 1)

    page.click("button[data-page='2']")
    page.wait_for_function("location.search.includes('page=2')")
    page.wait_for_timeout(800)
    check("orders: page 2 label", "Showing 11 to 20" in page.locator("[data-results-label]").inner_text())

    page.go_back()
    page.wait_for_timeout(900)
    check("orders: back button returns to page 1", "Showing 1 to 10" in page.locator("[data-results-label]").inner_text())

    first_id = page.locator("tbody tr[data-order]").first.get_attribute("data-order")
    page.locator("tbody tr[data-order]").first.locator("[data-open-order]").click()
    page.wait_for_selector("#order-drawer.show")
    page.wait_for_selector("[data-drawer-body] .kv-list")
    check("orders: drawer opens with order title", page.locator("#order-drawer-title").inner_text() == first_id)
    check("orders: URL carries ?order=", f"order={first_id}" in page.url)
    page.keyboard.press("Escape")
    page.wait_for_timeout(600)
    check("orders: Escape closes drawer and clears URL", "order=" not in page.url)

    page.goto(f"{BASE}/orders.html?order=LF-99999", wait_until="networkidle")
    page.wait_for_timeout(900)
    check("orders: unknown order shows error state", page.locator("[data-drawer-body] .widget-error").count() == 1)

    # Export
    page.goto(f"{BASE}/orders.html?status=cancelled", wait_until="networkidle")
    page.wait_for_selector("tr[data-order]")
    with page.expect_download() as dl:
        page.click("[data-export]")
    path = dl.value.path()
    csv = open(path, encoding="utf-8-sig").read().splitlines()
    check("orders: CSV export has header + cancelled rows", csv[0].startswith("Order,") and len(csv) > 1 and all("cancelled" in l for l in csv[1:]))

    # ---- Dashboard ---------------------------------------------------------
    page.goto(f"{BASE}/index.html", wait_until="networkidle")
    page.wait_for_selector(".kpi-value")
    v30 = page.locator(".kpi[data-kpi='orders'] .kpi-value").inner_text()
    page.click("label[for='range-7d']")
    page.wait_for_function("location.search.includes('range=7d')")
    page.wait_for_timeout(900)
    v7 = page.locator(".kpi[data-kpi='orders'] .kpi-value").inner_text()
    check("dashboard: range switch changes KPIs", v30 != v7)
    check("dashboard: trend chart rendered", page.locator(".trend-host .apexcharts-canvas").count() == 1)
    page.click("label[for='metric-orders']")
    page.wait_for_timeout(900)
    check("dashboard: metric switch retitles chart", page.locator("[data-trend-title]").inner_text() == "Orders placed")
    page.click("#toggle-dark")
    page.wait_for_timeout(400)
    check("dashboard: theme toggle sets dark", page.evaluate("document.documentElement.dataset.bsTheme") == "dark")
    check("dashboard: body keeps one theme class", page.evaluate("document.body.classList.contains('light') && document.body.classList.contains('dark')") is False)

    # ---- Products ----------------------------------------------------------
    page.goto(f"{BASE}/products.html", wait_until="networkidle")
    page.wait_for_selector(".product-card")
    check("products: 25 cards", page.locator(".product-card").count() == 25)
    page.click("label[for='cat-chai']")
    page.wait_for_timeout(800)
    check("products: chai filter shows 4", page.locator(".product-card").count() == 4)
    page.select_option("[data-stock-filter]", "out")
    page.wait_for_timeout(800)
    check("products: chai + out of stock is empty state", page.locator(".widget-empty").count() == 1)
    page.goto(f"{BASE}/products.html?view=list&stock=low", wait_until="networkidle")
    page.wait_for_selector("tbody tr[data-product]")
    check("products: list view with low stock rows", page.locator("tbody tr[data-product]").count() >= 3)
    page.locator("tbody tr[data-product]").first.click()
    page.wait_for_selector("#product-modal.show .week-bar")
    check("products: modal shows 12 weekly bars", page.locator("#product-modal .week-bar").count() == 12)

    # ---- Data source switch -------------------------------------------------
    page.goto(f"{BASE}/index.html", wait_until="networkidle")
    page.click("[data-source-label]")
    page.check("#source-http")
    page.wait_for_load_state("networkidle")
    page.wait_for_selector(".kpi-value")
    reqs = []
    page.on("request", lambda r: reqs.append(r.url))
    page.reload(wait_until="networkidle")
    page.wait_for_selector(".kpi-value")
    check("source: http mode calls /api endpoints", any("/api/dashboard/summary" in u for u in reqs))
    check("source: chip reads REST API", "REST API" in page.locator("[data-source-label]").inner_text())

    check("no uncaught page errors", not errors)
    if errors:
        print("\n".join(errors[:5]))
    browser.close()

failed = [n for n, ok in results if not ok]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
sys.exit(1 if failed else 0)
