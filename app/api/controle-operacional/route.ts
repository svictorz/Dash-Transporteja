import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { today, validDate } from '@/lib/finance/domain'
import type { Route } from '@/lib/services/routes'
import { statusForOperationalMove, type OperationalColumn } from '@/lib/utils/operational-kanban'
import { ROUTE_STATUS_OPTIONS } from '@/lib/constants/route-status'

const editable = ['company_name', 'origin', 'origin_state', 'destination', 'destination_state', 'pickup_date', 'estimated_delivery', 'driver_name', 'driver_phone', 'vehicle', 'plate', 'weight', 'observation'] as const
const columns: OperationalColumn[] = ['waiting', 'scheduled', 'transit', 'late', 'finished']

export async function PATCH(request: Request) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Entre novamente no sistema.' }, { status: 401 })
  const { data: profile } = await supabase.from('users').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Apenas administradores podem editar e mover cartões.' }, { status: 403 })

  let body: { id?: unknown; updatedAt?: unknown; target?: unknown; fields?: unknown; status?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Dados inválidos.' }, { status: 400 }) }
  if (typeof body.id !== 'string' || typeof body.updatedAt !== 'string' || (body.target !== undefined && !columns.includes(body.target as OperationalColumn))) return NextResponse.json({ error: 'Frete ou coluna inválidos.' }, { status: 400 })
  if (body.status !== undefined && (!ROUTE_STATUS_OPTIONS.includes(body.status as Route['status']) || body.target !== undefined)) return NextResponse.json({ error: 'Status inválido.' }, { status: 400 })
  const fields = body.fields ?? {}
  if (typeof fields !== 'object' || fields === null || Array.isArray(fields)) return NextResponse.json({ error: 'Campos inválidos.' }, { status: 400 })
  const patch: Record<string, string> = {}
  for (const [key, value] of Object.entries(fields)) {
    if (!editable.includes(key as typeof editable[number]) || typeof value !== 'string' || value.length > (key === 'observation' ? 5000 : 250)) return NextResponse.json({ error: 'Campo não permitido ou valor inválido.' }, { status: 400 })
    const text = value.trim()
    if (['pickup_date', 'estimated_delivery'].includes(key) && text && !validDate(text)) return NextResponse.json({ error: 'Confira as datas informadas.' }, { status: 400 })
    if (['origin', 'destination', 'vehicle', 'plate', 'weight'].includes(key) && !text) return NextResponse.json({ error: 'Preencha os campos obrigatórios.' }, { status: 400 })
    if (['origin_state', 'destination_state'].includes(key) && !/^[a-z]{2}$/i.test(text)) return NextResponse.json({ error: 'Informe a UF com duas letras.' }, { status: 400 })
    patch[key] = key.endsWith('_state') || key === 'plate' ? text.toUpperCase() : text
  }
  if (!Object.keys(patch).length && body.target === undefined && body.status === undefined) return NextResponse.json({ error: 'Nenhuma alteração informada.' }, { status: 400 })
  const { data: current, error: readError } = await supabase.from('routes').select('*').eq('id', body.id).maybeSingle()
  if (readError) return NextResponse.json({ error: 'Não foi possível consultar o frete.' }, { status: 500 })
  if (!current) return NextResponse.json({ error: 'Frete não encontrado.' }, { status: 404 })
  if (current.updated_at !== body.updatedAt) return NextResponse.json({ error: 'Este frete foi alterado. Atualize o quadro antes de salvar.' }, { status: 409 })
  if (current.status === 'cancelled') return NextResponse.json({ error: 'Fretes cancelados não podem ser movidos neste quadro.' }, { status: 400 })
  if (body.target !== undefined) {
    try { patch.status = statusForOperationalMove({ ...current, ...patch } as Route, body.target as OperationalColumn, today()) }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Movimentação inválida.' }, { status: 400 }) }
  }
  if (body.status !== undefined) patch.status = body.status as Route['status']
  const { data: saved, error: saveError } = await supabase.from('routes').update(patch).eq('id', body.id).eq('updated_at', body.updatedAt).select('*').maybeSingle()
  if (saveError) return NextResponse.json({ error: 'Não foi possível salvar o frete. Tente novamente.' }, { status: 500 })
  if (!saved) return NextResponse.json({ error: 'Este frete foi alterado. Atualize o quadro e tente novamente.' }, { status: 409 })
  return NextResponse.json({ saved: true, route: saved })
}
