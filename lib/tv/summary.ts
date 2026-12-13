export type TvGoal = { label: string; target: number; achieved: number }
export type TvTeam = {
  id: 'A' | 'B'
  members: string[]
  netProfit: number
  netToday: number
  netWeek: number
  netFortnight: number
  grossToday: number
  grossWeek: number
  grossFortnight: number
  grossMonth: number
  netMonth: number
  grossGoal: number
  netGoal: number
}
export type TvSummary = { updatedAt: string; source: 'demo' | 'supabase'; goals: TvGoal[]; teams: TvTeam[] }

// The TV contract deliberately contains team totals only. Never add seller-level
// amounts, freight records or ranking fields to this response.
const teams = [
  { id: 'A', members: ['Ana Martins', 'Bruno Costa', 'Carla Ribeiro', 'Diego Alves'] },
  { id: 'B', members: ['Elisa Rocha', 'Felipe Santos', 'Gabriela Lima', 'Henrique Melo'] },
] as const

export function getDemoTvSummary(now = new Date(), goals: TvGoalsConfig = DEFAULT_TV_GOALS): TvSummary {
  const minute = now.getMinutes()
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime()
  const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1).getTime()
  const semesterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 6) * 6, 1).getTime()
  const yearStart = new Date(now.getFullYear(), 0, 1).getTime()
  const totals = [0, 0, 0, 0]
  const result = teams.map(team => {
    const sum = { today: 0, week: 0, fortnight: 0, month: 0, net: 0, netToday: 0, netWeek: 0, netFortnight: 0 }
    // Aggregate directly by team; no seller-level performance is generated.
    for (let index = team.id === 'A' ? 0 : 1; index < 260; index += 2) {
      const date = day - ((index * 17) % 180) * 86_400_000
      const gross = 3900 + ((index * 877 + minute * 31) % 6700)
      const net = Math.round(gross * (0.18 + (index % 5) * 0.014))
      if (date >= yearStart) totals[3] += gross
      if (date >= semesterStart) totals[2] += gross
      if (date >= quarterStart) totals[1] += gross
      if (date >= monthStart) { totals[0] += gross; sum.month += gross; sum.net += net }
      if (date >= day - 14 * 86_400_000) { sum.fortnight += gross; sum.netFortnight += net }
      if (date >= day - 6 * 86_400_000) { sum.week += gross; sum.netWeek += net }
      if (date >= day) { sum.today += gross; sum.netToday += net }
    }
    return {
      id: team.id, members: [...team.members], netProfit: sum.net,
      netToday: sum.netToday, netWeek: sum.netWeek, netFortnight: sum.netFortnight,
      grossToday: sum.today, grossWeek: sum.week, grossFortnight: sum.fortnight,
      grossMonth: sum.month, netMonth: sum.net, grossGoal: goals.teams[team.id].gross, netGoal: goals.teams[team.id].net,
    }
  })
  const targets = goals.periods
  return {
    updatedAt: now.toISOString(), source: 'demo',
    goals: ['Meta do mês', 'Meta do trimestre', 'Meta do semestre', 'Meta anual'].map((label, index) => ({ label, target: targets[index], achieved: totals[index] })),
    teams: result,
  }
}

export async function loadTvSummary(now = new Date()): Promise<TvSummary> {
  // Supabase integration point: replace this call with a server-side aggregate
  // query after team membership and goal rules are defined. Return this same
  // TvSummary shape and authorize the request before exposing real values.
  return getDemoTvSummary(now, await loadTvGoals())
}
import { DEFAULT_TV_GOALS, loadTvGoals, type TvGoalsConfig } from './goals-config'
