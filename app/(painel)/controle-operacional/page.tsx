'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, CalendarDays, CheckCircle2, Clock3, RefreshCw, Truck, UserRound, Search, Pencil, ArrowUpRight, MapPin, SlidersHorizontal } from 'lucide-react'
import { useRoutes } from '@/lib/hooks/useRoutes'
import { useCurrentUser } from '@/lib/hooks/useCurrentUser'
import type { Route } from '@/lib/services/routes'
import OperationalCardEditor from '@/components/operational/OperationalCardEditor'
import FinancialRouteDetails from '@/components/finance/FinancialRouteDetails'
import { today, dateLabel } from '@/lib/finance/domain'
import { matchesOperationalDates, operationalColumn, operationalDate, type OperationalColumn, type OperationalDateField } from '@/lib/utils/operational-kanban'
import { ROUTE_STATUS_OPTIONS, ROUTE_STATUS_LABELS } from '@/lib/constants/route-status'

const columns = [
  { id: 'waiting', title: 'Aguardando motoristas', icon: UserRound, color: 'text-slate-600 dark:text-slate-300', dot: 'bg-slate-400' },
  { id: 'scheduled', title: 'Programado', icon: CalendarDays, color: 'text-violet-700 dark:text-violet-300', dot: 'bg-violet-500' },
  { id: 'transit', title: 'Em Trânsito', icon: Truck, color: 'text-blue-700 dark:text-blue-300', dot: 'bg-blue-500' },
  { id: 'late', title: 'Atrasados', icon: AlertTriangle, color: 'text-rose-700 dark:text-rose-300', dot: 'bg-rose-500' },
  { id: 'finished', title: 'Finalizados', icon: CheckCircle2, color: 'text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500' },
] as const
const input = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'

