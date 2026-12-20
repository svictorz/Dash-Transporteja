import { listIntegrationTable } from '@/lib/integration/read-api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Apenas os dados necessários para identificar o autor de fretes e clientes.
const COLUMNS = 'id,name,email,created_at,updated_at'

export async function GET(request: Request) {
  return listIntegrationTable(request, 'users', COLUMNS)
}
