const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const Module = require('node:module')

function compile(file, imports) {
  const mod = new Module(file, module)
  mod.require = name => imports[name] ?? require(name)
  mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file)
  return mod.exports
}
function deferred() { let resolve; const promise = new Promise(done => { resolve = done }); return { promise, resolve } }

async function testQueuedRefresh() {
  const values = []
  let index = 0
  const pending = []
  const request = () => { const next = deferred(); pending.push(next); return next.promise }
  const react = {
    useState(initial) { const i = index++; values[i] = initial; return [initial, value => { values[i] = typeof value === 'function' ? value(values[i]) : value }] },
    useRef: current => ({ current }), useEffect() {}, useCallback: fn => fn,
  }
  const { useRoutes } = compile('lib/hooks/useRoutes.ts', {
    react,
    '@/lib/services/routes': { getRoutes: request },
    '@/lib/hooks/useRouteSync': { useRouteSync() {} },
    '@/lib/utils/route-change-events': { notifyRoutesChanged() {} },
  })
  const hook = useRoutes()
  const first = hook.loadRoutes()
  const second = hook.loadRoutes()
  assert.equal(pending.length, 1, 'coalesce requests during a read')
  pending[0].resolve([{ id: 'freight', status: 'pending' }])
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(pending.length, 2, 'do not lose a refresh arriving during a read')
  assert.deepEqual(values[0], [], 'do not display the superseded snapshot')
  pending[1].resolve([{ id: 'freight', status: 'inTransit' }])
  await Promise.all([first, second])
  assert.equal(values[0][0].status, 'inTransit')
  hook.applyRoute({ id: 'freight', status: 'delivered' })
  assert.equal(values[0][0].status, 'delivered', 'apply the server-confirmed record immediately')
}

async function testPagination() {
  const page = Array.from({ length: 1000 }, (_, index) => ({ id: String(index), freight_id: index + 1 }))
  const ranges = []
  const builder = { select() { return this }, order() { return this }, range(from, to) { ranges.push([from, to]); return Promise.resolve({ data: from === 0 ? page : [{ id: '1000', freight_id: 1001 }], error: null }) } }
  const { getRoutes } = compile('lib/services/routes.ts', {
    '@/lib/supabase/client': { supabase: { from: () => builder } },
    '@/lib/utils/route-change-events': { notifyRoutesChanged() {} },
  })
  const routes = await getRoutes()
  assert.equal(routes.length, 1001, 'do not truncate freight totals at 1000')
  assert.equal(routes[1000].freight_id, 1001, 'preserve the database freight number')
  assert.deepEqual(ranges, [[0, 999], [1000, 1999]])
}

Promise.resolve().then(testQueuedRefresh).then(testPagination).then(() => console.log('PASS: queued route synchronization, canonical saved records and full pagination')).catch(error => { console.error(error); process.exitCode = 1 })
