'use client'

import { useEffect, useId, useRef } from 'react'
import { supabase } from '@/lib/supabase/client'
import { ROUTE_CHANGE_EVENT, ROUTE_CHANGE_STORAGE_KEY } from '@/lib/utils/route-change-events'

/** Realtime + notificações entre abas, com recuperação ao voltar à tela. */
export function useRouteSync(reload: () => unknown): void {
  const id = useId()
  const latest = useRef(reload)
  latest.current = reload
  useEffect(() => {
    let active = true
    const refresh = () => { if (active) void latest.current() }
    const visible = () => { if (document.visibilityState === 'visible') refresh() }
    const storage = (event: StorageEvent) => { if (event.key === ROUTE_CHANGE_STORAGE_KEY) refresh() }
    const channel = supabase.channel(`routes-sync-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'routes' }, refresh)
      .subscribe(status => { if (status === 'SUBSCRIBED') refresh() })
    const timer = window.setInterval(visible, 60_000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('storage', storage)
    window.addEventListener(ROUTE_CHANGE_EVENT, refresh)
    document.addEventListener('visibilitychange', visible)
    return () => {
      active = false; window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('storage', storage)
      window.removeEventListener(ROUTE_CHANGE_EVENT, refresh)
      document.removeEventListener('visibilitychange', visible)
      void supabase.removeChannel(channel)
    }
  }, [id])
}
