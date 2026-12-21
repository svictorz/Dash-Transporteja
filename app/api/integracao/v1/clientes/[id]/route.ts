import { CLIENT_WRITE_FIELDS, validateClientDetails } from '@/lib/integration/client-write'
import { integrationJson } from '@/lib/integration/read-api'
import { authorizeIntegrationWrite, expectedUpdatedAt, readWriteJson, UUID_PATTERN, validateWriteFields } from '@/lib/integration/write-api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COLUMNS = 'id,created_by_user_id,company_name,cnpj,responsible,whatsapp,email,address,extension,city,neighborhood,state,created_at,updated_at'

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const access = await authorizeIntegrationWrite(request)
  if (access.response) return access.response
  if (!UUID_PATTERN.test(params.id)) return integrationJson({ error: 'ID do cliente inválido.' }, 400)
  const expected = expectedUpdatedAt(request)
  if (!expected) return integrationJson({ error: 'Envie X-Expected-Updated-At com o updated_at atual do cliente.' }, 428)
  const body = await readWriteJson(request)
  if (body.response) return body.response
  const validated = validateWriteFields(body.value, CLIENT_WRITE_FIELDS)
  if ('error' in validated) return integrationJson({ error: validated.error }, 400)
  if (!Object.keys(validated.data).length) return integrationJson({ error: 'Informe ao menos um campo para atualizar.' }, 400)
  const detailError = validateClientDetails(validated.data, false)
  if (detailError) return integrationJson({ error: detailError }, 400)

  const { client } = access.value
  const { data: existing, error: lookupError } = await client.from('clients').select('id').eq('id', params.id).maybeSingle()
  if (lookupError) return integrationJson({ error: 'Não foi possível consultar o cliente.' }, 502)
  if (!existing) return integrationJson({ error: 'Cliente não encontrado.' }, 404)
  const { data, error } = await client.from('clients').update(validated.data).eq('id', params.id).eq('updated_at', expected).select(COLUMNS).maybeSingle()
  if (error) {
    console.error('Erro ao atualizar cliente pela integração:', error)
    return integrationJson({ error: error.code === '23505' ? 'CNPJ já está em uso.' : 'Não foi possível atualizar o cliente.' }, error.code === '23505' ? 409 : 502)
  }
  if (!data) return integrationJson({ error: 'O cliente mudou desde a consulta. Recarregue e tente novamente.' }, 409)
  return integrationJson({ data })
}
