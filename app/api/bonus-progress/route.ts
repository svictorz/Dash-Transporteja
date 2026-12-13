import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { dashboardMonthKey, dashboardFreightValue } from '@/lib/utils/dashboard-metrics'
import { getRouteOperationalDate } from '@/lib/utils/route-period-filter'
import type { Route } from '@/lib/services/routes'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = createServerClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })

  const now = new Date()
  const month = dashboardMonthKey(now)
  const { data: goal, error: goalError } = await supabase.from('monthly_sales_goals')
    .select('amount').eq('user_id', user.id).eq('month', month).maybeSingle()
  if (goalError) return NextResponse.json({ error: 'Não foi possível carregar a meta' }, { status: 500 })

  let revenue = 0
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('routes')
      .select('freight_value,nf_value,status,pickup_date,estimated_delivery,created_at')
      .eq('created_by_user_id', user.id).range(from, from + 999)
    if (error) return NextResponse.json({ error: 'Não foi possível carregar os fretes' }, { status: 500 })
    for (const route of data ?? []) {
      const date = getRouteOperationalDate(route)
      if (route.status !== 'cancelled' && date && dashboardMonthKey(date) === month) revenue += dashboardFreightValue(route as Route)
    }
    if (!data || data.length < 1000) break
  }

  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).maybeSingle()
  return NextResponse.json({ revenue, goal: goal?.amount ?? null, month, role: profile?.role ?? null }, { headers: { 'Cache-Control': 'private, no-store' } })
}
