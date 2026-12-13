'use client'

import { useEffect, useState } from 'react'
import { Settings2, X } from 'lucide-react'
import type { TvSummary } from '@/lib/tv/summary'
import type { TvGoalsConfig } from '@/lib/tv/goals-config'

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const pct = (value: number, target: number) => target > 0 ? Math.round(value / target * 100) : 0

function Progress({ value, target, color }: { value: number; target: number; color: 'cyan' | 'green' | 'status' }) {
  const percent = pct(value, target)
  const fill = color === 'cyan' ? 'bg-cyan-400' : color === 'green' ? 'bg-emerald-400' : percent >= 100 ? 'bg-emerald-400' : 'bg-rose-400'
  return <div className="h-3 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={Math.min(percent, 100)} aria-valuemin={0} aria-valuemax={100}>
    <div className={`h-full rounded-full transition-all duration-700 ${fill}`} style={{ width: `${Math.min(percent, 100)}%` }} />
  </div>
}

export default function TvDashboard({ initialSummary }: { initialSummary: TvSummary }) {
  const [summary, setSummary] = useState(initialSummary)
  const [refreshError, setRefreshError] = useState(false)
  const [canEditGoals, setCanEditGoals] = useState(false)
  const [editingGoals, setEditingGoals] = useState(false)
  const [goalDraft, setGoalDraft] = useState<TvGoalsConfig | null>(null)
  const [savingGoals, setSavingGoals] = useState(false)
  const [goalError, setGoalError] = useState('')
  useEffect(() => {
    void fetch('/api/tv/goals', { cache: 'no-store' }).then(async response => {
      if (response.ok) { setCanEditGoals(true); setGoalDraft(await response.json() as TvGoalsConfig) }
    }).catch(() => {})
  }, [])
  const saveGoals = async () => {
    if (!goalDraft) return
    setSavingGoals(true); setGoalError('')
    try {
      const response = await fetch('/api/tv/goals', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(goalDraft) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Não foi possível salvar as metas.')
      const refreshed = await fetch('/api/tv/summary', { cache: 'no-store' })
      if (!refreshed.ok) throw new Error('Metas salvas, mas não foi possível atualizar a TV.')
      setSummary(await refreshed.json() as TvSummary)
      setEditingGoals(false)
    } catch (error) { setGoalError(error instanceof Error ? error.message : 'Não foi possível salvar as metas.') }
    finally { setSavingGoals(false) }
  }
  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const response = await fetch('/api/tv/summary', { cache: 'no-store' })
        if (!response.ok) throw new Error('Falha na atualização')
        const next = await response.json() as TvSummary
        if (active) { setSummary(next); setRefreshError(false) }
      } catch { if (active) setRefreshError(true) }
    }
    const timer = window.setInterval(refresh, 60_000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])
  const updatedAt = new Date(summary.updatedAt)

  return <main className="min-h-screen bg-[#121434] px-5 py-5 text-slate-50 lg:px-8 lg:py-6">
    <div className="mx-auto flex max-w-[1920px] flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm font-semibold uppercase tracking-[0.28em] text-cyan-400">JCN Transportes</p><h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Painel de resultados</h1></div>
        <div className="flex items-center gap-3"><div className="text-right"><p className="text-sm text-slate-300">{summary.source === 'demo' ? 'Demonstração · dados fictícios' : 'Dados do sistema'}</p><p className="text-sm text-slate-400">{refreshError ? 'Atualização indisponível · exibindo última leitura' : 'Atualização automática a cada minuto'} · {updatedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}</p></div>{canEditGoals && <button type="button" onClick={() => setEditingGoals(true)} aria-label="Editar metas da TV" title="Editar metas" className="rounded-lg border border-white/20 p-2 text-slate-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"><Settings2 className="h-5 w-5" /></button>}</div>
      </header>

      <section aria-label="Metas" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        {summary.goals.map((goal) => {
          const achieved = goal.achieved
          const percentage = pct(achieved, goal.target)
          return <article key={goal.label} className="rounded-2xl border border-white/5 bg-[#25294f] p-4 shadow-xl lg:p-5">
            <div className="flex items-start justify-between gap-3"><h2 className="text-base font-semibold text-slate-200 lg:text-lg">{goal.label}</h2><span className={`rounded-full px-2.5 py-1 text-sm font-bold ${percentage >= 100 ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/15 text-rose-300'}`}>{percentage}%</span></div>
            <p className="mt-3 text-2xl font-bold tabular-nums lg:text-4xl">{money.format(achieved)}</p><p className="mt-1 text-sm text-slate-400">de {money.format(goal.target)}</p>
            <div className="mt-5"><Progress value={achieved} target={goal.target} color="status" /></div>
            <p className={`mt-3 text-sm font-medium ${percentage >= 100 ? 'text-emerald-300' : 'text-rose-300'}`}>{percentage >= 100 ? `Meta superada em ${money.format(achieved - goal.target)}` : `Faltam ${money.format(goal.target - achieved)}`}</p>
          </article>
        })}
      </section>

      <section aria-label="Times" className="grid gap-5 lg:grid-cols-2">
        {summary.teams.map(team => {
          const gross = team.grossMonth
          const net = team.netMonth
          const daysInMonth = new Date(updatedAt.getFullYear(), updatedAt.getMonth() + 1, 0).getDate()
          const periods = [
            { label: 'Hoje', gross: team.grossToday, net: team.netToday, target: team.grossGoal / daysInMonth, netTarget: team.netGoal / daysInMonth },
            { label: 'Semana', gross: team.grossWeek, net: team.netWeek, target: team.grossGoal * 7 / daysInMonth, netTarget: team.netGoal * 7 / daysInMonth },
            { label: '15 dias', gross: team.grossFortnight, net: team.netFortnight, target: team.grossGoal * 15 / daysInMonth, netTarget: team.netGoal * 15 / daysInMonth },
            { label: 'Mês', gross, net, target: team.grossGoal, netTarget: team.netGoal },
          ]
          return <article key={team.id} className="flex flex-col rounded-2xl border border-white/5 bg-[#25294f] p-5 shadow-xl lg:min-h-0 lg:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4"><div><p className="text-sm uppercase tracking-[0.2em] text-cyan-400">Equipe comercial</p><h2 className="text-3xl font-bold">Time {team.id}</h2></div><p className="max-w-xs text-right text-sm leading-relaxed text-slate-300">{team.members.join(' · ')}</p></div>
            <div className="grid grid-cols-2 gap-3 border-b border-white/10 py-5 lg:grid-cols-4 lg:gap-4" aria-label={`Indicadores do Time ${team.id}`}>
              {periods.map(({ label, gross: grossValue, net: netValue, target, netTarget }) => <section key={label} aria-label={`${label}: faturamento e lucro`} className="rounded-xl bg-[#1d2144] p-3">
                <h3 className="mb-3 text-center text-sm font-semibold text-slate-200">{label}</h3>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { label: 'Faturamento', value: grossValue, target, color: 'bg-cyan-400', textColor: 'text-cyan-300' },
                    { label: 'Lucro', value: netValue, target: netTarget, color: 'bg-emerald-400', textColor: 'text-emerald-300' },
                  ].map(metric => {
                    const percentage = pct(metric.value, metric.target)
                    return <div key={metric.label} className="flex min-w-0 flex-col items-center text-center">
                      <p className="min-h-8 text-[10px] font-semibold tabular-nums text-white sm:text-xs">{money.format(metric.value)}</p>
                      <div className="flex h-24 w-full max-w-16 items-end overflow-hidden rounded-t-md bg-white/5" role="progressbar" aria-label={`${label} ${metric.label}`} aria-valuenow={Math.min(percentage, 100)} aria-valuemin={0} aria-valuemax={100}>
                        <div className={`w-full rounded-t-md transition-[height] duration-700 ${metric.color}`} style={{ height: `${Math.min(percentage, 100)}%` }} />
                      </div>
                      <p className={`mt-2 text-[11px] font-semibold ${metric.textColor}`}>{metric.label}</p>
                      <p className="text-xs tabular-nums text-slate-400">{percentage}%</p>
                    </div>
                  })}
                </div>
              </section>)}
            </div>
            <div className="grid grid-cols-[repeat(2,minmax(0,7rem))] justify-center gap-1 border-t border-white/10 pt-5" aria-label={`Faturamento do Time ${team.id}`}>
              {[
                { label: 'Faturamento bruto', value: gross, target: team.grossGoal, color: 'bg-cyan-400', textColor: 'text-cyan-300' },
                { label: 'Faturamento líquido', value: net, target: team.netGoal, color: 'bg-emerald-400', textColor: 'text-emerald-300' },
              ].map(({ label, value, target, color, textColor }) => {
                const percentage = pct(value, target)
                return <div key={label} className="flex min-w-0 flex-col items-center text-center">
                  <p className="text-lg font-bold tabular-nums text-white">{money.format(value)}</p>
                  <div className="mt-2 flex h-28 w-24 max-w-full items-end overflow-hidden rounded-t-md bg-white/5" role="progressbar" aria-label={label} aria-valuenow={Math.min(percentage, 100)} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`w-full rounded-t-md transition-[height] duration-700 ${color}`} style={{ height: `${Math.min(percentage, 100)}%` }} />
                  </div>
                  <p className={`mt-2 text-sm font-semibold ${textColor}`}>{label}</p>
                  <p className="text-sm font-bold tabular-nums">{percentage}%</p>
                  <p className="text-xs text-slate-400">Meta: {money.format(target)}</p>
                </div>
              })}
            </div>
          </article>
        })}
      </section>
      <footer className="flex items-center justify-between text-sm text-slate-400"><span>{summary.source === 'demo' ? 'Valores ilustrativos para visualização do layout' : 'Totais consolidados por equipe'}</span><span>{updatedAt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })}</span></footer>
    </div>
    {editingGoals && goalDraft && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setEditingGoals(false)}><form onSubmit={event => { event.preventDefault(); void saveGoals() }} onClick={event => event.stopPropagation()} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-[#25294f] p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold">Editar metas da TV</h2><button type="button" onClick={() => setEditingGoals(false)} aria-label="Fechar" className="rounded-lg p-2 hover:bg-white/10"><X className="h-5 w-5" /></button></div><p className="mb-4 text-sm text-slate-300">Valores em reais. As mudanças aparecem na TV após salvar.</p><div className="grid gap-3 sm:grid-cols-2">{['Mês', 'Trimestre', 'Semestre', 'Ano'].map((label, index) => <label key={label} className="grid gap-1 text-sm">Meta do {label.toLowerCase()}<input type="number" min="1" step="0.01" required value={goalDraft.periods[index]} onChange={event => setGoalDraft(previous => previous ? { ...previous, periods: previous.periods.map((value, i) => i === index ? Number(event.target.value) : value) as TvGoalsConfig['periods'] } : previous)} className="rounded-lg border border-white/20 bg-[#1d2144] px-3 py-2 text-white" /></label>)}</div>{(['A', 'B'] as const).map(team => <div key={team} className="mt-5 border-t border-white/10 pt-4"><h3 className="mb-3 font-semibold">Time {team}</h3><div className="grid gap-3 sm:grid-cols-2">{([['gross', 'Faturamento bruto'], ['net', 'Lucro líquido']] as const).map(([field, label]) => <label key={field} className="grid gap-1 text-sm">{label}<input type="number" min="1" step="0.01" required value={goalDraft.teams[team][field]} onChange={event => setGoalDraft(previous => previous ? { ...previous, teams: { ...previous.teams, [team]: { ...previous.teams[team], [field]: Number(event.target.value) } } } : previous)} className="rounded-lg border border-white/20 bg-[#1d2144] px-3 py-2 text-white" /></label>)}</div></div>)}{goalError && <p role="alert" className="mt-4 text-sm text-rose-300">{goalError}</p>}<div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setEditingGoals(false)} className="rounded-lg border border-white/20 px-4 py-2 text-sm">Cancelar</button><button type="submit" disabled={savingGoals} className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-[#121434] disabled:opacity-50">{savingGoals ? 'Salvando...' : 'Salvar metas'}</button></div></form></div>}
  </main>
}
