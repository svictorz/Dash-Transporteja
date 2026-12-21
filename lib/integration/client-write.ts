import type { FieldRule } from './write-api'

export const CLIENT_WRITE_FIELDS: Record<string, FieldRule> = {
  company_name: { kind: 'text', max: 200 },
  cnpj: { kind: 'cnpj' },
  responsible: { kind: 'text', max: 200, nullable: true },
  whatsapp: { kind: 'text', max: 40, nullable: true },
  email: { kind: 'text', max: 255, nullable: true },
  address: { kind: 'text', max: 500, nullable: true },
  extension: { kind: 'text', max: 100, nullable: true },
  city: { kind: 'text', max: 150, nullable: true },
  neighborhood: { kind: 'text', max: 150, nullable: true },
  state: { kind: 'state', nullable: true },
}

export const CLIENT_CREATE_FIELDS: Record<string, FieldRule> = {
  id: { kind: 'uuid' },
  ...CLIENT_WRITE_FIELDS,
}

export function validateClientDetails(data: Record<string, unknown>, creating: boolean): string | null {
  if (creating && (typeof data.company_name !== 'string' || !data.company_name)) return 'company_name é obrigatório.'
  if (creating && (typeof data.cnpj !== 'string' || !data.cnpj)) return 'cnpj é obrigatório.'
  if ('company_name' in data && !data.company_name) return 'company_name não pode ficar vazio.'
  if ('email' in data && data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))) return 'email inválido.'
  return null
}
