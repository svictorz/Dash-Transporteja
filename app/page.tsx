'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import BrandLoading from '@/components/transporteja/BrandLoading'

export default function HomePage() {
  const router = useRouter()

  useEffect(() => {
    let isMounted = true
    
    // Verificar se o usuário já está logado
    const checkSession = async () => {
      try {
        const confirmationError = new URLSearchParams(window.location.hash.slice(1)).get('error_code')
        if (confirmationError) {
          router.replace('/login?erro_confirmacao=1')
          return
        }

        const session = await Promise.race([
          supabase.auth.getSession().then(({ data }) => data.session),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000)),
        ])
        
        if (!isMounted) return
        
        if (session) {
          router.replace('/inicio')
        } else {
          router.replace('/login')
        }
        
      } catch (error) {
        console.error('Erro ao verificar sessão:', error)
        if (isMounted) {
          router.replace('/login')
        }
      }
    }
    
    checkSession()
    
    return () => {
      isMounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <BrandLoading message="Preparando seu painel…" />
}

