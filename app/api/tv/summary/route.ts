import { NextResponse } from 'next/server'
import { loadTvSummary } from '@/lib/tv/summary'

export const dynamic = 'force-dynamic'

export async function GET() {
  // This public route serves demo totals only. Add an authorization check
  // before wiring loadTvSummary to any real Supabase financial data.
  const summary = await loadTvSummary()
  return NextResponse.json(summary, { headers: { 'Cache-Control': 'no-store' } })
}
