import { foldText } from './strings'

/** Procura empresas pelos dois primeiros termos, sem escolher sozinha entre homônimos. */
export function companyNameMatches<T extends { company_name: string }>(clients: T[], query: string): T[] {
  const terms = foldText(query).split(' ').filter(Boolean)
  if (terms.length < 2) return []
  const prefix = terms.slice(0, 2).join(' ')
  return clients.filter(client => foldText(client.company_name).startsWith(prefix)).sort((a, b) => a.company_name.localeCompare(b.company_name, 'pt-BR'))
}
