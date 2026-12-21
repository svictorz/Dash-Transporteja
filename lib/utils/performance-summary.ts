import type { Route } from '@/lib/services/routes'
import { getRouteDriverTotalValue, getRouteNetFreightValue } from './freight-financials'

export function summarizePerformanceRoutes(rows: Route[]) {
  const active = rows.filter(route => route.status !== 'cancelled')
  const cancelled = rows.filter(route => route.status === 'cancelled')
  const totalFretes = active.length
  const entregues = active.filter(route => route.status === 'delivered').length
  const cancelados = cancelled.length
  const cancelledFreightValue = cancelled.reduce((sum, route) => sum + (route.freight_value ?? route.nf_value ?? 0), 0)
  const emAndamento = active.filter(route => route.status === 'pending' || route.status === 'inTransit' || route.status === 'pickedUp').length
  const totalNf = active.reduce((sum, route) => sum + (route.nf_value ?? 0), 0)
  const totalFreightValue = active.reduce((sum, route) => sum + (route.freight_value ?? route.nf_value ?? 0), 0)
  const totalDriverValue = active.reduce((sum, route) => sum + getRouteDriverTotalValue(route), 0)
  const totalTaxesValue = active.reduce((sum, route) => sum + (route.taxes_value ?? 0), 0)
  const totalNetFreightValue = active.reduce((sum, route) => sum + getRouteNetFreightValue(route), 0)
  const totalCommissionValue = active.reduce((sum, route) => sum + (route.commission_value ?? 0), 0)
  const totalKm = active.reduce((sum, route) => sum + (route.distance_km ?? 0), 0)
  const taxaEntrega = totalFretes > 0 ? entregues / totalFretes * 100 : 0
  return { totalFretes, entregues, cancelados, cancelledFreightValue, emAndamento, totalNf, totalFreightValue, totalDriverValue, totalTaxesValue, totalNetFreightValue, totalCommissionValue, totalKm, taxaEntrega }
}
