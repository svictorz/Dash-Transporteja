import { useState, useEffect, useCallback, useRef } from 'react'
import { Route, getRoutes, createRoute, updateRoute, deleteRoute, CreateRouteData, UpdateRouteData } from '@/lib/services/routes'
import { useRouteSync } from '@/lib/hooks/useRouteSync'
import { notifyRoutesChanged } from '@/lib/utils/route-change-events'

export function useRoutes() {
  const [routes, setRoutes] = useState<Route[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)
  const activeRequest = useRef<Promise<void> | null>(null)
  const pendingReload = useRef(false)
  const mounted = useRef(true)

  // Carregar rotas
  const loadRoutes = useCallback(async () => {
    pendingReload.current = true
    if (activeRequest.current) return activeRequest.current
    activeRequest.current = (async () => {
      if (mounted.current) setLoading(true)
      try {
        while (pendingReload.current && mounted.current) {
          pendingReload.current = false
          let timer: ReturnType<typeof setTimeout> | undefined
          try {
            const data = await Promise.race([
              getRoutes(),
              new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Tempo esgotado ao carregar fretes. Atualize a página.')), 15000) }),
            ])
            if (mounted.current && !pendingReload.current) { setRoutes(data); setError(null); setLastSyncedAt(new Date()) }
          } catch (err) {
            if (mounted.current) setError(err instanceof Error ? err.message : 'Não foi possível atualizar os fretes.')
          } finally { clearTimeout(timer) }
        }
      } finally {
        activeRequest.current = null
        if (mounted.current) setLoading(false)
      }
    })()
    return activeRequest.current
  }, [])

  // Carregar na montagem apenas uma vez
  useEffect(() => {
    mounted.current = true
    void loadRoutes()
    return () => { mounted.current = false }
  }, [loadRoutes])

  // Realtime: manter lista de rotas atualizada quando outro cliente ou o app alterar a tabela
  useRouteSync(loadRoutes)

  const applyRoute = useCallback((route: Route) => {
    // Usa o registro confirmado pelo banco sem depender de uma nova consulta.
    pendingReload.current = !!activeRequest.current
    setRoutes(previous => previous.some(item => item.id === route.id)
      ? previous.map(item => item.id === route.id ? route : item) : [route, ...previous])
    setError(null)
    notifyRoutesChanged()
  }, [])

  // Criar rota
  const handleCreate = useCallback(async (routeData: CreateRouteData) => {
    try {
      setError(null)
      const newRoute = await createRoute(routeData)
      applyRoute(newRoute)
      return newRoute
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }, [applyRoute])

  // Atualizar rota
  const handleUpdate = useCallback(async (id: string, routeData: UpdateRouteData) => {
    try {
      setError(null)
      const updatedRoute = await updateRoute(id, routeData)
      applyRoute(updatedRoute)
      return updatedRoute
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }, [applyRoute])

  // Deletar rota
  const handleDelete = useCallback(async (id: string) => {
    try {
      setError(null)
      await deleteRoute(id)
      setRoutes(prev => prev.filter(r => r.id !== id))
    } catch (err: any) {
      setError(err.message)
      throw err
    }
  }, [])

  return {
    routes,
    loading,
    error,
    lastSyncedAt,
    loadRoutes,
    applyRoute,
    createRoute: handleCreate,
    updateRoute: handleUpdate,
    deleteRoute: handleDelete
  }
}

