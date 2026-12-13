import type { Client } from '@/lib/services/clients'
import type { Route } from '@/lib/services/routes'

export type ClientPerformance = {
  client: Pick<Client, 'id' | 'company_name' | 'cnpj'>
  registered: boolean
  routes: Route[]
  total: number
  delivered: number
  inProgress: number
  cancelled: number
}

const cnpjDigits = (value?: string | null) => (value ?? '').replace(/\D/g, '')
const foldedName = (value?: string | null) => (value ?? '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Cada frete pertence a no máximo um cliente. Nomes ambíguos ficam sem vínculo. */
export function buildClientPerformance(clients: Client[], routes: Route[]) {
  const reports = clients.map((client): ClientPerformance => ({
    client, registered: true, routes: [], total: 0, delivered: 0, inProgress: 0, cancelled: 0,
  }))
  const byCnpj = new Map<string, ClientPerformance[]>()
  const byName = new Map<string, ClientPerformance[]>()

  for (const report of reports) {
    const cnpj = cnpjDigits(report.client.cnpj)
    const name = foldedName(report.client.company_name)
    if (cnpj.length === 14) byCnpj.set(cnpj, [...(byCnpj.get(cnpj) ?? []), report])
    if (name) byName.set(name, [...(byName.get(name) ?? []), report])
  }

  const uncatalogued = new Map<string, ClientPerformance>()
  let uncataloguedFreightCount = 0
  for (const route of routes) {
    const cnpj = cnpjDigits(route.company_cnpj)
    const name = foldedName(route.company_name)
    const cnpjMatches = cnpj.length === 14 ? byCnpj.get(cnpj) ?? [] : []
    // Se o frete informa outro CNPJ, nunca o atribua a um cliente com CNPJ diferente.
    const nameMatches = (byName.get(name) ?? []).filter(report =>
      cnpj.length !== 14 || cnpjDigits(report.client.cnpj).length !== 14,
    )
    const matches = cnpjMatches.length ? cnpjMatches : nameMatches
    let report = matches.length === 1 ? matches[0] : undefined
    if (!report) {
      uncataloguedFreightCount++
      const key = cnpj.length === 14 ? `cnpj:${cnpj}` : name ? `nome:${name}` : `frete:${route.id}`
      report = uncatalogued.get(key)
      if (!report) {
        report = {
          client: {
            id: `sem-cadastro:${key}`,
            company_name: route.company_name?.trim() || `Cliente não informado · frete #${route.freight_id}`,
            cnpj: cnpj.length === 14 ? route.company_cnpj : null,
          },
          registered: false, routes: [], total: 0, delivered: 0, inProgress: 0, cancelled: 0,
        }
        uncatalogued.set(key, report)
      }
    }
    report.routes.push(route)
    report.total++
    if (route.status === 'cancelled') report.cancelled++
    else if (route.status === 'delivered') report.delivered++
    else report.inProgress++
  }

  return { reports: [...reports, ...Array.from(uncatalogued.values())], uncataloguedFreightCount }
}
