import TvDashboard from './TvDashboard'
import { loadTvSummary } from '@/lib/tv/summary'

export const dynamic = 'force-dynamic'

export default async function TvPage() {
  return <TvDashboard initialSummary={await loadTvSummary()} />
}
