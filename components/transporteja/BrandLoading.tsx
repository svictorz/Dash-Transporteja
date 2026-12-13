'use client'

interface BrandLoadingProps {
  message?: string
  className?: string
  fullScreen?: boolean
}

export default function BrandLoading({ message = 'Carregando…', className = '', fullScreen = true }: BrandLoadingProps) {
  return <div role="status" aria-live="polite" className={`${fullScreen ? 'min-h-screen' : 'min-h-[40vh]'} flex items-center justify-center bg-gradient-to-br from-gray-50 via-white to-blue-50/70 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 ${className}`}>
    <div className="flex w-full max-w-xs flex-col items-center px-6 text-center">
      <div className="brand-fade flex h-28 w-28 items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700" aria-hidden="true">
        <img src="/logo-jcn-preto.png" alt="" className="h-full w-full object-contain" />
      </div>
      {message && <p className="mt-5 text-sm font-medium tracking-wide text-slate-600 dark:text-slate-300">{message}</p>}
    </div>
    <style jsx>{`
      @keyframes brand-fade {
        0%, 100% { opacity: .35; }
        50% { opacity: 1; }
      }
      .brand-fade { animation: brand-fade 2s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) {
        .brand-fade { animation: none; }
      }
    `}</style>
  </div>
}
