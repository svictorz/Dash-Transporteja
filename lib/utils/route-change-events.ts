const EVENT = 'transporteja:routes-changed'
export const ROUTE_CHANGE_STORAGE_KEY = 'transporteja:routes-version'

// Apenas um sinal de atualização; não grava dados de clientes ou fretes no navegador.
export function notifyRoutesChanged(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(EVENT))
  try { localStorage.setItem(ROUTE_CHANGE_STORAGE_KEY, `${Date.now()}:${Math.random()}`) } catch { /* Realtime e consulta periódica continuam ativos. */ }
}

export const ROUTE_CHANGE_EVENT = EVENT
