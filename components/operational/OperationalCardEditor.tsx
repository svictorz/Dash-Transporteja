'use client'

import { useEffect, useRef, useState } from 'react'
import type { Route } from '@/lib/services/routes'
import { operationalDate } from '@/lib/utils/operational-kanban'
import { ROUTE_STATUS_OPTIONS, ROUTE_STATUS_LABELS } from '@/lib/constants/route-status'

const fields = [
  ['company_name', 'Cliente'], ['driver_name', 'Nome do motorista'], ['driver_phone', 'Telefone do motorista'],
  ['vehicle', 'Veículo'], ['plate', 'Placa'], ['weight', 'Peso'], ['origin', 'Origem'], ['origin_state', 'UF de origem'],
  ['destination', 'Destino'], ['destination_state', 'UF de destino'], ['pickup_date', 'Data de coleta'], ['estimated_delivery', 'Entrega prevista'], ['observation', 'Observações'],
] as const
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100'

export default function OperationalCardEditor({ route, onSave, onClose }: { route: Route; onSave: (fields: Record<string, string>, status?: Route['status']) => Promise<void>; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(([key]) => [key, key === 'pickup_date' || key === 'estimated_delivery' ? operationalDate(route[key]) ?? '' : route[key] ?? ''])))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState(route.status)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-labelledby="operational-edit-title" onCancel={event => { event.preventDefault(); if (!busy) onClose() }} className="w-[min(94vw,640px)] max-h-[90vh] rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
    <h2 id="operational-edit-title" className="text-lg font-semibold">Editar frete #{route.freight_id}</h2>
    <form className="mt-5" onSubmit={async event => {
      event.preventDefault(); setError(''); setBusy(true)
      try {
        const changed = Object.fromEntries(fields.filter(([key]) => values[key] !== (key === 'pickup_date' || key === 'estimated_delivery' ? operationalDate(route[key]) ?? '' : route[key] ?? '')).map(([key]) => [key, values[key]]))
        if (Object.keys(changed).length || status !== route.status) await onSave(changed, status !== route.status ? status : undefined)
        onClose()
      } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível salvar.') }
      finally { setBusy(false) }
    }}>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-medium sm:col-span-2">Status do frete<select className={input} value={status} onChange={event => setStatus(event.target.value as Route['status'])}>{ROUTE_STATUS_OPTIONS.map(option => <option key={option} value={option}>{ROUTE_STATUS_LABELS[option]}</option>)}</select></label>
        {fields.map(([key, label]) => <label key={key} className={`grid gap-1 text-xs font-medium ${key === 'observation' ? 'sm:col-span-2' : ''}`}>{label}{key === 'observation' ? <textarea rows={3} maxLength={5000} className={input} value={values[key]} onChange={event => setValues(current => ({ ...current, [key]: event.target.value }))} /> : <input required={['origin', 'destination', 'origin_state', 'destination_state', 'plate', 'vehicle', 'weight'].includes(key)} maxLength={key.endsWith('_state') ? 2 : 250} type={key === 'pickup_date' || key === 'estimated_delivery' ? 'date' : 'text'} className={input} value={values[key]} onChange={event => setValues(current => ({ ...current, [key]: event.target.value }))} />}</label>)}</fieldset>
      {status === 'cancelled' && <p className="mt-3 text-xs text-rose-600">Ao cancelar, este frete sai do quadro e deixa de compor os totais de performance e metas.</p>}
      {error && <p role="alert" className="mt-4 text-sm text-rose-600">{error}</p>}
      <div className="mt-5 flex justify-end gap-3"><button type="button" onClick={onClose} disabled={busy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancelar</button><button type="submit" disabled={busy} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Salvando…' : 'Salvar alterações'}</button></div>
    </form>
  </dialog>
}
