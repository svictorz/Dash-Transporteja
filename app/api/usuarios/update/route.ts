import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { isSuperAdminEmail, type DashboardUserRole } from '@/lib/utils/roles'

type AssignableRole = 'admin' | 'financeiro' | 'fiscal' | 'supervisor' | 'comercial' | 'operacional'

const ASSIGNABLE_ROLES: AssignableRole[] = ['admin', 'financeiro', 'fiscal', 'supervisor', 'comercial', 'operacional']

function normalizeRole(value: unknown): AssignableRole | undefined | null {
  if (value === undefined) return undefined
  if (typeof value !== 'string') return null
  return ASSIGNABLE_ROLES.includes(value as AssignableRole) ? (value as AssignableRole) : null
}


export async function POST(request: Request) {
  let payload: Record<string, unknown>
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Dados invalidos' }, { status: 400 })
  }

  const userId = typeof payload.userId === 'string' ? payload.userId : ''
  const role = normalizeRole(payload.role)
  const highPerformance = payload.highPerformance
  const performanceLeader = payload.performanceLeader

  if (!userId) {
    return NextResponse.json({ error: 'userId e obrigatorio' }, { status: 400 })
  }
  if (role === null) {
    return NextResponse.json({ error: 'Funcao invalida' }, { status: 400 })
  }
  if (highPerformance !== undefined && typeof highPerformance !== 'boolean') {
    return NextResponse.json({ error: 'Seleção de alta performance inválida' }, { status: 400 })
  }
  if (performanceLeader !== undefined && typeof performanceLeader !== 'boolean') {
    return NextResponse.json({ error: 'Destaque de liderança inválido' }, { status: 400 })
  }
  if (role === undefined && highPerformance === undefined && performanceLeader === undefined) {
    return NextResponse.json({ error: 'Nenhuma alteracao informada' }, { status: 400 })
  }

  const serverClient = createServerClient()
  const { data: { user: caller } } = await serverClient.auth.getUser()
  if (!caller) {
    return NextResponse.json({ error: 'Nao autorizado' }, { status: 403 })
  }

  const { data: callerProfile } = await serverClient.from('users').select('role').eq('id', caller.id).maybeSingle()
  const callerIsSuperAdmin = isSuperAdminEmail(caller.email)
  if (!callerIsSuperAdmin && callerProfile?.role !== 'admin') {
    return NextResponse.json({ error: 'Apenas administradores podem atribuir cargos e configurar os dashboards' }, { status: 403 })
  }
  if (role === 'admin' && !callerIsSuperAdmin) {
    return NextResponse.json({ error: 'Apenas o super admin pode promover outro usuário a administrador' }, { status: 403 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: 'Supabase nao configurado' }, { status: 500 })
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: target, error: targetError } = await admin
    .from('users')
    .select('id, email, role')
    .eq('id', userId)
    .single()

  if (targetError || !target) {
    return NextResponse.json({ error: targetError?.message ?? 'Usuario nao encontrado' }, { status: 404 })
  }

  if (target.email && isSuperAdminEmail(target.email) && role !== undefined && role !== 'admin') {
    return NextResponse.json({ error: 'Super admins nao podem deixar de ser administradores' }, { status: 400 })
  }

  const update: { role?: DashboardUserRole; high_performance?: boolean; performance_leader?: boolean } = {}
  if (role !== undefined) update.role = role as DashboardUserRole
  if (highPerformance !== undefined) update.high_performance = highPerformance
  if (performanceLeader !== undefined) update.performance_leader = performanceLeader

  const { data: savedProfile, error: updateError } = await admin
    .from('users')
    .update(update)
    .eq('id', userId)
    .select('id, email, name, role, high_performance, performance_leader, created_at')
    .single()

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 })
  }

  if (role !== undefined) {
    await admin.auth.admin.updateUserById(userId, { app_metadata: { role } })
  }

  return NextResponse.json({ user: savedProfile })
}
