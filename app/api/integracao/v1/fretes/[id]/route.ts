import { financialResetFields, ROUTE_UPDATE_FIELDS, validateFreightDetails } from '@/lib/integration/freight-write'
import { integrationJson } from '@/lib/integration/read-api'
import { authorizeIntegrationWrite, expectedUpdatedAt, readWriteJson, UUID_PATTERN, validateWriteFields } from '@/lib/integration/write-api'
import { FREIGHT_COLUMNS } from '@/lib/integration/columns'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const access = await authorizeIntegrationWrite(request)
  if (access.response) return access.response
  if (!UUID_PATTERN.test(params.id)) return integrationJson({ error: 'ID do frete inválido.' }, 400)
  const expected = expectedUpdatedAt(request)
  if (!expected) return integrationJson({ error: 'Envie X-Expected-Updated-At com o updated_at atual do frete.' }, 428)
  const body = await readWriteJson(request)
  if (body.response) return body.response
  const validated = validateWriteFields(body.value, ROUTE_UPDATE_FIELDS)
  if ('error' in validated) return integrationJson({ error: validated.error }, 400)
  if (!Object.keys(validated.data).length) return integrationJson({ error: 'Informe ao menos um campo para atualizar.' }, 400)
  const detailError = validateFreightDetails(validated.data, false, access.value.actor.role)
  if (detailError) return integrationJson({ error: detailError }, 400)

  const { client } = access.value
  const { data: existing, error: lookupError } = await client.from('routes').select('id').eq('id', params.id).maybeSingle()
  if (lookupError) return integrationJson({ error: 'Não foi possível consultar o frete.' }, 502)
  if (!existing) return integrationJson({ error: 'Frete não encontrado.' }, 404)
  const payload = { ...validated.data, ...financialResetFields(validated.data) }
  const { data, error } = await client.from('routes').update(payload).eq('id', params.id).eq('updated_at', expected).select(FREIGHT_COLUMNS).maybeSingle()
  if (error) {
    console.error('Erro ao atualizar frete pela integração:', error)
    return integrationJson({ error: 'Não foi possível atualizar o frete.' }, 502)
  }
  if (!data) return integrationJson({ error: 'O frete mudou desde a consulta. Recarregue e tente novamente.' }, 409)
  return integrationJson({ data })
}
