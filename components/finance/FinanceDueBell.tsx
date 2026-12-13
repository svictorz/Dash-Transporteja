'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell } from 'lucide-react'
import { useCurrentUser } from '@/lib/hooks/useCurrentUser'
import { isSuperAdminEmail } from '@/lib/utils/roles'
import { loadFinance } from '@/lib/services/internal-finance'
import { dateLabel, money } from '@/lib/finance/domain'
import { financeDueAlerts, type DueAlert } from '@/lib/finance/due-alerts'

export default function FinanceDueBell() {
  const { user } = useCurrentUser()
  const allowed = !!user && (user.role === 'admin' || user.role === 'financeiro' || isSuperAdminEmail(user.email))
  const [alerts, setAlerts] = useState<DueAlert[]>([])
  const [open, setOpen] = useState(false)
  const refresh = useCallback(async () => {
    if (!allowed) return
    try { setAlerts(financeDueAlerts((await loadFinance()).data)) }
    catch { setAlerts([]) }
  }, [allowed])

  useEffect(() => {
    if (!allowed) { setAlerts([]); return }
    void refresh()
    const timer = window.setInterval(() => { void refresh() }, 60_000)
    const onFocus = () => { void refresh() }
    window.addEventListener('focus', onFocus)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', onFocus) }
  }, [allowed, refresh])

  if (!allowed) return null
  return <div className="relative">
    <button type="button" onClick={() => setOpen(value => !value)} aria-label={`Avisos financeiros: ${alerts.length}`} aria-expanded={open} className="relative rounded-xl p-2 text-gray-600 hover:bg-white/50 dark:text-slate-300 dark:hover:bg-white/10">
      <Bell className="h-5 w-5" />
      {alerts.length > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold text-white">{alerts.length}</span>}
    </button>
    {open && <div className="absolute right-0 z-50 mt-2 w-[min(90vw,360px)] rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <h2 className="text-sm font-semibold">Vencimentos financeiros</h2>
      {alerts.length ? <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto">{alerts.map(({ transaction, label }) => <li key={transaction.id} className="rounded-lg border border-slate-100 p-2 text-xs dark:border-slate-700"><span className="font-semibold text-rose-600">{label}</span><span className="block font-medium">{transaction.description}</span><span className="text-slate-500">{dateLabel(transaction.date)} · {money(-transaction.amount)}</span></li>)}</ul> : <p className="mt-3 text-xs text-slate-500">Nenhuma conta vencida ou com aviso para hoje.</p>}
      <Link href="/financeiro" onClick={() => setOpen(false)} className="mt-3 block text-xs font-semibold text-blue-600">Abrir Financeiro</Link>
    </div>}
  </div>
}
