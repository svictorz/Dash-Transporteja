import type { Route } from '@/lib/services/routes'

export interface PerformanceDemoUser {
  id: string
  name: string
  email: string
  role: string
  high_performance: boolean
  performance_leader: boolean
}

export const PERFORMANCE_DEMO_USERS: PerformanceDemoUser[] = [
  { id: 'demo-ana-martins', name: 'DEMO · Ana Martins', email: 'ana.martins@demo.local', role: 'comercial', high_performance: true, performance_leader: true },
  { id: 'demo-bruno-costa', name: 'DEMO · Bruno Costa', email: 'bruno.costa@demo.local', role: 'comercial', high_performance: true, performance_leader: false },
  { id: 'demo-carla-ribeiro', name: 'DEMO · Carla Ribeiro', email: 'carla.ribeiro@demo.local', role: 'comercial', high_performance: false, performance_leader: false },
  { id: 'demo-diego-alves', name: 'DEMO · Diego Alves', email: 'diego.alves@demo.local', role: 'comercial', high_performance: false, performance_leader: false },
  { id: 'demo-paula-nunes', name: 'DEMO · Paula Nunes', email: 'paula.nunes@demo.local', role: 'supervisor', high_performance: false, performance_leader: false },
  { id: 'demo-joao-lima', name: 'DEMO · João Lima', email: 'joao.lima@demo.local', role: 'operacional', high_performance: false, performance_leader: false },
  { id: 'demo-mateus-rocha', name: 'DEMO · Mateus Rocha', email: 'mateus.rocha@demo.local', role: 'financeiro', high_performance: false, performance_leader: false },
  { id: 'demo-luiza-ferreira', name: 'DEMO · Luiza Ferreira', email: 'luiza.ferreira@demo.local', role: 'fiscal', high_performance: false, performance_leader: false },
]

const DEMO_ROUTES: Array<{ sellerId: string; dayOffset: number; origin: string; destination: string; value: number; status: Route['status'] }> = [
  { sellerId: 'demo-ana-martins', dayOffset: 1, origin: 'São Paulo', destination: 'Campinas', value: 12800, status: 'delivered' },
  { sellerId: 'demo-ana-martins', dayOffset: 4, origin: 'Santos', destination: 'Ribeirão Preto', value: 16400, status: 'inTransit' },
  { sellerId: 'demo-ana-martins', dayOffset: 8, origin: 'Curitiba', destination: 'São Paulo', value: 9300, status: 'delivered' },
  { sellerId: 'demo-bruno-costa', dayOffset: 2, origin: 'Goiânia', destination: 'Brasília', value: 11700, status: 'pickedUp' },
  { sellerId: 'demo-bruno-costa', dayOffset: 6, origin: 'Belo Horizonte', destination: 'Vitória', value: 14200, status: 'delivered' },
  { sellerId: 'demo-bruno-costa', dayOffset: 11, origin: 'São Paulo', destination: 'Curitiba', value: 18600, status: 'pending' },
  { sellerId: 'demo-carla-ribeiro', dayOffset: 3, origin: 'Rio de Janeiro', destination: 'São Paulo', value: 8600, status: 'delivered' },
  { sellerId: 'demo-carla-ribeiro', dayOffset: 9, origin: 'Campinas', destination: 'Uberlândia', value: 15100, status: 'inTransit' },
  { sellerId: 'demo-diego-alves', dayOffset: 5, origin: 'Salvador', destination: 'Aracaju', value: 7200, status: 'pending' },
  { sellerId: 'demo-diego-alves', dayOffset: 12, origin: 'Joinville', destination: 'Curitiba', value: 6800, status: 'delivered' },
  { sellerId: 'demo-paula-nunes', dayOffset: 7, origin: 'São Paulo', destination: 'Santos', value: 5300, status: 'delivered' },
  { sellerId: 'demo-paula-nunes', dayOffset: 13, origin: 'Brasília', destination: 'Goiânia', value: 4900, status: 'inTransit' },
  { sellerId: 'demo-joao-lima', dayOffset: 10, origin: 'Belo Horizonte', destination: 'Contagem', value: 4100, status: 'pickedUp' },
  { sellerId: 'demo-joao-lima', dayOffset: 14, origin: 'São Paulo', destination: 'Jundiaí', value: 3800, status: 'delivered' },
  { sellerId: 'demo-mateus-rocha', dayOffset: 15, origin: 'Curitiba', destination: 'Londrina', value: 6100, status: 'delivered' },
  { sellerId: 'demo-luiza-ferreira', dayOffset: 16, origin: 'Recife', destination: 'João Pessoa', value: 5700, status: 'documentation' },
]

export function createPerformanceDemoRoutes(now = new Date()): Route[] {
  return DEMO_ROUTES.map((item, index) => {
    const date = new Date(now)
    date.setDate(date.getDate() - item.dayOffset)
    const day = date.toISOString().slice(0, 10)
    const driverValue = Math.round(item.value * 0.42 * 100) / 100
    const taxesValue = Math.round(item.value * 0.18 * 100) / 100
    const netValue = Math.round((item.value - driverValue - taxesValue) * 100) / 100

    return {
      id: `demo-freight-${index + 1}`,
      freight_id: 9001 + index,
      driver_id: null,
      origin: item.origin,
      origin_state: 'SP',
      destination: item.destination,
      destination_state: 'SP',
      vehicle: 'Truck',
      plate: 'DEMO000',
      weight: '5.000 kg',
      estimated_delivery: day,
      pickup_date: day,
      status: item.status,
      company_name: `DEMONSTRAÇÃO · Cliente ${index + 1}`,
      driver_name: 'Motorista fictício',
      distance_km: 120 + index * 35,
      freight_value: item.value,
      nf_value: item.value,
      driver_value: driverValue,
      taxes_value: taxesValue,
      taxes_percent: 18,
      net_freight_value: netValue,
      payment_status: 'Pendente',
      driver_payment_status: 'Pendente',
      freight_type: 'Fracionado',
      created_by_user_id: item.sellerId,
      created_at: `${day}T12:00:00.000Z`,
      updated_at: `${day}T12:00:00.000Z`,
    }
  })
}