export default function OperationalControlPage() {
  const { routes, loading, error, loadRoutes, applyRoute, lastSyncedAt } = useRoutes()
  const { user } = useCurrentUser()
  const isAdmin = user?.role === 'admin'
  const [editing, setEditing] = useState<Route | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [dropTarget, setDropTarget] = useState<OperationalColumn | null>(null)
  const saveLock = useRef(false)
  const [date, setDate] = useState(today)
  const [field, setField] = useState<OperationalDateField>('pickup_date')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [search, setSearch] = useState('')
  useEffect(() => {
    const timer = window.setInterval(() => { setDate(today()) }, 60_000)
    return () => window.clearInterval(timer)
  }, [])
  const invalidRange = !!start && !!end && start > end
  const grouped = useMemo(() => {
    const groups: Record<OperationalColumn, typeof routes> = { waiting: [], scheduled: [], transit: [], late: [], finished: [] }
    if (invalidRange) return groups
    const query = search.trim().toLocaleLowerCase('pt-BR')
    for (const route of routes) {
      const column = operationalColumn(route, date)
      if (!column || !matchesOperationalDates(route, field, start, end)) continue
      if (query && ![route.freight_id, route.company_name, route.origin, route.destination, route.driver_name].join(' ').toLocaleLowerCase('pt-BR').includes(query)) continue
      groups[column].push(route)
    }
    Object.values(groups).forEach(list => list.sort((a, b) => (operationalDate(a.estimated_delivery) ?? '9999').localeCompare(operationalDate(b.estimated_delivery) ?? '9999')))
    return groups
  }, [routes, date, field, start, end, search, invalidRange])
  const count = Object.values(grouped).reduce((sum, list) => sum + list.length, 0)

  const saveCard = async (route: Route, target?: OperationalColumn, fields?: Record<string, string>, status?: Route['status']) => {
    if (!isAdmin || saveLock.current) throw new Error('Aguarde a gravação em andamento.')
    saveLock.current = true; setSaving(true); setActionError(''); setNotice('')
    try {
      const response = await fetch('/api/controle-operacional', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: route.id, updatedAt: route.updated_at, target, fields, status }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Não foi possível salvar o cartão.')
      applyRoute(result.route)
      setNotice(status === 'cancelled' ? 'Frete cancelado. Ele foi retirado do quadro operacional.' : 'Frete atualizado com sucesso.')
    } finally { saveLock.current = false; setSaving(false) }
  }
  const moveCard = async (route: Route, target: OperationalColumn) => {
    if (operationalColumn(route, date) === target) return
    try { await saveCard(route, target) }
    catch (err) { setActionError(err instanceof Error ? err.message : 'Não foi possível mover o cartão.') }
  }
  const changeStatus = async (route: Route, status: Route['status']) => {
    try { await saveCard(route, undefined, undefined, status) }
    catch (err) { setActionError(err instanceof Error ? err.message : 'Não foi possível alterar o status.') }
  }

  return <div className="operational-board mx-auto max-w-[1800px] space-y-5 pb-4 text-slate-900 dark:text-slate-100">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-2xl font-semibold tracking-tight">Controle Operacional</h1><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Da programação à entrega, acompanhe cada frete.</p></div>
      <div className="flex items-center gap-3"><span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"><strong className="font-semibold tabular-nums">{count}</strong> fretes no quadro</span><button type="button" onClick={() => void loadRoutes()} disabled={loading} aria-label="Atualizar quadro operacional" className={`${input} !p-2.5`}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></button></div>
    </header>
    <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <label className="grid gap-1 text-xs font-medium text-slate-500">Filtrar pela data de<select value={field} onChange={event => setField(event.target.value as OperationalDateField)} className={input}><option value="pickup_date">Coleta</option><option value="estimated_delivery">Entrega prevista</option></select></label>
      <label className="grid gap-1 text-xs font-medium text-slate-500">De<input type="date" value={start} onChange={event => setStart(event.target.value)} className={input} /></label>
      <label className="grid gap-1 text-xs font-medium text-slate-500">Até<input type="date" value={end} min={start || undefined} onChange={event => setEnd(event.target.value)} className={input} /></label>
      <button type="button" className={`${input} hover:bg-slate-50 dark:hover:bg-slate-800`} onClick={() => { setStart(date); setEnd(date) }}>Hoje</button>
      <button type="button" className="rounded-lg px-2 py-2 text-xs font-medium text-slate-500 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500" onClick={() => { setStart(''); setEnd(''); setSearch('') }}>Limpar filtros</button>
      <label className="relative grid min-w-56 flex-1 gap-1 text-xs font-medium text-slate-500">Buscar frete<div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" /><input type="search" placeholder="Frete, cliente, cidade ou motorista" value={search} onChange={event => setSearch(event.target.value)} className={`${input} w-full pl-9`} /></div></label>
    </div>
    {invalidRange && <p role="alert" className="text-sm text-rose-600">A data final deve ser igual ou posterior à data inicial.</p>}
    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400"><p className="flex items-center gap-1.5"><SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />{isAdmin ? 'Arraste para mover · edite os detalhes em cada cartão' : 'Fretes organizados por etapa da operação'}</p>{lastSyncedAt && <span>Atualizado às {lastSyncedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}</div>
    {actionError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{actionError}</p>}
    {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error} <button type="button" onClick={() => void loadRoutes()} className="underline">Tentar novamente</button></div>}
    {loading && !routes.length ? <p role="status" className="py-12 text-center text-sm text-slate-500">Carregando os fretes…</p> : <div className="operational-scroll overflow-x-auto pb-3" role="region" aria-label="Quadro Kanban operacional" tabIndex={0}>
      <div className="grid min-w-[1180px] grid-cols-5 items-start gap-3">
        {columns.map(column => <section key={column.id} aria-label={column.title}
          onDragOver={event => { if (isAdmin && !saving) { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropTarget(column.id) } }}
          onDrop={event => {
            if (!isAdmin || saving) return
            event.preventDefault(); setDropTarget(null)
            const route = routes.find(item => item.id === event.dataTransfer.getData('text/plain'))
            if (route) void moveCard(route, column.id)
          }}
          className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100/60 transition-colors dark:border-slate-700 dark:bg-slate-800/40 ${dropTarget === column.id ? 'ring-2 ring-blue-500 bg-blue-50/50' : ''}`}>
          <header className="flex min-h-[74px] items-center justify-between gap-2 border-b border-slate-200/70 bg-white/75 px-3.5 py-4 dark:border-slate-700 dark:bg-slate-900/70"><h2 className="flex items-center gap-2 text-xs font-semibold"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 ${column.color}`}><column.icon className="h-4 w-4" aria-hidden="true" /></span>{column.title}</h2><span className={`flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-100 px-1.5 text-[11px] font-semibold tabular-nums dark:bg-slate-800 ${column.color}`}>{grouped[column.id].length}</span></header>
          <div className="operational-scroll max-h-[calc(100vh-360px)] min-h-[220px] space-y-3 overflow-y-auto p-2.5">
            {!grouped[column.id].length && <div className="flex min-h-[196px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 px-4 text-center dark:border-slate-700"><column.icon className="h-6 w-6 text-slate-300 dark:text-slate-600" aria-hidden="true" /><p className="text-xs text-slate-500">Nenhum frete nesta etapa.</p></div>}
            {grouped[column.id].map(route => <article key={route.id} draggable={isAdmin && !saving && !editing}
              onDragStart={event => { event.dataTransfer.setData('text/plain', route.id); event.dataTransfer.effectAllowed = 'move' }}
              onDragEnd={() => setDropTarget(null)}
              className={`overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-900 ${isAdmin && !saving ? 'cursor-grab active:cursor-grabbing' : ''}`}>
              <div className="space-y-3.5 p-3.5">
                <div className="flex items-center justify-between gap-2"><strong className="text-sm font-semibold tracking-tight">#{route.freight_id}</strong><span className={`inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2 py-1 text-[10px] font-medium dark:bg-slate-800 ${column.color}`}><span className={`h-1.5 w-1.5 rounded-full ${column.dot}`} />{ROUTE_STATUS_LABELS[route.status]}</span></div>
                <div><p className="truncate text-xs font-medium text-slate-600 dark:text-slate-300" title={route.company_name || ''}>{route.company_name || 'Cliente não informado'}</p>{route.freight_type && <span className="mt-1 block text-[10px] text-slate-400">{route.freight_type}</span>}</div>
                <div className="relative space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60"><span className="absolute bottom-6 left-[18px] top-6 border-l border-dashed border-slate-300 dark:border-slate-600" aria-hidden="true" /><p className="relative flex items-start gap-2.5 text-xs font-medium"><span className="mt-1 h-2 w-2 shrink-0 rounded-full border-2 border-blue-500 bg-white dark:bg-slate-900" aria-hidden="true" /><span className="break-words">{route.origin}{route.origin_state && <span className="font-normal text-slate-400"> / {route.origin_state}</span>}</span></p><p className="relative flex items-start gap-2 text-xs font-medium"><MapPin className="h-3 w-3 shrink-0 bg-slate-50 text-slate-500 dark:bg-slate-800" aria-hidden="true" /><span className="break-words">{route.destination}{route.destination_state && <span className="font-normal text-slate-400"> / {route.destination_state}</span>}</span></p></div>
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"><UserRound className="h-3 w-3 text-slate-400" aria-hidden="true" /></span><span className="truncate" title={route.driver_name || undefined}>{route.driver_name || (route.driver_id ? 'Motorista vinculado' : 'Motorista a definir')}</span></div>
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800"><div><span className="mb-1 flex items-center gap-1 text-[10px] text-slate-400"><CalendarDays className="h-3 w-3" aria-hidden="true" />Coleta</span><span className="font-medium tabular-nums">{operationalDate(route.pickup_date) ? dateLabel(operationalDate(route.pickup_date)!) : 'A definir'}</span></div><div className={column.id === 'late' ? 'text-rose-600 dark:text-rose-400' : ''}><span className={`mb-1 flex items-center gap-1 text-[10px] ${column.id === 'late' ? 'text-rose-500' : 'text-slate-400'}`}><Clock3 className="h-3 w-3" aria-hidden="true" />{column.id === 'late' ? 'Entrega atrasada' : 'Entrega'}</span><span className="font-medium tabular-nums">{operationalDate(route.estimated_delivery) ? dateLabel(operationalDate(route.estimated_delivery)!) : 'A definir'}</span></div></div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800"><button type="button" onClick={() => setDetailsId(route.id)} className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400">Ver detalhes<ArrowUpRight className="h-3 w-3" aria-hidden="true" /></button>{isAdmin && <button type="button" disabled={saving} onClick={() => { setActionError(''); setEditing(route) }} aria-label={`Editar frete ${route.freight_id}`} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 dark:hover:bg-slate-800"><Pencil className="h-3.5 w-3.5" /></button>}</div>
                {isAdmin && <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <label className="grid gap-1 text-[11px] text-slate-500">Status do frete<select disabled={saving} value={route.status} onChange={event => void changeStatus(route, event.target.value as Route['status'])} className={`${input} w-full`}>{ROUTE_STATUS_OPTIONS.map(option => <option key={option} value={option}>{ROUTE_STATUS_LABELS[option]}</option>)}</select></label>
                </div>}
              </div>
            </article>)}
          </div>
        </section>)}
      </div>
    </div>}
    <p className="text-xs text-slate-500">{lastSyncedAt ? `Última consulta: ${lastSyncedAt.toLocaleTimeString('pt-BR')}. ` : ''}Atualização automática a cada minuto. Finalizados inclui entregues e fretes em documentação.</p>
    {editing && <OperationalCardEditor route={editing} onSave={(fields, status) => saveCard(editing, undefined, fields, status)} onClose={() => setEditing(null)} />}
    {detailsId && routes.find(route => route.id === detailsId) && <FinancialRouteDetails route={routes.find(route => route.id === detailsId)!} showValues={true} editHref={isAdmin ? `/rotas?route=${encodeURIComponent(detailsId)}` : undefined} onClose={() => setDetailsId(null)} />}
  </div>
}
