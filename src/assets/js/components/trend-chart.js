/**
 * Sales trend chart (ApexCharts): the selected period as an area, the
 * previous period of equal length as a dashed line for comparison.
 *
 * Both series share one unit and one y-axis. Revenue and order count are
 * never drawn together on two axes; the card has a metric switch instead.
 */
import ApexCharts from 'apexcharts'
import { fmt } from '../lib/format.js'
import { chartTokens, onThemeChange } from '../lib/theme.js'
import { prefersReducedMotion } from '../lib/dom.js'

export class TrendChart {
  constructor(el) {
    this.el = el
    this.chart = null
    this.trend = null
    onThemeChange(() => this.trend && this.chart?.updateOptions(this.styleOptions(), false, false))
  }

  labelFor(point, bucket) {
    return bucket === 'week' ? `Week of ${fmt.shortDate(point.start)}` : fmt.shortDate(point.start)
  }

  formatValue(v) {
    return this.trend?.metric === 'orders' ? fmt.number(v) : fmt.currency(v)
  }

  styleOptions() {
    const t = chartTokens()
    return {
      colors: [t.series[0], t.previous],
      chart: { foreColor: t.text, fontFamily: t.font },
      grid: { borderColor: t.grid },
      xaxis: { axisBorder: { color: t.axis }, axisTicks: { color: t.axis } },
      tooltip: { theme: t.mode },
    }
  }

  options() {
    const { current, previous, bucket, metric } = this.trend
    const categories = current.map((p) => this.labelFor(p, bucket))
    const compact = (v) => (metric === 'orders' ? fmt.number(v) : fmt.currencyCompact(v))
    const style = this.styleOptions()
    return {
      ...style,
      chart: {
        ...style.chart,
        type: 'area',
        height: 300,
        toolbar: { show: false },
        zoom: { enabled: false },
        background: 'transparent',
        animations: { enabled: !prefersReducedMotion(), speed: 350, dynamicAnimation: { speed: 300 } },
        parentHeightOffset: 0,
      },
      series: [
        { name: 'This period', data: current.map((p) => p.value) },
        { name: 'Previous period', data: previous.map((p) => p.value) },
      ],
      stroke: { width: [2, 1.5], dashArray: [0, 5], curve: 'straight', lineCap: 'round' },
      fill: { type: 'solid', opacity: [0.12, 0] },
      dataLabels: { enabled: false },
      legend: { show: false }, // rendered as HTML above the chart
      markers: { size: 0, strokeWidth: 2, hover: { size: 5 } },
      grid: { ...style.grid, strokeDashArray: 0, padding: { left: 4, right: 8 }, xaxis: { lines: { show: false } } },
      xaxis: {
        ...style.xaxis,
        categories,
        tickAmount: Math.min(6, categories.length),
        labels: { rotate: 0, hideOverlappingLabels: true, style: { fontSize: '12px' } },
        tooltip: { enabled: false },
        crosshairs: { stroke: { dashArray: 0 } },
      },
      yaxis: { min: 0, forceNiceScale: true, tickAmount: 4, labels: { formatter: compact, style: { fontSize: '12px' } } },
      // Fewer x labels on narrow screens so dates never collide
      responsive: [
        { breakpoint: 576, options: { chart: { height: 240 }, xaxis: { tickAmount: Math.min(3, categories.length) } } },
        { breakpoint: 992, options: { xaxis: { tickAmount: Math.min(4, categories.length) } } },
      ],
      tooltip: {
        ...style.tooltip,
        shared: true,
        intersect: false,
        custom: ({ dataPointIndex }) => this.tooltip(dataPointIndex),
      },
    }
  }

  tooltip(i) {
    const { current, previous, bucket } = this.trend
    const c = current[i]
    const p = previous[i]
    const row = (cls, label, point) =>
      point
        ? `<div class="trend-tip-row"><span class="trend-tip-key ${cls}"></span><span class="trend-tip-label">${label}</span><span class="trend-tip-value">${this.formatValue(point.value)}</span></div>`
        : ''
    return `<div class="trend-tip">
      <div class="trend-tip-title">${this.labelFor(c, bucket)}</div>
      ${row('is-current', 'This period', c)}
      ${row('is-previous', this.labelFor(p, bucket), p)}
    </div>`
  }

  update(trend) {
    this.trend = trend
    if (!this.chart) {
      this.el.innerHTML = ''
      this.chart = new ApexCharts(this.el, this.options())
      this.chart.render()
    } else {
      this.chart.updateOptions(this.options(), true, true)
    }
  }

  destroy() {
    this.chart?.destroy()
    this.chart = null
  }
}
