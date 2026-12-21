const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const root = path.resolve(__dirname, '..')
const modules = new Map()
function load(file) {
  const filename = path.resolve(root, file)
  if (modules.has(filename)) return modules.get(filename)
  const context = { exports: {}, Date, Map, require: name => load(name.startsWith('@/') ? `${name.slice(2)}.ts` : path.relative(root, path.resolve(path.dirname(filename), `${name}.ts`))) }
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, context, { filename })
  modules.set(filename, context.exports)
  return context.exports
}
const { buildDashboardMetrics, dashboardPeriodRange, monthlyGoalProgress, dashboardVariation } = load('lib/utils/dashboard-metrics.ts')
const { formatFreightShare } = load('lib/utils/freight-financials.ts')
const { summarizePerformanceRoutes } = load('lib/utils/performance-summary.ts')
const route = (id, overrides = {}) => ({ id: String(id), freight_id: id, created_by_user_id: 'seller', status: 'delivered', pickup_date: '2026-11-07', created_at: `2026-11-07T12:${String(id).padStart(2, '0')}:00Z`, freight_value: 1000, driver_value: 300, vale_pedagio: 50, vale_pedagio_incluso: false, financial_calculation_version: 2, taxes_percent: 18, seguro_percent: 0, ...overrides })
const now = new Date(2026, 10, 7, 12)
const routes = [route(1), route(2, { created_by_user_id: 'other', freight_value: 999999 }), route(3, { pickup_date: '2026-10-07', freight_value: 2000 }), route(4, { pickup_date: '2026-11-01', financial_calculation_version: 1, driver_value: 400, net_freight_value: 444, commission_value: 123 }), route(5, { pickup_date: '', estimated_delivery: '2026-11-03', freight_value: 500 }), route(6, { pickup_date: '', estimated_delivery: '', freight_value: 42 })]
const metrics = buildDashboardMetrics(routes, 'seller', 'month', now, 20)
assert.equal(metrics.current.freight, 2500)
assert.equal(metrics.current.count, 3)
assert.equal(metrics.current.ticket, 2500 / 3)
assert.equal(metrics.previous.freight, 2000)
assert.equal(metrics.current.drivers, 1100) // Legacy driver 400; two v2 drivers 350.
assert.equal(metrics.current.net, 470 + 444 + 60) // Saved historical net is untouched.
assert.equal(metrics.current.commissions, 94 + 123 + 12)
assert.equal(metrics.monthlyNet, 470 + 444 + 60)
assert.equal(metrics.series.reduce((sum, point) => sum + point.value, 0), metrics.current.freight)
assert.equal(metrics.activity.length, 7)
assert.equal(metrics.activity[0].key, '2026-11-01')
assert.equal(metrics.activity[6].key, '2026-11-07')
assert.equal(metrics.activity.reduce((sum, point) => sum + point.count, 0), 5)
assert.equal(metrics.activity[6].count, 5) // Registration date, not scheduled pickup.
assert.equal(metrics.activity[1].count, 0)
assert.ok(metrics.recent.every(route => route.created_by_user_id === 'seller'))
assert.equal(metrics.recent[0].id, '6') // Latest registration, even without operational date.
assert.equal(buildDashboardMetrics(routes, 'seller', 'all', now).current.freight, 4542)
assert.equal(buildDashboardMetrics(routes, null, 'all', now).current.count, 0)
assert.equal(buildDashboardMetrics(Array.from({ length: 12 }, (_, index) => route(index + 1)), 'seller', 'month', now).recent.length, 7)
const january = buildDashboardMetrics([route(1, { pickup_date: '2026-12-31', created_at: '2026-12-31T12:00:00Z' }), route(2, { pickup_date: '2027-01-01', created_at: '2027-01-01T12:00:00Z' })], 'seller', '7d', new Date(2027, 0, 2))
assert.equal(january.activity[0].key, '2026-12-27')
assert.equal(january.activity.reduce((sum, point) => sum + point.count, 0), 2)
assert.equal(metrics.series.at(-1).key, '2026-11-07')
assert.equal(buildDashboardMetrics([route(1, { pickup_date: '2026-11-20' })], 'seller', 'month', now).series.at(-1).key, '2026-11-20')
assert.equal(buildDashboardMetrics([], 'seller', 'month', now).current.ticket, 0)
const date = value => value && `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
const seven = dashboardPeriodRange('7d', new Date(2026, 10, 12, 12))
assert.deepEqual([date(seven.start), date(seven.end), date(seven.prevStart), date(seven.prevEnd)], ['2026-11-06', '2026-11-12', '2026-10-30', '2026-11-05'])
const fifteen = dashboardPeriodRange('15d', new Date(2026, 10, 12, 12))
assert.deepEqual([date(fifteen.start), date(fifteen.prevStart), date(fifteen.prevEnd)], ['2026-10-29', '2026-10-14', '2026-10-28'])
const lastMonth = dashboardPeriodRange('lastMonth', new Date(2026, 0, 12, 12))
assert.deepEqual([date(lastMonth.start), date(lastMonth.end), date(lastMonth.prevStart), date(lastMonth.prevEnd)], ['2025-12-01', '2025-12-31', '2025-11-01', '2025-11-30'])
const custom = dashboardPeriodRange('custom', new Date(2026, 10, 12, 12), { start: '2026-11-03', end: '2026-11-10' })
assert.deepEqual([date(custom.start), date(custom.end), date(custom.prevStart), date(custom.prevEnd)], ['2026-11-03', '2026-11-10', '2026-10-26', '2026-11-02'])
assert.throws(() => dashboardPeriodRange('custom', now, { start: '2026-11-10', end: '2026-11-03' }), /intervalo/i)
assert.throws(() => dashboardPeriodRange('custom', now, { start: '2026-02-30', end: '2026-03-01' }), /intervalo/i)
assert.equal(buildDashboardMetrics(routes, 'seller', 'custom', now, 20, { start: '2026-11-01', end: '2026-11-07' }).current.freight, 2500)
const activityRoutes = [
  route(1, { created_at: '2026-10-25T12:00:00Z' }),
  route(2, { created_at: '2026-11-01T12:00:00Z' }),
  route(3, { created_at: '2026-11-06T12:00:00Z' }),
  route(4, { created_at: '2026-11-07T12:00:00Z' }),
]
const fifteenActivity = buildDashboardMetrics(activityRoutes, 'seller', '15d', now)
assert.equal(fifteenActivity.activity.length, 15)
assert.equal(fifteenActivity.activity[0].key, '2026-10-24')
assert.equal(fifteenActivity.activity.reduce((sum, point) => sum + point.count, 0), 4)
const customActivity = buildDashboardMetrics(activityRoutes, 'seller', 'custom', now, undefined, { start: '2026-11-01', end: '2026-11-06' })
assert.equal(customActivity.activity.length, 6)
assert.equal(customActivity.activity.reduce((sum, point) => sum + point.count, 0), 2)
assert.equal(buildDashboardMetrics(activityRoutes, 'seller', 'all', now).activityMonthly, true)
assert.equal(dashboardVariation(0, 0), 0)
assert.equal(dashboardVariation(100, 0), null)
assert.equal(dashboardVariation(150, 100), 50)
assert.equal(monthlyGoalProgress(2500, 10000).percentage, 25)
assert.equal(monthlyGoalProgress(2500, 10000).remaining, 7500)
assert.equal(monthlyGoalProgress(12500, 10000).percentage, 125)
assert.equal(monthlyGoalProgress(12500, 10000).gauge, 100)
assert.equal(monthlyGoalProgress(12500, 10000).remaining, 0)
assert.equal(monthlyGoalProgress(0, null).percentage, null)
assert.equal(monthlyGoalProgress(0, 0).remaining, null)
assert.equal(formatFreightShare(metrics.current.drivers, metrics.current.freight), '44%')
const activeFreight = route(80, { freight_value: 2500, nf_value: 4000, taxes_value: 450, commission_value: 300, distance_km: 100 })
const cancelledFreight = route(81, { status: 'cancelled', freight_value: 40000, nf_value: 60000, taxes_value: 7200, commission_value: 9000, distance_km: 900 })
const activeDashboard = buildDashboardMetrics([activeFreight], 'seller', 'month', now, 20)
const mixedDashboard = buildDashboardMetrics([activeFreight, cancelledFreight], 'seller', 'month', now, 20)
for (const field of ['freight', 'commissions', 'drivers', 'taxes', 'net', 'insurance', 'count', 'ticket']) {
  assert.equal(mixedDashboard.current[field], activeDashboard.current[field], `${field} não deve somar cancelados`)
}
assert.equal(mixedDashboard.monthlyRevenue, activeDashboard.monthlyRevenue)
assert.equal(mixedDashboard.monthlyNet, activeDashboard.monthlyNet)
assert.equal(mixedDashboard.series.reduce((sum, point) => sum + point.value, 0), activeDashboard.current.freight)
assert.equal(mixedDashboard.activity.reduce((sum, point) => sum + point.count, 0), 1)
assert.equal(mixedDashboard.recent.length, 2) // O histórico continua visível.
const activePerformance = summarizePerformanceRoutes([activeFreight])
const mixedPerformance = summarizePerformanceRoutes([activeFreight, cancelledFreight])
for (const field of ['totalFretes', 'totalNf', 'totalFreightValue', 'totalDriverValue', 'totalTaxesValue', 'totalNetFreightValue', 'totalCommissionValue', 'totalKm', 'taxaEntrega']) {
  assert.equal(mixedPerformance[field], activePerformance[field], `${field} não deve somar cancelados na Performance`)
}
assert.equal(mixedPerformance.cancelados, 1)
assert.equal(mixedPerformance.cancelledFreightValue, 40000)
console.log('PASS: dashboard owner isolation, shared financial formulas, preserved history, seven days, latest seven, monthly target and period comparisons')
