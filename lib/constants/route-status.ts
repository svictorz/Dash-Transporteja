import type { Route } from '@/lib/services/routes'

export const ROUTE_STATUS_OPTIONS: Route['status'][] = ['pending', 'pickedUp', 'inTransit', 'delivered', 'documentation', 'cancelled']
export const ROUTE_STATUS_LABELS: Record<Route['status'], string> = {
  pending: 'Pendente', pickedUp: 'Coletado', inTransit: 'Em Trânsito',
  delivered: 'Entregue', documentation: 'Documentação', cancelled: 'Cancelado',
}

export function routeStatusLabel(status: string): string {
  return ROUTE_STATUS_LABELS[status as Route['status']] ?? status
}

export function routeStatusDot(status: string): string {
  const colors: Record<Route['status'], string> = {
    pending: 'bg-yellow-500', pickedUp: 'bg-gray-500',
    inTransit: 'bg-orange-500', delivered: 'bg-green-500', documentation: 'bg-blue-500', cancelled: 'bg-red-500',
  }
  return colors[status as Route['status']] ?? 'bg-gray-500'
}
