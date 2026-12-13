const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')
function loadTs(file) {
  const filename = path.resolve(file)
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
  const mod = new Module(filename, module)
  mod.filename = filename
  mod.paths = module.paths
  mod.require = name => name === './date-format' ? loadTs('lib/utils/date-format.ts') : require(name)
  mod._compile(compiled, filename)
  return mod.exports
}
const { operationalColumn: column, matchesOperationalDates: matches, statusForOperationalMove: move } = loadTs('lib/utils/operational-kanban.ts')
const today = '2026-11-29'
const route = { status: 'pending', estimated_delivery: '2026-11-30', pickup_date: today, driver_id: null }
assert.equal(column(route, today), 'waiting')
assert.equal(column({ ...route, status: 'pickedUp' }, today), 'scheduled')
assert.equal(column({ ...route, status: 'pickedUp', estimated_delivery: '2026-11-28' }, today), 'late')
for (const [target, status] of [['waiting','pending'], ['scheduled','pickedUp'], ['transit','inTransit'], ['finished','delivered']]) {
  const moved = { ...route, status: move(route, target, today) }
  assert.equal(moved.status, status)
  assert.equal(column(moved, today), target)
}
assert.throws(() => move(route, 'late', today), /vencida/)
const late = { ...route, estimated_delivery: '2026-11-28' }
assert.equal(column({ ...late, status: move(late, 'late', today) }, today), 'late')
assert.throws(() => move(late, 'scheduled', today), /vencida/)
assert.throws(() => move(late, 'transit', today), /vencida/)
assert.equal(column({ ...route, driver_id: 'driver' }, today), 'waiting', 'pending with linked driver still waits')
assert.equal(column({ ...route, driver_name: 'Motorista Exemplo 10' }, today), 'waiting', 'pending with driver name still waits')
assert.equal(column({ ...route, status: 'pickedUp' }, today), 'scheduled')
assert.equal(column({ ...route, status: 'inTransit' }, today), 'transit')
assert.equal(column({ ...route, estimated_delivery: '2026-11-28' }, today), 'waiting', 'pending has priority over overdue date')
assert.equal(column({ ...route, status: 'inTransit', estimated_delivery: '2026-11-28' }, today), 'late')
assert.equal(column({ ...route, estimated_delivery: today }, today), 'waiting', 'due today is not late')
assert.equal(column({ ...route, status: 'delivered', estimated_delivery: '2026-11-28' }, today), 'finished')
assert.equal(column({ ...route, status: 'documentation' }, today), 'finished')
assert.equal(column({ ...route, status: 'cancelled', estimated_delivery: '2026-11-28' }, today), null)
assert.equal(matches(route, 'pickup_date', today, today), true)
assert.equal(matches(route, 'estimated_delivery', today, today), false)
assert.equal(matches({ ...route, pickup_date: '' }, 'pickup_date', today, today), false)
assert.equal(matches({ ...route, pickup_date: '' }, 'pickup_date', '', ''), true)
console.log('PASS: Kanban stages, cancellation, overdue boundary and inclusive pickup/delivery filters')
