'use client'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
export const inputClass='w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100'
export const buttonClass='inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50'
export const secondaryClass='inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50'
export function Field({label,children}:{label:string;children:ReactNode}) {return <label className="block space-y-1 text-sm font-medium text-slate-700"><span>{label}</span>{children}</label>}
export function Empty({children}:{children:ReactNode}) {return <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">{children}</div>}
export function Modal({title,children,onClose,busy=false}:{title:string;children:ReactNode;onClose:()=>void;busy?:boolean}) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3" onKeyDown={e=>{if(e.key==='Escape'&&!busy)onClose()}}>
    <section role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
      <div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-bold text-slate-900">{title}</h2><button type="button" disabled={busy} aria-label="Fechar formulário" className={secondaryClass} onClick={onClose}><X size={18}/></button></div>{children}
    </section>
  </div>
}
