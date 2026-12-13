import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { loadTvGoals, saveTvGoals, validTvGoals } from '@/lib/tv/goals-config'

export const dynamic = 'force-dynamic'

async function isAdmin() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const { data } = await supabase.from('users').select('role').eq('id', user.id).maybeSingle()
  return data?.role === 'admin'
}

export async function GET() {
  if (!await isAdmin()) return NextResponse.json({ error: 'Acesso restrito a administradores.' }, { status: 403 })
  return NextResponse.json(await loadTvGoals(), { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function PUT(request: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: 'Apenas administradores podem editar as metas.' }, { status: 403 })
  let config: unknown
  try { config = await request.json() } catch { return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 }) }
  if (!validTvGoals(config)) return NextResponse.json({ error: 'Informe valores positivos para todas as metas.' }, { status: 400 })
  try { await saveTvGoals(config) }
  catch { return NextResponse.json({ error: 'Não foi possível salvar as metas neste servidor.' }, { status: 500 }) }
  return NextResponse.json({ saved: true }, { headers: { 'Cache-Control': 'private, no-store' } })
}
