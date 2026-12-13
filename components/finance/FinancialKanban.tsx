'use client'

import { useMemo, useState } from 'react'
import { CalendarDays, CreditCard, Truck } from 'lucide-react'
import type { Route } from '@/lib/services/routes'
import { formatBRL, getRouteDriverTotalValue } from '@/lib/utils/freight-financials'
import { formatDateDdMmYyyy } from '@/lib/utils/date-format'
import FinancialRouteDetails from '@/components/finance/FinancialRouteDetails'

export const PAYMENT_STAGES = ['Pendente', '50%', '70%', '100%'] as const
type PaymentStage = typeof PAYMENT_STAGES[number]
type PaymentField = 'payment_status' | 'driver_payment_status'

function stage(value: string | null | undefined): PaymentStage {
  return PAYMENT_STAGES.includes(value as PaymentStage) ? value as PaymentStage : 'Pendente'
}

function paidAmount(total: number, value: string | null | undefined): number {
  return total * (Number.parseInt(stage(value), 10) || 0) / 100
}

const colors: Record<PaymentStage, string> = {
  Pendente: 'border-amber-400 text-amber-700 dark:text-amber-300',
  '50%': 'border-blue-400 text-blue-700 dark:text-blue-300',
  '70%': 'border-violet-400 text-violet-700 dark:text-violet-300',
  '100%': 'border-emerald-400 text-emerald-700 dark:text-emerald-300',
}

