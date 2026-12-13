'use client'

import { Loader2, Target } from 'lucide-react'
import { useEffect } from 'react'
import { useMonthlySalesGoals } from '@/lib/hooks/useMonthlySalesGoals'
import type { GoalSeller, MonthlySalesGoal } from '@/lib/services/monthly-sales-goals'
import { dashboardMonthKey, monthlyGoalProgress, type DashboardPeriod } from '@/lib/utils/dashboard-metrics'
import { formatBRL } from '@/lib/utils/freight-financials'

const progressTone = (percentage: number | null) => percentage !== null && percentage >= 80
  ? 'text-emerald-600 dark:text-emerald-300'
  : 'text-rose-600 dark:text-rose-300'

const gaugeArc = (radius: number, progress: number) => {
  const angle = Math.PI * Math.max(0, Math.min(100, progress)) / 100
  const endX = 120 - radius * Math.cos(angle)
  const endY = 120 - radius * Math.sin(angle)
  return `M ${120 - radius} 120 A ${radius} ${radius} 0 0 1 ${endX} ${endY}`
}

export function MonthlyGoalView({ revenue, amount, netRevenue, netAmount, monthLabel, loading, error, onRetry, showValues = true, goalLabel = 'Sua meta' }: {
  revenue: number; amount: number | null; netRevenue: number; netAmount: number | null; monthLabel: string; loading: boolean; error: string | null; onRetry?: () => void;
  showValues?: boolean; goalLabel?: string;
}) {
  const progress = monthlyGoalProgress(revenue, amount)
  const netProgress = monthlyGoalProgress(netRevenue, netAmount)
  const netMargin = revenue > 0 ? netRevenue / revenue * 100 : null
  return <section className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-700 dark:bg-slate-900 sm:p-6">
    <div className="flex items-start justify-between"><div><h2 className="text-sm font-semibold">Meta mensal</h2><p className="mt-1 text-xs capitalize text-slate-500 dark:text-slate-400">{monthLabel}</p></div><Target className="h-4 w-4 text-slate-400" aria-hidden="true" /></div>
    {!showValues ? <div className="flex h-[250px] items-center justify-center text-sm text-slate-500 dark:text-slate-400">Valores da meta ocultos</div> : loading ? <div className="flex h-[182px] items-center justify-center gap-2 text-xs text-slate-500" role="status"><Loader2 className="h-4 w-4 animate-spin" />Carregando meta...</div> : error ? <div className="py-8 text-center"><p role="alert" className="text-xs text-rose-600 dark:text-rose-300">{error}</p><button type="button" onClick={onRetry} className="mt-3 text-xs font-medium text-blue-600 hover:underline">Tentar novamente</button></div> : <>
      <div className="relative mx-auto mt-6 max-w-[250px]" role="img" aria-label={`Faturamento: ${progress.percentage === null ? 'meta não definida' : `${progress.percentage.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da meta atingida`}. Lucro líquido: ${netProgress.percentage === null ? 'meta não definida' : `${netProgress.percentage.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da meta atingida`}`}>
        <svg viewBox="0 0 240 142" className="w-full" aria-hidden="true"><path d={gaugeArc(96, 100)} fill="none" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="15" strokeLinecap="round" />{progress.gauge > 0 && <path d={gaugeArc(96, progress.gauge)} fill="none" stroke={progress.percentage !== null && progress.percentage >= 80 ? '#22c55e' : '#ef4444'} strokeWidth="15" strokeLinecap="round" />}<path d={gaugeArc(76, 100)} fill="none" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="11" strokeLinecap="round" />{netProgress.gauge > 0 && <path d={gaugeArc(76, netProgress.gauge)} fill="none" stroke={netProgress.percentage !== null && netProgress.percentage >= 80 ? '#22c55e' : '#ef4444'} strokeWidth="11" strokeLinecap="round" />}</svg>
        <div className="absolute inset-x-0 bottom-2 text-center"><strong className={`text-3xl font-semibold tracking-tight ${progressTone(progress.percentage)}`}>{progress.percentage === null ? '—' : `${progress.percentage.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}</strong><p className={`mt-1 text-[11px] font-medium ${progressTone(progress.percentage)}`}>Faturamento {progress.percentage === null ? 'sem meta' : 'atingido'}</p><p className={`mt-1 text-[11px] font-medium ${progressTone(netProgress.percentage)}`}>Lucro líquido {netProgress.percentage !== null ? `${netProgress.percentage.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% da meta` : netMargin === null ? 'sem meta de lucro' : `${netMargin.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% do faturamento`}</p></div>
      </div>
      <div className="mt-3 border-b border-slate-100 pb-3 text-xs dark:border-slate-800">
        <p className="flex justify-between gap-3"><span className={progressTone(netProgress.percentage)}>Meta de lucro</span><strong className="tabular-nums">{netAmount != null && netAmount > 0 ? formatBRL(netAmount) : 'A definir'}</strong></p>
        <p className="mt-2 flex justify-between gap-3"><span className={progressTone(netProgress.percentage)}>Lucro líquido</span><strong className="tabular-nums">{formatBRL(netRevenue)}</strong></p>
        <p className="mt-2 flex justify-between gap-3"><span className={progressTone(netProgress.percentage)}>Falta atingir</span><strong className="tabular-nums">{netProgress.remaining === null ? '—' : formatBRL(netProgress.remaining)}</strong></p>
      </div>
      <div className="mt-3 text-xs">
        <p className="flex justify-between gap-3"><span className={progressTone(progress.percentage)}>Meta do mês</span><strong className="tabular-nums">{amount != null && amount > 0 ? formatBRL(amount) : 'A definir'}</strong></p>
        <p className="mt-2 flex justify-between gap-3"><span className={progressTone(progress.percentage)}>{goalLabel}</span><strong className="tabular-nums">{formatBRL(revenue)}</strong></p>
        <p className="mt-2 flex justify-between gap-3"><span className={progressTone(progress.percentage)}>Falta atingir</span><strong className="tabular-nums">{progress.remaining === null ? '—' : formatBRL(progress.remaining)}</strong></p>
      </div>
      {(progress.percentage === null || netProgress.percentage === null) && <p className="mt-4 text-[11px] leading-relaxed text-slate-400">O administrador define suas metas individuais para cada mês.</p>}
    </>}
  </section>
}

export function MonthlyGoalCard({ userId, now, goalMonth = dashboardMonthKey(now), period, goalAvailable = true, revenue, netRevenue, showValues = true, admin = false, onGoalsChange }: { userId: string | null; now: Date; goalMonth?: string; period: DashboardPeriod; goalAvailable?: boolean; revenue: number; netRevenue: number; showValues?: boolean; admin?: boolean; onGoalsChange?: (goals: MonthlySalesGoal[], sellers: GoalSeller[]) => void }) {
  const month = goalMonth
  const { goals, sellers, loading, error, refresh } = useMonthlySalesGoals(userId, month, admin, now.getTime())
  useEffect(() => { onGoalsChange?.(goals, sellers) }, [goals, sellers, onGoalsChange])
  const goal = goals.find(goal => goal.user_id === userId)
  const goalDate = new Date(`${month}T00:00:00`)
  const periodLabels: Record<DashboardPeriod, string> = { '7d': 'Últimos 7 dias', '15d': 'Últimos 15 dias', month: 'Este mês', lastMonth: 'Mês passado', all: 'Todo o período', custom: 'Intervalo personalizado' }
  return <MonthlyGoalView revenue={revenue} amount={goalAvailable ? goal?.amount ?? null : null} netRevenue={netRevenue} netAmount={goalAvailable ? goal?.net_amount ?? null : null} monthLabel={`${goalDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })} · ${periodLabels[period]}`} loading={loading} error={error} showValues={showValues} goalLabel={period === 'month' ? 'Sua meta' : 'Faturamento do período'} onRetry={() => void refresh()} />
}
