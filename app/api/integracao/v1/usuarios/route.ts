import { listIntegrationTable } from '@/lib/integration/read-api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Identificação e cargo permitem que o ERP atribua registros e aplique as visões por equipe.
const COLUMNS = 'id,name,email,role,created_at,updated_at'

export async function GET(request: Request) {
  return listIntegrationTable(request, 'users', COLUMNS)
}
