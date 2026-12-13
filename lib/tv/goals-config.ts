import 'server-only'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

export type TvGoalsConfig = {
  periods: [number, number, number, number]
  teams: { A: { gross: number; net: number }; B: { gross: number; net: number } }
}

export const DEFAULT_TV_GOALS: TvGoalsConfig = {
  periods: [600_000, 1_800_000, 3_600_000, 7_200_000],
  teams: { A: { gross: 600_000, net: 120_000 }, B: { gross: 600_000, net: 120_000 } },
}

const file = path.join(process.cwd(), 'data', 'tv-goals.json')

export function validTvGoals(value: unknown): value is TvGoalsConfig {
  if (!value || typeof value !== 'object') return false
  const config = value as TvGoalsConfig
  const validAmount = (amount: unknown) => typeof amount === 'number' && Number.isFinite(amount) && amount > 0 && amount <= 1_000_000_000
  return Array.isArray(config.periods) && config.periods.length === 4 && config.periods.every(validAmount) &&
    !!config.teams && ['A', 'B'].every(team => validAmount(config.teams[team as 'A' | 'B']?.gross) && validAmount(config.teams[team as 'A' | 'B']?.net))
}

export async function loadTvGoals(): Promise<TvGoalsConfig> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, 'utf8'))
    return validTvGoals(parsed) ? parsed : DEFAULT_TV_GOALS
  } catch { return DEFAULT_TV_GOALS }
}

export async function saveTvGoals(config: TvGoalsConfig): Promise<void> {
  if (!validTvGoals(config)) throw new Error('Metas inválidas.')
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(config, null, 2) + '\n', 'utf8')
}
