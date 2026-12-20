import { listIntegrationTable } from '@/lib/integration/read-api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const COLUMNS = 'id,freight_id,created_by_user_id,origin,origin_state,origin_address,destination,destination_state,destination_address,pickup_date,estimated_delivery,status,company_name,company_cnpj,company_responsible,company_phone,company_email,weight,cubage_m3,material_type,distance_km,freight_value,driver_value,net_freight_value,freight_type,nf_value,observation,created_at,updated_at'

export async function GET(request: Request) {
  return listIntegrationTable(request, 'routes', COLUMNS)
}
