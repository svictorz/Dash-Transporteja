import { listIntegrationTable } from '@/lib/integration/read-api'
import { integrationJson } from '@/lib/integration/read-api'
import { ROUTE_CREATE_FIELDS, validateFreightDetails } from '@/lib/integration/freight-write'
import { authorizeIntegrationWrite, readWriteJson, validateWriteFields } from '@/lib/integration/write-api'
import { FREIGHT_COLUMNS } from '@/lib/integration/columns'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return listIntegrationTable(request, 'routes', FREIGHT_COLUMNS)
}

export async function POST(request: Request) {
  const access = await authorizeIntegrationWrite(request)
  if (access.response) return access.response
  const body = await readWriteJson(request)
  if (body.response) return body.response
  const validated = validateWriteFields(body.value, ROUTE_CREATE_FIELDS)
  if ('error' in validated) return integrationJson({ error: validated.error }, 400)
  const detailError = validateFreightDetails(validated.data, true, access.value.actor.role)
  if (detailError) return integrationJson({ error: detailError }, 400)

  const payload = {
    ...validated.data,
    created_by_user_id: access.value.actor.id,
    driver_id: null,
    vehicle: 'A definir',
    plate: 'ABC1D23',
    status: 'pending',
    pickup_date: validated.data.pickup_date ?? '',
    estimated_delivery: validated.data.estimated_delivery ?? '',
    taxes_percent: validated.data.taxes_percent ?? 18,
    seguro_percent: validated.data.seguro_percent ?? 0.2,
    vale_pedagio_incluso: validated.data.vale_pedagio_incluso ?? true,
    taxes_value: null,
    seguro_value: null,
  }
  const { data, error } = await access.value.client.from('routes').insert(payload).select(FREIGHT_COLUMNS).single()
  if (error) {
    console.error('Erro ao criar frete pela integração:', error)
    return integrationJson({ error: error.code === '23505' ? 'Frete já existe.' : 'Não foi possível criar o frete.' }, error.code === '23505' ? 409 : 502)
  }
  return integrationJson({ data }, 201)
}
