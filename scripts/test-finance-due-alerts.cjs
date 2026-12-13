const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

function loadTs(file) {
  const filename = path.resolve(__dirname, '..', file)
  const source = fs.readFileSync(filename, 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const mod = new Module(filename, module)
  mod.filename = filename
  mod.paths = module.paths
  mod.require = name => name === './domain' ? loadTs('lib/finance/domain.ts') : require(name)
  mod._compile(compiled, filename)
  return mod.exports
}

const { financeDueAlerts, financeCalendarTransactions, calendarReminderDate } = loadTs('lib/finance/due-alerts.ts')
const rows = [
  ['two-days', '2026-11-29', 'expense', 'planned'],
  ['tomorrow', '2026-11-28', 'expense', 'planned'],
  ['today', '2026-11-27', 'expense', 'planned'],
  ['overdue', '2026-11-26', 'expense', 'planned'],
  ['paid', '2026-11-27', 'expense', 'paid'],
  ['income', '2026-11-27', 'income', 'planned'],
].map(([id, date, kind, status]) => ({ id, date, kind, status, description: id, amount: -10000 }))
const data = { transactions: rows }
assert.deepEqual(financeDueAlerts(data, '2026-11-27').map(alert => alert.transaction.id), ['overdue', 'today', 'two-days'])
assert.deepEqual(financeCalendarTransactions(data, '2026-11-27', '2026-11-29').map(row => row.id), ['two-days', 'tomorrow', 'today'])
assert.equal(calendarReminderDate('2026-12-01'), '2026-11-29')
console.log('PASS: financial due alerts, paid exclusion and calendar dates')
