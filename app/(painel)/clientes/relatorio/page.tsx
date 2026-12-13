'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, BarChart3, RefreshCw, Search } from 'lucide-react'
import { useClients } from '@/lib/hooks/useClients'
import { useRoutes } from '@/lib/hooks/useRoutes'
import { buildClientPerformance } from '@/lib/utils/client-performance'
import { endOfDay, filterRoutesByDateRange, getRouteOperationalDate, startOfDay } from '@/lib/utils/route-period-filter'
import { formatDateDdMmYyyy, parseDateFlexible } from '@/lib/utils/date-format'
import { routeStatusLabel } from '@/lib/constants/route-status'

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900'

export default function ClientReportPage() {
  const searchParams = useSearchParams()
  const { clients, loading: clientsLoading, error: clientsError, loadClients } = useClients()
  const { routes, loading: routesLoading, error: routesError, lastSyncedAt, loadRoutes } = useRoutes()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')
  const [selectedClientId, setSelectedClientId] = useState<string | null>(searchParams.get('cliente'))

  const invalidRange = Boolean(from && to && from > to)
  const periodRoutes = useMemo(() => {
    if (invalidRange) return []
    const start = from ? parseDateFlexible(from) : null
    const end = to ? parseDateFlexible(to) : null
    return filterRoutesByDateRange(routes, start ? startOfDay(start) : null, end ? endOfDay(end) : null)
  }, [routes, from, to, invalidRange])
  const { reports, uncataloguedFreightCount } = useMemo(() => buildClientPerformance(clients, periodRoutes), [clients, periodRoutes])
  const filteredReports = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase('pt-BR')
    return reports.filter(report => !needle ||
      report.client.company_name.toLocaleLowerCase('pt-BR').includes(needle) ||
      (report.client.cnpj ?? '').includes(needle),
    ).sort((a, b) => b.total - a.total || a.client.company_name.localeCompare(b.client.company_name, 'pt-BR'))
  }, [reports, search])
  const selected = reports.find(report => report.client.id === selectedClientId) ?? null
  const totals = reports.reduce((acc, report) => ({
    delivered: acc.delivered + report.delivered,
    inProgress: acc.inProgress + report.inProgress,
    cancelled: acc.cancelled + report.cancelled,
  }), { delivered: 0, inProgress: 0, cancelled: 0 })
  const completed = totals.delivered + totals.cancelled
  const successRate = completed ? totals.delivered / completed * 100 : null
  const formatRate = (delivered: number, cancelled: number) => {
    const finished = delivered + cancelled
    return finished ? `${(delivered / finished * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'
  }
  const loading = clientsLoading || routesLoading

  const update = () => { void Promise.all([loadClients(), loadRoutes()]) }

  return <div className="mx-auto max-w-[1600px] space-y-5 pb-10 text-slate-900 dark:text-slate-100">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <Link href="/clientes" className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline dark:text-blue-300"><ArrowLeft className="h-4 w-4" /> Clientes</Link>
        <h1 className="mt-2 flex items-center gap-2 text-2xl font-semibold tracking-tight"><BarChart3 className="h-6 w-6 text-[#2878ef]" /> Relatório de clientes</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Entregues, em andamento, cancelados e taxa de sucesso por cliente.</p>
      </div>
      <button type="button" onClick={update} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" aria-label="Atualizar relatório"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Atualizar</button>
    </div>

    <section className={`${card} grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(130px,170px)_minmax(130px,170px)]`} aria-label="Filtros do relatório">
      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Buscar cliente
        <span className="relative mt-1 block"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Empresa ou CNPJ" className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></span>
      </label>
      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Coleta a partir de<input type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label>
      <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Coleta até<input type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white" /></label>
      {(from || to) && <button type="button" onClick={() => { setFrom(''); setTo('') }} className="justify-self-start text-xs font-medium text-blue-600 hover:underline dark:text-blue-300">Limpar período</button>}
      {invalidRange && <p className="text-xs text-rose-600 md:col-span-3">A data inicial deve ser anterior à data final.</p>}
    </section>

    {(clientsError || routesError) && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">Não foi possível carregar todos os dados. {clientsError || routesError}</div>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo dos fretes dos clientes">
      {([
        ['Entregues', totals.delivered, 'text-emerald-600 dark:text-emerald-400'],
        ['Em andamento', totals.inProgress, 'text-blue-600 dark:text-blue-400'],
        ['Cancelados', totals.cancelled, 'text-rose-600 dark:text-rose-400'],
      ] as const).map(([label, value, color]) => <div className={card} key={label}><p className="text-xs text-slate-500 dark:text-slate-400">{label}</p><strong className={`mt-2 block text-3xl ${color}`}>{loading ? '—' : value.toLocaleString('pt-BR')}</strong></div>)}
      <div className={card}><p className="text-xs text-slate-500 dark:text-slate-400">Taxa de sucesso</p><strong className="mt-2 block text-3xl text-emerald-600 dark:text-emerald-400">{loading || successRate === null ? '—' : `${successRate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}</strong><p className="mt-1 text-xs text-slate-400">Entregues ÷ (entregues + cancelados)</p></div>
    </div>

    <section className={`${card} p-0`} aria-label="Performance por cliente">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-5 dark:border-slate-700">
        <div><h2 className="font-semibold">Performance por cliente</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{filteredReports.length} empresas · {from || to ? 'período selecionado' : 'todo o histórico visível'}</p></div>
        {lastSyncedAt && <span className="text-xs text-slate-400">Atualizado às {lastSyncedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}
      </div>
      {loading ? <p className="p-6 text-sm text-slate-500">Carregando relatório…</p> : filteredReports.length === 0 ? <p className="p-6 text-sm text-slate-500">Nenhum cliente encontrado.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-300"><tr><th className="px-5 py-3 font-semibold">Cliente</th><th className="px-3 py-3 text-right font-semibold">Entregues</th><th className="px-3 py-3 text-right font-semibold">Em andamento</th><th className="px-3 py-3 text-right font-semibold">Cancelados</th><th className="px-5 py-3 text-right font-semibold">Taxa de sucesso</th></tr></thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">{filteredReports.map(report => <tr key={report.client.id} className={selectedClientId === report.client.id ? 'bg-blue-50 dark:bg-blue-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}>
          <td className="px-5 py-3"><button type="button" onClick={() => setSelectedClientId(report.client.id)} className="text-left font-semibold text-blue-700 hover:underline dark:text-blue-300">{report.client.company_name}</button><span className="block text-xs text-slate-400">{report.client.cnpj || 'CNPJ não informado'}{!report.registered && ' · Sem cadastro vinculado'}</span></td>
          <td className="px-3 py-3 text-right text-emerald-600 dark:text-emerald-400">{report.delivered}</td><td className="px-3 py-3 text-right">{report.inProgress}</td><td className="px-3 py-3 text-right font-semibold text-rose-600 dark:text-rose-400">{report.cancelled}</td><td className="px-5 py-3 text-right">{formatRate(report.delivered, report.cancelled)}</td>
        </tr>)}</tbody>
      </table></div>}
      {!loading && uncataloguedFreightCount > 0 && <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">{uncataloguedFreightCount} frete{uncataloguedFreightCount === 1 ? '' : 's'} agrupado{uncataloguedFreightCount === 1 ? '' : 's'} pela empresa informada na rota, sem cadastro de cliente vinculado com segurança.</p>}
    </section>

    {selected && <section className={card} aria-label={`Fretes de ${selected.client.company_name}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">{selected.client.company_name}</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{selected.total} frete{selected.total === 1 ? '' : 's'} no período · clique em um número para ver os detalhes em Rotas.</p></div><button type="button" onClick={() => setSelectedClientId(null)} className="text-xs font-medium text-slate-500 hover:underline dark:text-slate-300">Fechar detalhes</button></div>
      {selected.total === 0 ? <p className="text-sm text-slate-500">Nenhum frete deste cliente no período.</p> : <div className="max-h-[500px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">{[...selected.routes].sort((a, b) => (getRouteOperationalDate(b)?.getTime() ?? 0) - (getRouteOperationalDate(a)?.getTime() ?? 0)).map(route => <div key={route.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[100px_minmax(0,1fr)_110px_110px] sm:items-center sm:gap-3">
        <Link href={`/rotas?route=${encodeURIComponent(route.id)}`} className="font-semibold text-blue-700 hover:underline dark:text-blue-300">Frete #{route.freight_id}</Link><span className="truncate text-slate-600 dark:text-slate-300">{route.origin}/{route.origin_state} → {route.destination}/{route.destination_state}</span><span className="text-xs text-slate-500 dark:text-slate-400">{formatDateDdMmYyyy(route.pickup_date) || 'Sem coleta'}</span><span className={route.status === 'cancelled' ? 'font-medium text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}>{routeStatusLabel(route.status)}</span>
      </div>)}</div>}
    </section>}
    <p className="text-xs text-slate-500 dark:text-slate-400">Os números usam os fretes visíveis para seu perfil. O período considera a data de coleta; na ausência, a data prevista de entrega. Documentação conta como em andamento. A taxa de sucesso considera apenas entregues e cancelados.</p>
  </div>
}
