import { listIntegrationTable } from '@/lib/integration/read-api'
import { integrationJson } from '@/lib/integration/read-api'
import { CLIENT_CREATE_FIELDS, validateClientDetails } from '@/lib/integration/client-write'
import { authorizeIntegrationWrite, readWriteJson, validateWriteFields } from '@/lib/integration/write-api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COLUMNS = 'id,created_by_user_id,company_name,cnpj,responsible,whatsapp,email,address,extension,city,neighborhood,state,created_at,updated_at'

export async function GET(request: Request) {
  return listIntegrationTable(request, 'clients', COLUMNS)
}

export async function POST(request: Request) {
  const access = await authorizeIntegrationWrite(request)
  if (access.response) return access.response
  const body = await readWriteJson(request)
  if (body.response) return body.response
  const validated = validateWriteFields(body.value, CLIENT_CREATE_FIELDS)
  if ('error' in validated) return integrationJson({ error: validated.error }, 400)
  const detailError = validateClientDetails(validated.data, true)
  if (detailError) return integrationJson({ error: detailError }, 400)

  const { client, actor } = access.value
  const { data: existing, error: lookupError } = await client.from('clients').select('id').eq('cnpj', validated.data.cnpj as string).eq('created_by_user_id', actor.id).limit(1)
  if (lookupError) return integrationJson({ error: 'Não foi possível verificar o CNPJ.' }, 502)
  if (existing?.length) return integrationJson({ error: 'Já existe um cliente com este CNPJ para o usuário.', id: existing[0].id }, 409)

  const { data, error } = await client.from('clients')
    .insert({ ...validated.data, created_by_user_id: actor.id })
    .select(COLUMNS).single()
  if (error) {
    console.error('Erro ao criar cliente pela integração:', error)
    return integrationJson({ error: error.code === '23505' ? 'Cliente já existe.' : 'Não foi possível criar o cliente.' }, error.code === '23505' ? 409 : 502)
  }
  return integrationJson({ data }, 201)
}
