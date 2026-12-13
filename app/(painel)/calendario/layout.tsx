'use client'

import { useCurrentUser } from '@/lib/hooks/useCurrentUser'
import { canViewCalendar } from '@/lib/utils/roles'
import BrandLoading from '@/components/transporteja/BrandLoading'

export default function CalendarLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, refresh } = useCurrentUser()
  if (loading) return <BrandLoading fullScreen={false} message="Verificando acesso ao Calendário…" />
  if (!canViewCalendar(user?.role)) return <section className="rounded-xl border border-slate-200 bg-white p-6 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
    <h1 className="text-xl font-semibold">Calendário</h1>
    <p className="mt-2 text-sm">{user?.roleResolved ? 'Disponível para Administrador, Fiscal, Financeiro e Operacional.' : 'Não foi possível confirmar suas permissões. Tente novamente.'}</p>
    {!user?.roleResolved && <button type="button" onClick={() => void refresh()} className="mt-4 text-sm font-semibold text-blue-600 underline">Tentar novamente</button>}
  </section>
  return children
}
