import type { FieldRule } from './write-api'

const ROUTE_FIELDS: Record<string, FieldRule> = {
  origin: { kind: 'text', max: 150 },
  origin_state: { kind: 'state' },
  origin_address: { kind: 'text', max: 500, nullable: true },
  destination: { kind: 'text', max: 150 },
  destination_state: { kind: 'state' },
  destination_address: { kind: 'text', max: 500, nullable: true },
  pickup_date: { kind: 'date' },
  estimated_delivery: { kind: 'date' },
  weight: { kind: 'weight' },
  cubage_m3: { kind: 'number', nullable: true },
  material_type: { kind: 'text', max: 255, nullable: true },
  distance_km: { kind: 'number', nullable: true },
  company_name: { kind: 'text', max: 200 },
  company_cnpj: { kind: 'cnpj' },
  company_responsible: { kind: 'text', max: 200, nullable: true },
  company_phone: { kind: 'text', max: 40, nullable: true },
  company_email: { kind: 'text', max: 255, nullable: true },
  company_address: { kind: 'text', max: 500, nullable: true },
  company_city: { kind: 'text', max: 150, nullable: true },
  company_state: { kind: 'state', nullable: true },
  freight_type: { kind: 'enum', values: ['Dedicado', 'Fracionado'] },
  freight_value: { kind: 'number' },
  driver_value: { kind: 'number', nullable: true },
  nf_value: { kind: 'number', nullable: true },
  cte_value: { kind: 'number', nullable: true },
  vale_pedagio: { kind: 'number', nullable: true },
  vale_pedagio_incluso: { kind: 'boolean' },
  taxes_percent: { kind: 'number' },
  seguro_percent: { kind: 'number' },
  payment_status: { kind: 'enum', values: ['Pendente', '50%', '70%', '100%'], nullable: true },
  payment_type: { kind: 'enum', values: ['Pix', 'Link de Pagamento', 'Boleto'], nullable: true },
  driver_name: { kind: 'text', max: 200, nullable: true },
  driver_phone: { kind: 'text', max: 40, nullable: true },
  driver_payment_status: { kind: 'enum', values: ['Pendente', '50%', '70%', '100%'], nullable: true },
  driver_payment_type: { kind: 'enum', values: ['Pendente', '50%', '70%', '100%'], nullable: true },
  observation: { kind: 'text', max: 10000, nullable: true },
}

export const ROUTE_CREATE_FIELDS: Record<string, FieldRule> = { id: { kind: 'uuid' }, ...ROUTE_FIELDS }
export const ROUTE_UPDATE_FIELDS: Record<string, FieldRule> = {
  ...ROUTE_FIELDS,
  status: { kind: 'enum', values: ['pending', 'inTransit', 'pickedUp', 'delivered', 'documentation', 'cancelled'] },
}

export function validateFreightDetails(data: Record<string, unknown>, creating: boolean, actorRole: string): string | null {
  const required = ['origin', 'origin_state', 'destination', 'destination_state', 'weight', 'company_name', 'company_cnpj', 'freight_type', 'freight_value']
  if (creating) for (const name of required) if (data[name] === undefined || data[name] === '') return `${name} é obrigatório.`
  for (const name of ['origin', 'destination', 'company_name']) if (name in data && !data[name]) return `${name} não pode ficar vazio.`
  if ('freight_value' in data && !(Number(data.freight_value) > 0)) return 'freight_value deve ser maior que zero.'
  if ('company_email' in data && data.company_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.company_email))) return 'company_email inválido.'
  if ('taxes_percent' in data && data.taxes_percent !== 18 && data.taxes_percent !== 0) return 'taxes_percent deve ser 18 ou 0.'
  if ('seguro_percent' in data && data.seguro_percent !== 0.2 && data.seguro_percent !== 0) return 'seguro_percent deve ser 0.2 ou 0.'
  if (actorRole !== 'admin' && (data.taxes_percent === 0 || data.seguro_percent === 0)) return 'Apenas um administrador pode isentar tributos ou seguro.'
  return null
}

/** Faz o gatilho financeiro recalcular as bases que mudaram. */
export function financialResetFields(data: Record<string, unknown>): Record<string, null> {
  const reset: Record<string, null> = {}
  if ('freight_value' in data || 'nf_value' in data || 'taxes_percent' in data) reset.taxes_value = null
  if ('nf_value' in data || 'seguro_percent' in data) reset.seguro_value = null
  return reset
}
