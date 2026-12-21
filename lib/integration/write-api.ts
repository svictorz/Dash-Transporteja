import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { validateCNPJ } from '@/lib/utils/validation'
import { authorizeIntegration, integrationClient, integrationJson } from './read-api'

export const UUID_PATTERN = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
const MAX_JSON_BYTES = 64 * 1024

type Actor = { id: string; role: string }
type WriteContext = { client: SupabaseClient; actor: Actor }
type WriteResult = { value: WriteContext; response?: never } | { response: NextResponse; value?: never }

export async function authorizeIntegrationWrite(request: Request): Promise<WriteResult> {
  const denied = authorizeIntegration(request)
  if (denied) return { response: denied }
  const actorId = request.headers.get('x-actor-user-id')?.trim() || ''
  if (!UUID_PATTERN.test(actorId)) return { response: integrationJson({ error: 'Envie X-Actor-User-Id com o ID do usuário JCN responsável.' }, 400) }
  const client = integrationClient()
  if (!client) return { response: integrationJson({ error: 'Banco de dados não configurado.' }, 503) }
  const { data: actor, error } = await client.from('users').select('id,role').eq('id', actorId).maybeSingle()
  if (error) return { response: integrationJson({ error: 'Não foi possível validar o usuário responsável.' }, 502) }
  if (!actor || actor.role === 'driver') return { response: integrationJson({ error: 'Usuário responsável não encontrado ou sem acesso ao painel.' }, 403) }
  return { value: { client, actor } }
}

type JsonResult = { value: Record<string, unknown>; response?: never } | { response: NextResponse; value?: never }

export async function readWriteJson(request: Request): Promise<JsonResult> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return { response: integrationJson({ error: 'Envie JSON com Content-Type: application/json.' }, 415) }
  }
  const declaredSize = Number(request.headers.get('content-length'))
  if (declaredSize > MAX_JSON_BYTES) return { response: integrationJson({ error: 'JSON acima de 64 KB.' }, 413) }
  try {
    const raw = await request.text()
    if (Buffer.byteLength(raw) > MAX_JSON_BYTES) return { response: integrationJson({ error: 'JSON acima de 64 KB.' }, 413) }
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('object required')
    return { value: value as Record<string, unknown> }
  } catch {
    return { response: integrationJson({ error: 'Corpo JSON inválido.' }, 400) }
  }
}

export type FieldRule = {
  kind: 'text' | 'state' | 'date' | 'number' | 'weight' | 'boolean' | 'cnpj' | 'uuid' | 'enum'
  max?: number
  nullable?: boolean
  values?: readonly string[]
}

export function validateWriteFields(input: Record<string, unknown>, rules: Record<string, FieldRule>): { data: Record<string, unknown> } | { error: string } {
  const data: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(input)) {
    const rule = rules[name]
    if (!rule) return { error: `Campo não permitido: ${name}.` }
    if (value === null) {
      if (!rule.nullable) return { error: `${name} não aceita null.` }
      data[name] = null
      continue
    }
    if (rule.kind === 'boolean') {
      if (typeof value !== 'boolean') return { error: `${name} deve ser booleano.` }
      data[name] = value
      continue
    }
    if (rule.kind === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value >= 1_000_000_000) return { error: `${name} deve ser um número não negativo.` }
      data[name] = value
      continue
    }
    if (rule.kind === 'weight') {
      const text = typeof value === 'number' ? String(value) : value
      if (typeof text !== 'string' || !/^\d+(?:[.,]\d+)?$/.test(text.trim()) || Number(text.trim().replace(',', '.')) <= 0) return { error: 'weight deve ser um peso em kg maior que zero.' }
      data[name] = text.trim().replace(',', '.')
      continue
    }
    if (typeof value !== 'string') return { error: `${name} deve ser texto.` }
    const text = value.trim()
    if (text.length > (rule.max ?? 255)) return { error: `${name} excede o tamanho permitido.` }
    if (rule.kind === 'state') {
      if (!/^[A-Za-z]{2}$/.test(text)) return { error: `${name} deve conter uma UF com duas letras.` }
      data[name] = text.toUpperCase()
    } else if (rule.kind === 'date') {
      if (text && !isIsoDate(text)) return { error: `${name} deve estar em AAAA-MM-DD.` }
      data[name] = text
    } else if (rule.kind === 'cnpj') {
      const result = validateCNPJ(text)
      if (!result.valid) return { error: `${name}: ${result.error || 'CNPJ inválido'}.` }
      data[name] = result.formatted
    } else if (rule.kind === 'uuid') {
      if (!UUID_PATTERN.test(text)) return { error: `${name} deve ser um UUID válido.` }
      data[name] = text
    } else if (rule.kind === 'enum') {
      if (!rule.values?.includes(text)) return { error: `${name} deve ser um dos valores: ${rule.values?.join(', ')}.` }
      data[name] = text
    } else {
      data[name] = text
    }
  }
  return { data }
}

function isIsoDate(text: string): boolean {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!parts) return false
  const year = Number(parts[1]), month = Number(parts[2]), day = Number(parts[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() + 1 === month && date.getUTCDate() === day
}

export function expectedUpdatedAt(request: Request): string | null {
  const value = request.headers.get('x-expected-updated-at')?.trim() || ''
  return /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value)) ? value : null
}
