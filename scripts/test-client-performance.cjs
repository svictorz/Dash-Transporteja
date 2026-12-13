const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const ts = require('typescript')

const filename = path.resolve(__dirname, '../lib/utils/client-performance.ts')
const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
}).outputText
const mod = new Module(filename, module)
mod.filename = filename
mod.paths = module.paths
mod._compile(compiled, filename)
const { buildClientPerformance } = mod.exports

const clients = [
  { id: 'a', company_name: 'Alfa Logística', cnpj: '11.111.111/0001-11' },
  { id: 'b', company_name: 'Alfa Logística', cnpj: '22.222.222/0001-22' },
  { id: 'c', company_name: 'Beta Transportes', cnpj: null },
]
const route = (id, company_name, company_cnpj, status) => ({ id, freight_id: Number(id), company_name, company_cnpj, status })
const routes = [
  route('1', 'Alfa Logística', '11.111.111/0001-11', 'delivered'),
  route('2', 'Alfa Logística', '22.222.222/0001-22', 'cancelled'),
  route('3', 'BETA TRANSPORTES', null, 'inTransit'),
  route('4', 'Alfa Logística', null, 'pending'), // nome ambíguo: não atribuir
  route('5', 'Alfa Logística', '33.333.333/0001-33', 'delivered'), // CNPJ diferente: não atribuir
  route('6', 'Beta Transportes', null, 'documentation'),
]
const result = buildClientPerformance(clients, routes)
assert.equal(result.uncataloguedFreightCount, 2)
assert.deepEqual(result.reports.slice(0, 3).map(report => [report.total, report.delivered, report.inProgress, report.cancelled]), [
  [1, 1, 0, 0],
  [1, 0, 0, 1],
  [2, 0, 2, 0],
])
assert.deepEqual(result.reports[1].routes.map(item => item.freight_id), [2])
assert.deepEqual(result.reports.slice(3).map(report => report.registered), [false, false])
assert.equal(result.reports.reduce((sum, report) => sum + report.total, 0), routes.length)
console.log('PASS: relatório por cliente separa CNPJ, cancelados e fretes sem cadastro')