export default function FinancialKanban({ routes, showValues, ownerName, onChange }: {
  routes: Route[]
  showValues: boolean
  ownerName: (route: Route) => string
  onChange: (route: Route, field: PaymentField, value: PaymentStage) => Promise<void>
}) {
  const [savingId, setSavingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [dropTarget, setDropTarget] = useState<PaymentStage | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const details = routes.find(route => route.id === detailsId) || null
  const grouped = useMemo(() => Object.fromEntries(PAYMENT_STAGES.map(value => [value, routes.filter(route => stage(route.payment_status) === value)])) as Record<PaymentStage, Route[]>, [routes])
  const money = (amount: number) => showValues ? formatBRL(amount) : 'R$ ••••'

  const change = async (route: Route, field: PaymentField, value: PaymentStage) => {
    if (savingId || stage(route[field]) === value) return
    setSavingId(route.id)
    setError('')
    try { await onChange(route, field, value) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível atualizar o pagamento.') }
    finally { setSavingId(null) }
  }

  return <div className="space-y-3">
    <p className="text-xs text-slate-500 dark:text-slate-400">Arraste o cartão ou use o seletor para atualizar o pagamento do cliente. O pagamento do motorista é ajustado no próprio cartão.</p>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="operational-scroll overflow-x-auto pb-3" role="region" aria-label="Kanban financeiro" tabIndex={0}>
      <div className="grid min-w-[1000px] grid-cols-4 items-start gap-3">
        {PAYMENT_STAGES.map(value => <section key={value} aria-label={`Pagamento do cliente ${value}`}
          onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDropTarget(value) }}
          onDragLeave={() => setDropTarget(null)}
          onDrop={event => { event.preventDefault(); setDropTarget(null); const route = routes.find(item => item.id === event.dataTransfer.getData('text/plain')); if (route) void change(route, 'payment_status', value) }}
          className={`overflow-hidden rounded-2xl border bg-slate-100/60 dark:border-slate-700 dark:bg-slate-800/40 ${dropTarget === value ? 'ring-2 ring-blue-500' : 'border-slate-200'}`}>
          <header className={`flex items-center justify-between border-b-2 bg-white px-4 py-3.5 text-sm font-semibold dark:bg-slate-900 ${colors[value]}`}><span>{value === 'Pendente' ? 'Pendente' : `${value} pago`}</span><span className="rounded-md bg-slate-100 px-2 py-1 text-xs tabular-nums dark:bg-slate-800">{grouped[value].length}</span></header>
          <div className="operational-scroll max-h-[calc(100vh-330px)] min-h-[220px] space-y-3 overflow-y-auto p-2.5">
            {grouped[value].length === 0 && <p className="py-12 text-center text-xs text-slate-500">Nenhum frete nesta etapa.</p>}
            {grouped[value].map(route => {
              const freight = Number(route.freight_value ?? route.nf_value ?? 0)
              const driver = getRouteDriverTotalValue(route)
              return <article key={route.id} draggable={!savingId} onDragStart={event => { event.dataTransfer.setData('text/plain', route.id); event.dataTransfer.effectAllowed = 'move' }} onDragEnd={() => setDropTarget(null)} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2"><strong className="text-sm">Frete #{route.freight_id}</strong><span className="text-slate-500">{route.status === 'cancelled' ? 'Cancelado' : route.freight_type || 'Frete'}</span></div>
                <p className="truncate font-medium" title={route.company_name || ''}>{route.company_name || 'Cliente não informado'}</p>
                <p className="truncate text-[11px] text-slate-500" title={ownerName(route)}>Responsável: {ownerName(route)}</p>
                <p className="truncate text-slate-500">{route.origin}/{route.origin_state} → {route.destination}/{route.destination_state}</p>
                <div className="grid grid-cols-2 gap-2 border-y border-slate-100 py-2 dark:border-slate-800"><p><CalendarDays className="mb-1 h-3.5 w-3.5 text-blue-500" />Coleta<br /><strong>{formatDateDdMmYyyy(route.pickup_date) || 'A definir'}</strong></p><p><Truck className="mb-1 h-3.5 w-3.5 text-blue-500" />Entrega<br /><strong>{formatDateDdMmYyyy(route.estimated_delivery) || 'A definir'}</strong></p></div>
                <div className="space-y-1"><p className="flex items-center gap-1 font-semibold"><CreditCard className="h-3.5 w-3.5" />Cliente</p><p>Forma: {route.payment_type || 'Não informada'}</p><p>Pago: <strong>{money(paidAmount(freight, route.payment_status))}</strong> de {money(freight)}</p></div>
                <div className="space-y-1 border-t border-slate-100 pt-2 dark:border-slate-800"><p className="font-semibold">Motorista: {route.driver_name || 'A definir'}</p><p>Forma: {route.driver_payment_type || 'Não informada'}</p><p>Pago: <strong>{money(paidAmount(driver, route.driver_payment_status))}</strong> de {money(driver)}</p></div>
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                  <label className="grid gap-1 text-[11px] text-slate-500">Cliente<select aria-label={`Pagamento do cliente do frete ${route.freight_id}`} disabled={!!savingId} value={stage(route.payment_status)} onChange={event => void change(route, 'payment_status', event.target.value as PaymentStage)} className="min-w-0 rounded-md border border-slate-200 bg-white px-1 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">{PAYMENT_STAGES.map(option => <option key={option}>{option}</option>)}</select></label>
                  <label className="grid gap-1 text-[11px] text-slate-500">Motorista<select aria-label={`Pagamento do motorista do frete ${route.freight_id}`} disabled={!!savingId} value={stage(route.driver_payment_status)} onChange={event => void change(route, 'driver_payment_status', event.target.value as PaymentStage)} className="min-w-0 rounded-md border border-slate-200 bg-white px-1 py-1.5 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">{PAYMENT_STAGES.map(option => <option key={option}>{option}</option>)}</select></label>
                </div>
                <button type="button" onClick={() => setDetailsId(route.id)} className="text-[11px] font-medium text-blue-600 hover:underline">Ver detalhes →</button>
              </article>
            })}
          </div>
        </section>)}
      </div>
    </div>
    {details && <FinancialRouteDetails route={details} owner={ownerName(details)} showValues={showValues} editHref={`/rotas?route=${encodeURIComponent(details.id)}`} onClose={() => setDetailsId(null)} />}
  </div>
}
