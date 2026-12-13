import type { Route } from '@/lib/services/routes'
import { parseDateFlexible } from './date-format'

export type OperationalColumn = 'waiting' | 'scheduled' | 'transit' | 'late' | 'finished'
export type OperationalDateField = 'pickup_date' | 'estimated_delivery'

export function operationalDate(value: string | null | undefined): string | null {
  if (!value?.trim()) return null
  const date = parseDateFlexible(value)
  if (!date || !Number.isFinite(date.getTime())) return null
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function operationalColumn(route: Route, today: string): OperationalColumn | null {
  if (route.status === 'cancelled') return null
  if (route.status === 'delivered' || route.status === 'documentation') return 'finished'
  if (route.status === 'pending') return 'waiting'
  const delivery = operationalDate(route.estimated_delivery)
  if (delivery && delivery < today) return 'late'
  if (route.status === 'pickedUp') return 'scheduled'
  if (route.status === 'inTransit') return 'transit'
  return route.driver_id || route.driver_name?.trim() ? 'scheduled' : 'waiting'
}

export function statusForOperationalMove(route: Route, target: OperationalColumn, today: string): Route['status'] {
  if (target === 'waiting') return 'pending'
  if (target === 'finished') return 'delivered'
  const delivery = operationalDate(route.estimated_delivery)
  if (target === 'late') {
    if (!delivery || delivery >= today) throw new Error('Para marcar como atrasado, a entrega prevista precisa estar vencida. Edite a data do cartão.')
    return 'inTransit'
  }
  if (delivery && delivery < today) throw new Error('A entrega prevista está vencida. Atualize a data do cartão para programar ou iniciar o transporte.')
  return target === 'scheduled' ? 'pickedUp' : 'inTransit'
}

export function matchesOperationalDates(route: Route, field: OperationalDateField, start: string, end: string): boolean {
  if (!start && !end) return true
  const date = operationalDate(route[field])
  return date !== null && (!start || date >= start) && (!end || date <= end)
}
