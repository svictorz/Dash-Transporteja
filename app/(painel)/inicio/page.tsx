'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRoutes } from '@/lib/hooks/useRoutes'
import { useAuthState } from '@/lib/hooks/useAuthState'
import { useCurrentUser } from '@/lib/hooks/useCurrentUser'
import { buildDashboardMetrics, dashboardMonthKey, dashboardPeriodRange, DASHBOARD_PERIODS, summarizeDashboardRoutes, type DashboardCustomRange, type DashboardPeriod } from '@/lib/utils/dashboard-metrics'
import BrandLoading from '@/components/transporteja/BrandLoading'
import { DashboardOverview } from '@/components/dashboard/DashboardOverview'
import { MonthlyGoalCard } from '@/components/dashboard/MonthlyGoalCard'
import type { GoalSeller, MonthlySalesGoal } from '@/lib/services/monthly-sales-goals'
import { isPerformanceSellerRole } from '@/lib/utils/roles'
import { filterRoutesByDateRange } from '@/lib/utils/route-period-filter'

const inputDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const initialCustomRange = (): DashboardCustomRange => {
  const today = new Date()
  return { start: inputDate(new Date(today.getFullYear(), today.getMonth(), 1)), end: inputDate(today) }
}

export default function InicioPage() {
  const { routes, loading, error, loadRoutes } = useRoutes()
  const { session, loading: authLoading } = useAuthState()
  const { user } = useCurrentUser()
  const [mounted, setMounted] = useState(false)
  const [showValues, setShowValues] = useState(false)
  const [period, setPeriod] = useState<DashboardPeriod>('month')
  const [customRange, setCustomRange] = useState<DashboardCustomRange>(initialCustomRange)
  const [customDraft, setCustomDraft] = useState<DashboardCustomRange>(initialCustomRange)
  const [customError, setCustomError] = useState<string | null>(null)
  const [now, setNow] = useState(() => new Date())
  const [monthlyGoals, setMonthlyGoals] = useState<MonthlySalesGoal[]>([])
  const [monthlySellers, setMonthlySellers] = useState<GoalSeller[]>([])
  const userId = session?.user?.id ?? null
  const isAdmin = user?.role === 'admin'
  const selectedGoalDate = useMemo(() => {
    if (period === 'lastMonth') return new Date(now.getFullYear(), now.getMonth() - 1, 1)
    if (period === 'custom') return new Date(`${customRange.end}T00:00:00`)
    return now
  }, [customRange.end, now, period])
  const selectedGoalMonth = dashboardMonthKey(selectedGoalDate)
  const periodGoalAvailable = period !== 'all' && (period !== 'custom' || customRange.start.slice(0, 7) === customRange.end.slice(0, 7))

  useEffect(() => {
    setMounted(true)
    try { setShowValues(localStorage.getItem('dashboard:showValues') !== 'false') }
    catch { setShowValues(true) }
    try {
      const saved = localStorage.getItem('dashboard:period')
      if (DASHBOARD_PERIODS.some(option => option.value === saved)) setPeriod(saved as DashboardPeriod)
    } catch {}
    try {
      const saved = localStorage.getItem('dashboard:customRange')
      if (saved) {
        const range = JSON.parse(saved) as DashboardCustomRange
        dashboardPeriodRange('custom', new Date(), range)
        setCustomRange(range)
        setCustomDraft(range)
      }
    } catch {}
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (mounted) { try { localStorage.setItem('dashboard:period', period) } catch {} }
  }, [mounted, period])
  const metrics = useMemo(() => buildDashboardMetrics(routes, userId, period, now, customRange), [routes, userId, period, now, customRange])
  const teamPeriod = useMemo(() => {
    const teamMemberIds = new Set(monthlySellers.filter(seller => isPerformanceSellerRole(seller.role)).map(seller => seller.id))
    if (!isAdmin && userId) teamMemberIds.add(userId)
    const amountRows = monthlyGoals.filter(goal => teamMemberIds.has(goal.user_id))
    const range = dashboardPeriodRange(period, now, customRange)
    const teamRoutes = filterRoutesByDateRange(routes.filter(route => route.created_by_user_id && teamMemberIds.has(route.created_by_user_id) && route.status !== 'cancelled'), range.start, range.end)
    const totals = summarizeDashboardRoutes(teamRoutes)
    return {
      revenue: totals.freight,
      netRevenue: totals.net,
      amount: periodGoalAvailable && amountRows.length ? amountRows.reduce((sum, goal) => sum + goal.amount, 0) : null,
      netAmount: periodGoalAvailable && amountRows.some(goal => goal.net_amount != null) ? amountRows.reduce((sum, goal) => sum + (goal.net_amount ?? 0), 0) : null,
    }
  }, [customRange, isAdmin, monthlyGoals, monthlySellers, now, period, periodGoalAvailable, routes, userId])
  const personalGoal = monthlyGoals.find(goal => goal.user_id === userId)
  function applyCustomRange() {
    try {
      dashboardPeriodRange('custom', now, customDraft)
      setCustomRange(customDraft)
      setCustomError(null)
      try { localStorage.setItem('dashboard:customRange', JSON.stringify(customDraft)) } catch {}
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : 'Informe um intervalo válido.')
    }
  }
  function toggleValues() {
    const next = !showValues
    setShowValues(next)
    try { localStorage.setItem('dashboard:showValues', String(next)) } catch {}
  }
  if (!mounted || authLoading || (loading && routes.length === 0)) return <BrandLoading fullScreen={false} />
  return <>
    {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">{error}</div>}
    <DashboardOverview metrics={metrics} showValues={showValues} onToggleValues={toggleValues} period={period} onPeriodChange={setPeriod} customRange={customRange} customDraft={customDraft} customError={customError} onCustomDraftChange={(field, value) => { setCustomDraft(previous => ({ ...previous, [field]: value })); setCustomError(null) }} onApplyCustomRange={applyCustomRange} refreshing={loading} onRefresh={() => { setNow(new Date()); void loadRoutes() }} teamGoal={{ amount: teamPeriod.amount, netAmount: teamPeriod.netAmount }} teamActual={{ revenue: teamPeriod.revenue, netRevenue: teamPeriod.netRevenue }} personalGoal={{ amount: personalGoal?.amount ?? null, netAmount: personalGoal?.net_amount ?? null }} personalActual={{ revenue: metrics.current.freight, netRevenue: metrics.current.net }} goal={<MonthlyGoalCard userId={userId} now={now} goalMonth={selectedGoalMonth} period={period} goalAvailable={periodGoalAvailable} revenue={metrics.current.freight} netRevenue={metrics.current.net} showValues={showValues} admin={isAdmin} onGoalsChange={(goals, sellers) => { setMonthlyGoals(goals); setMonthlySellers(sellers) }} />} />
  </>
}
