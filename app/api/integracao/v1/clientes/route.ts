import { listIntegrationTable } from '@/lib/integration/read-api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COLUMNS = 'id,created_by_user_id,company_name,cnpj,responsible,whatsapp,email,address,extension,city,neighborhood,state,created_at,updated_at'

export async function GET(request: Request) {
  return listIntegrationTable(request, 'clients', COLUMNS)
}
