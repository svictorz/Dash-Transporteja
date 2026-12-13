'use client'

import { useCallback, useEffect, useState } from 'react'

type Progress = { revenue: number; goal: number | null; month: string; role: string | null }

export default function BonusProgress() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/bonus-progress', { cache: 'no-store' })
      if (!response.ok) throw new Error('Falha ao carregar progresso')
      setProgress(await response.json() as Progress)
    } catch { setProgress(null) }
  }, [])

  useEffect(() => {
    void load()
    const timer = window.setInterval(() => { void load() }, 60_000)
    window.addEventListener('focus', load)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', load) }
  }, [load])

  const goal = progress?.goal
  const percentage = goal && goal > 0 ? progress!.revenue / goal * 100 : null
  const coordinator = progress?.role === 'supervisor' || progress?.role === 'coordenador'
  const milestones = coordinator
    ? [{ label: '80% · R$ 1.000', threshold: 80 }, { label: '100% · R$ 1.250', threshold: 100 }]
    : [{ label: 'R$ 500', threshold: goal ? 500 / goal * 100 : 80 }, { label: 'R$ 800', threshold: goal ? 800 / goal * 100 : 100 }, { label: 'R$ 1.200', threshold: goal ? 1200 / goal * 100 : 120 }]
  return <div className="min-w-0 w-full shrink-0 sm:w-48 xl:w-64" aria-label="Progresso mensal para bonificação">
    <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
      <span>Bonificação mensal</span><span>{percentage === null ? 'Meta a definir' : `${Math.round(percentage)}%`}</span>
    </div>
    <div className="relative h-2 rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-valuenow={Math.min(120, Math.max(0, Math.round(percentage ?? 0)))} aria-valuemin={0} aria-valuemax={120} aria-label="Percentual da meta individual">
      <div className="h-full rounded-full bg-blue-500 transition-all" style={{ width: `${Math.min(100, Math.max(0, (percentage ?? 0) / 120 * 100))}%` }} />
      {milestones.map(({ threshold }, index) => <span key={index} className={`absolute top-1/2 h-3 w-0.5 -translate-y-1/2 ${percentage !== null && percentage >= threshold ? 'bg-emerald-500' : 'bg-slate-500'}`} style={{ left: `${Math.min(threshold / 120 * 100, 100)}%` }} />)}
    </div>
    <div className="mt-1 flex justify-between text-[10px] text-slate-500 dark:text-slate-400"><span>0</span>{milestones.map(({ label, threshold }, index) => <span key={index} className={percentage !== null && percentage >= threshold ? 'font-semibold text-emerald-600 dark:text-emerald-400' : ''}>{label}</span>)}</div>
  </div>
}
