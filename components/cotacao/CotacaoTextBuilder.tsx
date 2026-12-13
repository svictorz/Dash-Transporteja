'use client'

import { useEffect, useState } from 'react'
import type { CotacaoDraft } from '@/lib/types/cotacao-erp'
import type { ProposalKind } from '@/lib/utils/cotacao-proposal'

type Prices = Partial<Record<ProposalKind, number | null>>

const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function collectionDate(value: string) {
  if (!value) return ''
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

export function buildCotacaoFreightText(fields: {
  origin: string
  destination: string
  weight: string
  material: string
  date: string
  price: string
}) {
  return [
    `📌 Origem: ${fields.origin.trim()}`,
    `🚛 Destino: ${fields.destination.trim()}`,
    `ℹ️ Peso: ${fields.weight.trim()}`,
    `📦 Tipo de material: ${fields.material.trim()}`,
    '',
    `📅 Data de coleta: ${collectionDate(fields.date)}`,
    '',
    `💰Valor do frete: ${fields.price.trim()}`,
    '',
    'ℹ️Informações importante',
    '✅Pagamento 80/20 via Pix',
    '💰Saldo pago com foto do canhoto em até 7 Dias',
    '💪Livre de carga e descarga',
  ].join('\n')
}

const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white'

export default function CotacaoTextBuilder({ draft, prices }: { draft: CotacaoDraft; prices: Prices }) {
  const fractionalPrice = prices.fracionado
  const dedicatedPrice = prices.dedicado
  const [origin, setOrigin] = useState(draft.origem)
  const [destination, setDestination] = useState(draft.destino)
  const [weight, setWeight] = useState(draft.pesoKg == null ? '' : `${draft.pesoKg.toLocaleString('pt-BR')} kg`)
  const [material, setMaterial] = useState('')
  const [date, setDate] = useState('')
  const [kind, setKind] = useState<ProposalKind>(fractionalPrice == null && dedicatedPrice != null ? 'dedicado' : 'fracionado')
  const [price, setPrice] = useState(fractionalPrice == null ? dedicatedPrice == null ? '' : money(dedicatedPrice) : money(fractionalPrice))
  const [editedText, setEditedText] = useState<string | null>(null)
  const [copyStatus, setCopyStatus] = useState('')

  useEffect(() => { setOrigin(draft.origem) }, [draft.origem])
  useEffect(() => { setDestination(draft.destino) }, [draft.destino])
  useEffect(() => { setWeight(draft.pesoKg == null ? '' : `${draft.pesoKg.toLocaleString('pt-BR')} kg`) }, [draft.pesoKg])
  useEffect(() => {
    const suggested = kind === 'fracionado' ? fractionalPrice : dedicatedPrice
    setPrice(suggested == null ? '' : money(suggested))
  }, [kind, fractionalPrice, dedicatedPrice])

  const generatedText = buildCotacaoFreightText({ origin, destination, weight, material, date, price })
  const text = editedText ?? generatedText
  const change = (update: () => void) => { update(); setEditedText(null); setCopyStatus('') }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopyStatus('Texto copiado.')
    } catch {
      setCopyStatus('Não foi possível copiar. Selecione o texto e copie manualmente.')
    }
  }

  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6" aria-label="Montar texto do frete">
    <div className="border-b border-slate-200 pb-4 dark:border-slate-700">
      <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Texto do frete</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Complete os dados, confira a mensagem e copie para enviar.</p>
    </div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-medium">Origem<input className={input} value={origin} onChange={event => change(() => setOrigin(event.target.value))} placeholder="Cidade/UF" /></label>
      <label className="text-sm font-medium">Destino<input className={input} value={destination} onChange={event => change(() => setDestination(event.target.value))} placeholder="Cidade/UF" /></label>
      <label className="text-sm font-medium">Peso<input className={input} value={weight} onChange={event => change(() => setWeight(event.target.value))} placeholder="Ex.: 500 kg" /></label>
      <label className="text-sm font-medium">Tipo de material<input className={input} value={material} onChange={event => change(() => setMaterial(event.target.value))} placeholder="Ex.: peças automotivas" /></label>
      <label className="text-sm font-medium">Data de coleta<input className={input} type="date" value={date} onChange={event => change(() => setDate(event.target.value))} /></label>
      <label className="text-sm font-medium">Modalidade<select className={input} value={kind} onChange={event => change(() => setKind(event.target.value as ProposalKind))}><option value="fracionado">Fracionado</option><option value="dedicado">Dedicado</option></select></label>
      <label className="text-sm font-medium sm:col-span-2">Valor do frete<input className={input} value={price} onChange={event => change(() => setPrice(event.target.value))} placeholder="R$ 0,00" /><span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">Valor sugerido pela análise, quando disponível. Confira antes de enviar.</span></label>
    </div>
    <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
      <label htmlFor="cotacao-texto-frete" className="text-sm font-semibold">Mensagem pronta para envio</label>
      <textarea id="cotacao-texto-frete" className={`${input} min-h-[330px] resize-y whitespace-pre-wrap leading-relaxed`} value={text} onChange={event => { setEditedText(event.target.value); setCopyStatus('') }} spellCheck={false} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void copy()} className="rounded-lg bg-[#2878ef] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">Copiar texto</button>
        {editedText !== null && <button type="button" onClick={() => setEditedText(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-600 dark:text-slate-200">Recriar com os campos</button>}
        {copyStatus && <span role="status" className="text-sm text-slate-600 dark:text-slate-300">{copyStatus}</span>}
      </div>
    </div>
  </section>
}
