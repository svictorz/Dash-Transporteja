import { createHash, timingSafeEqual } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0', Vary: 'Authorization' }

export function integrationJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export function authorizeIntegration(request: Request): NextResponse | null {
  const expected = process.env.INTEGRATION_API_KEY_SHA256?.trim()
  if (!expected || !/^[a-f\d]{64}$/i.test(expected)) {
    return integrationJson({ error: 'Integração não configurada.' }, 503)
  }

  const header = request.headers.get('authorization') || ''
  const match = /^Bearer ([A-Za-z\d_-]{32,256})$/.exec(header)
  if (!match) return integrationJson({ error: 'Chave de integração inválida.' }, 401)

  const actual = createHash('sha256').update(match[1]).digest()
  const configured = Buffer.from(expected, 'hex')
  if (!timingSafeEqual(actual, configured)) {
    return integrationJson({ error: 'Chave de integração inválida.' }, 401)
  }
  return null
}

export function integrationClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}

export function integrationPage(url: string) {
  const search = new URL(url).searchParams
  const page = Number(search.get('page') || 1)
  const limit = Number(search.get('limit') || 50)
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) return null
  const updatedSince = search.get('updated_since')
  if (updatedSince && (!/^\d{4}-\d{2}-\d{2}T/.test(updatedSince) || Number.isNaN(Date.parse(updatedSince)))) return null
  return { page, limit, updatedSince: updatedSince ? new Date(updatedSince).toISOString() : null }
}

export async function listIntegrationTable(request: Request, table: 'routes' | 'clients' | 'users', columns: string) {
  const denied = authorizeIntegration(request)
  if (denied) return denied
  const pagination = integrationPage(request.url)
  if (!pagination) return integrationJson({ error: 'Use page de 1 a 10000, limit de 1 a 100 e updated_since em ISO 8601.' }, 400)
  const client = integrationClient()
  if (!client) return integrationJson({ error: 'Banco de dados não configurado.' }, 503)

  const start = (pagination.page - 1) * pagination.limit
  let query = client.from(table).select(columns).order('created_at', { ascending: true }).order('id', { ascending: true }).range(start, start + pagination.limit)
  if (pagination.updatedSince) query = query.gte('updated_at', pagination.updatedSince)
  const { data, error } = await query
  if (error) {
    console.error(`Erro na API de integração (${table}):`, error)
    return integrationJson({ error: 'Não foi possível consultar os dados.' }, 502)
  }
  const records = data || []
  return integrationJson({ data: records.slice(0, pagination.limit), pagination: { page: pagination.page, limit: pagination.limit, has_more: records.length > pagination.limit } })
}
