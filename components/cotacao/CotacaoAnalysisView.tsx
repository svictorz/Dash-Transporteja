'use client'

import { useEffect, useState } from 'react'
import type { CotacaoDraft } from '@/lib/types/cotacao-erp'
import type { CotacaoCnpjParty } from '@/lib/utils/cotacao-cnpj'
import { cotacaoAd, cotacaoMessage, cotacaoWhatsAppLink, type CotacaoMessageStyle, type CotacaoMessageTemplates, type CotacaoMessageTitles, type MessageContext } from '@/lib/utils/cotacao-messages'
import { ANTT_TABLE_A_SOURCE, ANTT_TABLE_A_VALID_FROM, anttReferenceRows, type AnttVehicle } from '@/lib/utils/cotacao-antt'
import RouteMap from './RouteMap'
import SimilarFreights from './SimilarFreights'
import type { SimilarFreight } from '@/lib/utils/cotacao-similar-freights'
import { parseCotacaoPdfPrice } from '@/lib/utils/cotacao-proposal'
import { parseCotacaoNumber } from '@/lib/utils/cotacao-extraction'

type Vehicle = AnttVehicle & { payloadKg: number; pricePerKm?: number }
type Scenario = { floor: number | null; taxes: number | null; insurance: number | null; pgr: number; tolls: number; collection: number; total: number | null; minimum?: number | null; occupancy_pct?: number | null; status?: string }
type Analysis = { created_at: string; snapshot?: { draft?: CotacaoDraft; distance_km?: number; rules?: Record<string, unknown> }; result: { fracionado: Scenario; dedicado: Scenario } }

type Props = {
  raw: string
  draft: CotacaoDraft
  distance: string
  source: 'route-api' | 'manual'
  routeCoordinates: [number, number][] | null
  routeStops: Array<{ label: string; lat: number; lon: number; kind: 'origin' | 'destination' }>
  routeDuration: number | null
  busy: boolean
  viewingAnotherUser: boolean
  cnpjLoading: boolean
  cnpjErrors: Partial<Record<CotacaoCnpjParty, string>>
  analysis: Analysis | null
  analysisError: string
  quoteSettingsReady: boolean
  fleetSettingsReady: boolean
  isAdmin: boolean
  vehicles: Vehicle[]
  anttSourceUrl?: string
  anttEffectiveFrom?: string
  templates: CotacaoMessageTemplates
  titles: CotacaoMessageTitles
  messageContext: MessageContext
  similarFreights: SimilarFreight[]
  similarFreightsLoading: boolean
  similarFreightsError: string
  onRawChange: (value: string) => void
  onExtract: () => void
  onFieldChange: (key: keyof CotacaoDraft, value: string | number | string[] | null) => void
  onLookupCnpjs: () => void
  onDistanceChange: (value: string) => void
  onRoute: () => void
  onAnalyze: () => void
  onVehicleChange: (name: string) => void
  onOpenSettings: () => void
  pdfPriceInputs: Record<'fracionado' | 'dedicado', string>
  onPdfPriceChange: (kind: 'fracionado' | 'dedicado', value: string) => void
  onPrint: (kind: 'fracionado' | 'dedicado', amount: number) => void
  onDownloadJson: () => void
}

const brl = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value)
const unitBrl = (value: number) => Number.isFinite(value) && value > 0 ? brl(value) : '—'
const input = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100'
const label = 'grid gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300'
const subheading = 'mb-3 border-b border-gray-100 pb-3 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:text-slate-100'

export default function CotacaoAnalysisView({
  raw, draft, distance, source, routeCoordinates, routeStops, routeDuration,
  busy, viewingAnotherUser, cnpjLoading, cnpjErrors, analysis, analysisError, vehicles, anttSourceUrl, anttEffectiveFrom, templates, titles, messageContext, similarFreights, similarFreightsLoading, similarFreightsError, onRawChange, onExtract, onFieldChange, onLookupCnpjs, onDistanceChange, onRoute,
  onAnalyze, onVehicleChange, pdfPriceInputs, onPdfPriceChange, onPrint, onDownloadJson,
}: Props) {
  const googleKm = Number(draft.googleKm)
  const routeKm = Number(distance)
  const googleDiffers = googleKm > 0 && routeKm > 0 && Math.abs(googleKm - routeKm) / routeKm > 0.15
  const [messageStyle, setMessageStyle] = useState<CotacaoMessageStyle>('Abordagem inicial')
  const [pdfValuesOpen, setPdfValuesOpen] = useState(true)
  const [nfInput, setNfInput] = useState(draft.valorNota == null ? '' : String(draft.valorNota))
  const [nfInvalid, setNfInvalid] = useState(false)
  useEffect(() => { setNfInput(draft.valorNota == null ? '' : String(draft.valorNota)); setNfInvalid(false) }, [draft.valorNota])
  const fractionalMinimum = analysis && Number(analysis.snapshot?.distance_km) > 0 && Number(analysis.snapshot?.distance_km) <= 300 ? Math.round(Number(analysis.snapshot?.draft?.cubagemM3) * 35000) / 100 : 1500
  const prices = analysis ? { fracionado: Number(analysis.result.fracionado.total) >= fractionalMinimum ? analysis.result.fracionado.total ?? undefined : undefined, dedicado: Number(analysis.result.dedicado.total) >= 1500 ? analysis.result.dedicado.total ?? undefined : undefined } : undefined
  const pdfAmounts = { fracionado: parseCotacaoPdfPrice(pdfPriceInputs.fracionado), dedicado: parseCotacaoPdfPrice(pdfPriceInputs.dedicado) }
  const canPrintPdf = (kind: 'fracionado' | 'dedicado') => {
    const amount = pdfAmounts[kind]
    return Boolean(analysis && prices?.[kind] && amount !== null && amount >= (kind === 'fracionado' ? fractionalMinimum : Math.max(1500, Number(analysis.result[kind].minimum) || 1500)))
  }
  const priceStyle = messageStyle === 'Apresentação de valores' || messageStyle.startsWith('Proposta ')
  const selectedStyle = priceStyle && (!analysis || ((messageStyle === 'Proposta fracionado' || messageStyle === 'Apresentação de valores') && prices?.fracionado == null) || (messageStyle === 'Proposta dedicado' && prices?.dedicado == null)) ? 'Abordagem inicial' : messageStyle
  const clientMessage = cotacaoMessage(draft, selectedStyle, prices, templates, messageContext)
  const adText = cotacaoAd(draft, templates)
  const whatsappLink = cotacaoWhatsAppLink(draft.telefone, clientMessage)
  const anttRows = anttReferenceRows(vehicles, routeKm, draft.pesoKg, draft.cubagemM3)
  const analysisVehicles = Array.isArray(analysis?.snapshot?.rules?.vehicles) ? analysis.snapshot.rules.vehicles as Vehicle[] : []
  const analyzedWeight = Number(analysis?.snapshot?.draft?.pesoKg) || 0
  const analyzedVolume = Number(analysis?.snapshot?.draft?.cubagemM3) || 0
  const occupancyVehicles = analysisVehicles.length ? analysisVehicles : vehicles
  const compatibleVehicles = analysisVehicles.filter(vehicle => Number(vehicle.payloadKg) >= analyzedWeight && Number(vehicle.volumeM3) >= analyzedVolume && Number(vehicle.pricePerKm) > 0)
  const analyzedVehicle = analysis?.snapshot?.rules?.selected_vehicle
  const prepareProposal = (kind: 'fracionado' | 'dedicado') => {
    setMessageStyle(kind === 'fracionado' ? 'Proposta fracionado' : 'Proposta dedicado')
    requestAnimationFrame(() => document.getElementById('cotacao-mensagem')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
  }
  const extraOrigins = draft.origensAdicionais ?? []
  const extraDestinations = draft.destinosAdicionais ?? []
  const updateStops = (kind: 'origensAdicionais' | 'destinosAdicionais', values: string[]) => onFieldChange(kind, values)
  const routeIncomplete = !draft.origem.trim() || !draft.destino.trim() || [...extraOrigins, ...extraDestinations].some(stop => !stop.trim())

  return <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] print:hidden">
    <section className="rounded-2xl border border-gray-200 bg-white p-5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <h2 className={subheading}>1. Extração de carga</h2>
      <textarea
        aria-label="Cole o pedido de frete"
        className={`${input} min-h-[180px] resize-y bg-[#fbfcfe] placeholder:text-slate-500 dark:bg-slate-950 dark:placeholder:text-slate-400`}
        placeholder={'Modelo mínimo para extrair e gerar a proposta:\nOrigem: São Paulo, SP\nDestino: Alvorada, TO\nPeso: 3.585,00 kg\nCubagem: 2,81 m³\nValor de Nota: R$ 14.916,47'}
        value={raw}
        onChange={event => onRawChange(event.target.value)}
      />
      <button type="button" onClick={onExtract} className="mt-2.5 w-full rounded-lg bg-[#2878ef] px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700">
        ⌕ Extrair dados do frete
      </button>

      <h2 className={`${subheading} mt-7`}>2. Dados da cotação</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <label className={label}>Origem<input className={input} value={draft.origem} onChange={event => onFieldChange('origem', event.target.value)} placeholder="Cidade/UF" /></label>
          {extraOrigins.map((stop, index) => <div key={`origin-${index}`} className="flex items-end gap-1.5">
            <label className={`${label} min-w-0 flex-1`}>Origem {index + 2}<input className={input} value={stop} onChange={event => updateStops('origensAdicionais', extraOrigins.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder="Cidade/UF" /></label>
            <button type="button" aria-label={`Remover origem ${index + 2}`} onClick={() => updateStops('origensAdicionais', extraOrigins.filter((_, itemIndex) => itemIndex !== index))} className="rounded-lg px-2 py-2.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-rose-700 dark:hover:bg-slate-800">✕</button>
          </div>)}
          {extraOrigins.length < 4 && <button type="button" onClick={() => updateStops('origensAdicionais', [...extraOrigins, ''])} className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">＋ Adicionar origem</button>}
        </div>
        <div className="space-y-2">
          <label className={label}>Destino<input className={input} value={draft.destino} onChange={event => onFieldChange('destino', event.target.value)} placeholder="Cidade/UF" /></label>
          {extraDestinations.map((stop, index) => <div key={`destination-${index}`} className="flex items-end gap-1.5">
            <label className={`${label} min-w-0 flex-1`}>Destino {index + 2}<input className={input} value={stop} onChange={event => updateStops('destinosAdicionais', extraDestinations.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder="Cidade/UF" /></label>
            <button type="button" aria-label={`Remover destino ${index + 2}`} onClick={() => updateStops('destinosAdicionais', extraDestinations.filter((_, itemIndex) => itemIndex !== index))} className="rounded-lg px-2 py-2.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-rose-700 dark:hover:bg-slate-800">✕</button>
          </div>)}
          {extraDestinations.length < 4 && <button type="button" onClick={() => updateStops('destinosAdicionais', [...extraDestinations, ''])} className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">＋ Adicionar destino</button>}
        </div>
        <label className={label}>Peso (kg)<input className={input} type="number" min="0" step="any" value={draft.pesoKg ?? ''} onChange={event => onFieldChange('pesoKg', event.target.value === '' ? null : Number(event.target.value))} placeholder="Ex.: 3585" /></label>
        <label className={label}>Cubagem (m³) (Obrigatório)<input id="cotacao-cubagem" className={input} type="number" min="0.01" step="any" required value={draft.cubagemM3 ?? ''} onChange={event => onFieldChange('cubagemM3', event.target.value === '' ? null : Number(event.target.value))} placeholder="Ex.: 2,81" /></label>
        <label className={label}>Quantidade<input className={input} type="number" min="0" value={draft.quantidade ?? ''} onChange={event => onFieldChange('quantidade', event.target.value === '' ? null : Number(event.target.value))} placeholder="Ex.: 172" /></label>
        <label className={label}>Comprimento da maior peça (m) (opcional)<input className={input} type="number" min="0" step="any" value={draft.linearMeters ?? ''} onChange={event => onFieldChange('linearMeters', event.target.value === '' ? null : Number(event.target.value))} placeholder="Ex.: 6" /><span className="mt-1 block text-xs text-slate-500">Use a medida da peça mais comprida. O cálculo compara esse comprimento com o espaço útil do Truck.</span></label>
        <label className={`${label} sm:col-span-2`}>Observações<textarea className={`${input} min-h-20`} value={draft.observacoes} onChange={event => onFieldChange('observacoes', event.target.value)} placeholder="Ex.: tipo da carga, medidas e instruções de coleta" /></label>
        <label className={label}>Valor NF (R$)<input className={input} type="text" inputMode="decimal" aria-invalid={nfInvalid} value={nfInput} onChange={event => { setNfInput(event.target.value); setNfInvalid(false) }} onBlur={() => { const parsed = nfInput.trim() ? parseCotacaoNumber(nfInput) : null; setNfInvalid(Boolean(nfInput.trim()) && parsed === null); onFieldChange('valorNota', parsed) }} placeholder="Ex.: 17.900,00 ou 17900.00" />{nfInvalid && <span className="text-rose-600">Informe um valor de nota válido.</span>}</label>
      </div>

      <details className="mt-5 border-t border-[#e5ebf2] pt-4 dark:border-slate-700">
        <summary className="cursor-pointer text-sm font-semibold">Consultar endereços por CNPJ</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2" aria-label="Consulta dos CNPJs da rota">
        {(['remetente', 'destinatario'] as const).map(party => {
          const cnpj = party === 'remetente' ? draft.remetenteCnpj : draft.destinatarioCnpj
          const name = party === 'remetente' ? draft.remetenteNome : draft.destinatarioNome
          const address = party === 'remetente' ? draft.remetenteEndereco : draft.destinatarioEndereco
          const field = party === 'remetente' ? 'remetenteCnpj' : 'destinatarioCnpj'
          return <div key={party} className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
            <label className={label}>CNPJ {party}<input className={`${input} mt-1`} inputMode="numeric" autoComplete="off" value={cnpj ?? ''} onChange={event => onFieldChange(field, event.target.value)} placeholder="00.000.000/0000-00" /></label>
            {cnpjErrors[party] && <p role="alert" className="mt-2 text-xs text-rose-700 dark:text-rose-300">{cnpjErrors[party]}</p>}
            {address && <div className="mt-2 text-xs text-slate-600 dark:text-slate-300"><strong className="block text-slate-800 dark:text-white">{name}</strong><span>{address}</span></div>}
          </div>
        })}
      </div>
      <button type="button" disabled={cnpjLoading || !(draft.remetenteCnpj?.trim() || draft.destinatarioCnpj?.trim())} onClick={onLookupCnpjs} className="mt-3 w-full rounded-lg border border-blue-500 px-3 py-2.5 text-sm font-semibold text-blue-700 disabled:opacity-50 dark:text-blue-300">{cnpjLoading ? 'Consultando endereços…' : 'Buscar endereços dos CNPJs'}</button>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">O CNPJ informa o endereço cadastral. Confirme a cidade real de coleta e entrega antes de calcular a rota.</p>
      </details>

      <div className="mt-[18px] rounded-xl border border-gray-200 bg-gray-50 p-3.5 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">🗺 Mapa da rota / cálculo de distância</h3>
          <button type="button" disabled={busy || routeIncomplete} onClick={onRoute} className="rounded-lg bg-[#2878ef] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">⌕ Calcular rota</button>
        </div>
        <RouteMap coordinates={routeCoordinates} stops={routeStops} />
        {routeCoordinates && <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">✓ {routeStops.length} paradas marcadas · {routeKm.toLocaleString('pt-BR')} km{routeDuration ? ` · ${Math.round(routeDuration / 60)} h` : ''}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Distância km *<input className={input} type="number" min="0.1" step="0.1" value={distance} onChange={event => onDistanceChange(event.target.value)} placeholder="Ex.: 1284,8" /></label>
        <label className={label}>Km Google Maps (opcional)<input className={input} type="number" min="0" step="0.1" value={draft.googleKm ?? ''} onChange={event => onFieldChange('googleKm', event.target.value === '' ? null : Number(event.target.value))} placeholder="Ex.: 1280" /></label>
      </div>
      <p className="mt-1.5 text-xs text-[#59708f]">{source === 'route-api' ? 'Distância calculada pela rota' : 'Distância informada manualmente'}</p>
      {googleDiffers && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">A distância do Google Maps difere mais de 15% da distância usada nesta cotação.</p>}

      <details className="mt-5 border-t border-[#e5ebf2] pt-4 dark:border-slate-700">
        <summary className="cursor-pointer text-sm font-semibold">Dados adicionais do pedido</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={label}>Cliente<input className={input} value={draft.cliente} onChange={event => onFieldChange('cliente', event.target.value)} placeholder="Ex.: Nicole" /></label>
          <label className={label}>E-mail<input className={input} type="email" value={draft.email} onChange={event => onFieldChange('email', event.target.value)} placeholder="Ex.: nome@empresa.com" /></label>
          <label className={label}>WhatsApp<input className={input} value={draft.telefone} onChange={event => onFieldChange('telefone', event.target.value)} placeholder="Ex.: (11) 9 6451-3724" /></label>
        </div>
      </details>

      <div className="mt-5 space-y-4 border-t border-[#e5ebf2] pt-4 dark:border-slate-700">
        <label className={`${label} mx-auto w-full max-w-sm rounded-xl border-2 border-blue-400 bg-blue-50 p-3 text-sm font-semibold text-blue-900 dark:border-blue-400 dark:bg-blue-950/50 dark:text-blue-100`}>Margem de lucro (%)<input id="cotacao-margem" className={`${input} border-blue-300 bg-white font-bold text-blue-900 dark:border-blue-500 dark:bg-slate-900 dark:text-blue-100`} type="number" min="0" step="any" value={draft.marginPercent ?? ''} onChange={event => onFieldChange('marginPercent', event.target.value === '' ? null : Number(event.target.value))} placeholder="Ex.: 20" /></label>
        <div className="flex justify-center">
          <button type="button" onClick={onAnalyze} disabled={viewingAnotherUser || busy} className="w-full rounded-lg bg-emerald-600 px-8 py-3 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 sm:w-auto sm:min-w-[240px]">Analisar Proposta</button>
        </div>
      </div>
      {analysisError && <p role="alert" className="mt-2 text-center text-sm text-amber-700 dark:text-amber-300">{analysisError}</p>}
      {analysis && <section aria-label="Ocupação de frota" className="mt-5 border-t border-[#e5ebf2] pt-4 dark:border-slate-700">
        <h3 className="mb-3 text-xs font-bold uppercase text-[#294669] dark:text-blue-200">Ocupação de frota</h3>
        <div className="space-y-2">
          {occupancyVehicles.map(vehicle => {
            const weightRatio = vehicle.payloadKg > 0 ? analyzedWeight / vehicle.payloadKg : 0
            const volumeRatio = Number(vehicle.volumeM3) > 0 ? analyzedVolume / Number(vehicle.volumeM3) : 0
            const occupancy = Math.max(weightRatio, volumeRatio)
            const capacityKnown = vehicle.payloadKg > 0 && Number(vehicle.volumeM3) > 0
            const exceedsCapacity = capacityKnown && occupancy > 1
            return <div key={vehicle.name} className="rounded-lg border border-slate-200 px-2.5 py-2 text-[11px] dark:border-slate-700">
              <div className="flex items-start justify-between gap-2">
                <strong className="text-slate-800 dark:text-slate-100">{vehicle.name} · {vehicle.axles} eixos</strong>
                <span className={exceedsCapacity ? 'text-rose-600 dark:text-rose-300' : capacityKnown ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500'}>{!capacityKnown ? 'Capacidade a confirmar' : exceedsCapacity ? 'Excede capacidade' : 'Viável'}</span>
              </div>
              <p className="mt-1 text-slate-600 dark:text-slate-300">{analyzedWeight.toLocaleString('pt-BR')} / {vehicle.payloadKg.toLocaleString('pt-BR')} kg · {analyzedVolume.toLocaleString('pt-BR')} / {Number(vehicle.volumeM3).toLocaleString('pt-BR')} m³ · {capacityKnown ? `${(occupancy * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—'}</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label={`Ocupação de ${vehicle.name}`} aria-valuenow={Math.min(100, Math.round(occupancy * 100))} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${Math.round(occupancy * 100)}%`}>
                <div className={`h-full rounded-full ${exceedsCapacity ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, Math.max(0, occupancy * 100))}%` }} />
              </div>
            </div>
          })}
        </div>
      </section>}
    </section>

    <section className="min-h-[600px] overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
      <h2 className="border-b border-gray-100 px-5 py-4 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:text-slate-100">Painel de diagnóstico</h2>
      <div className="space-y-3 p-3.5">
        {analysis ? <>
          {compatibleVehicles.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
            <label htmlFor="cotacao-veiculo" className="text-xs font-semibold text-slate-600 dark:text-slate-300">Veículo dedicado</label>
            <select id="cotacao-veiculo" aria-label="Veículo da cotação" value={typeof analyzedVehicle === 'string' ? analyzedVehicle : ''} onChange={event => onVehicleChange(event.target.value)} disabled={busy || viewingAnotherUser} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-white sm:max-w-[260px]">
              {typeof analyzedVehicle !== 'string' && <option value="" disabled>Selecione um veículo</option>}
              {compatibleVehicles.map(vehicle => <option key={vehicle.name} value={vehicle.name}>{vehicle.name}</option>)}
            </select>
            {busy && <span className="text-xs text-slate-500 dark:text-slate-400">Atualizando valores…</span>}
            {analysisError && <p role="alert" className="w-full text-xs text-amber-700 dark:text-amber-300">{analysisError}</p>}
          </div>}
          <div className="grid gap-3 md:grid-cols-2">
            {(['fracionado', 'dedicado'] as const).map(kind => {
              const item = analysis.result[kind]
              const quotedDraft = analysis.snapshot?.draft ?? draft
              const quotedDistance = Number(analysis.snapshot?.distance_km ?? distance)
              const taxPercent = Number(analysis.snapshot?.rules?.tax_percent)
              const driverMaxPercent = Number(analysis.snapshot?.rules?.driver_max_percent)
              const driverCeiling = item.total != null && Number.isFinite(driverMaxPercent) && driverMaxPercent >= 0 ? item.total * driverMaxPercent / 100 : null
              const isFractional = kind === 'fracionado'
              const fractionalOcc = isFractional && analysis?.snapshot ? Number((analysis.snapshot as { fractional_internal?: { ocupacao_aplicada?: unknown } }).fractional_internal?.ocupacao_aplicada) : Number.NaN
              const linearOcc = isFractional && analysis?.snapshot ? Number((analysis.snapshot as { fractional_internal?: { ocupacao_linear?: unknown } }).fractional_internal?.ocupacao_linear) : Number.NaN
              return <article key={kind} className={`rounded-xl border border-slate-200 border-l-4 p-3.5 dark:border-slate-700 dark:bg-slate-900 ${isFractional ? 'border-l-blue-500 bg-blue-50/40 dark:border-l-blue-400' : 'border-l-violet-500 bg-violet-50/40 dark:border-l-violet-400'}`}>
                <h3 className={`mb-3 border-b border-slate-200 pb-2 text-center text-sm font-bold uppercase dark:border-slate-700 ${isFractional ? 'text-blue-800 dark:text-blue-200' : 'text-violet-800 dark:text-violet-200'}`}>{isFractional ? '📦' : '🚚'} {kind}</h3>
                {isFractional && <p className="mb-2 text-center text-[11px] text-slate-500 dark:text-slate-400">Veículo de referência: Truck</p>}
                {isFractional && Number.isFinite(fractionalOcc) && fractionalOcc > 0 && <p className="mb-2 text-center text-[11px] font-medium text-blue-600 dark:text-blue-300">Ocupação: {(fractionalOcc * 100).toFixed(1)}% do Truck</p>}
                {isFractional && Number.isFinite(linearOcc) && linearOcc > 0 && <p className="mb-2 text-center text-[11px] text-slate-600 dark:text-slate-300">Maior peça: {(linearOcc * 100).toFixed(1)}% do comprimento útil do Truck</p>}
                <dl className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex justify-between gap-2 rounded-md bg-slate-100/80 px-2 py-1 dark:bg-slate-800"><dt>Custo base (veículo)</dt><dd className="font-semibold">{item.floor == null ? '—' : brl(item.floor)}</dd></div>
                  <div className="flex justify-between gap-2 rounded-md bg-indigo-50 px-2 py-1 dark:bg-indigo-500/10"><dt>Tributos{Number.isFinite(taxPercent) ? ` (${taxPercent.toLocaleString('pt-BR')}%)` : ''}</dt><dd className="font-semibold">{item.taxes == null ? '—' : brl(item.taxes)}</dd></div>
                  <div className="flex justify-between gap-2 rounded-md bg-cyan-50 px-2 py-1 dark:bg-cyan-500/10"><dt>Seguro sobre NF</dt><dd className="font-semibold">{item.insurance == null ? '—' : brl(item.insurance)}</dd></div>
                </dl>
                <div className={`mt-3 rounded-lg border px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-800 ${isFractional ? 'border-blue-200 bg-blue-100/70' : 'border-violet-200 bg-violet-100/70'}`}>
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">Valor final · negociável</span>
                  <strong className={`mt-0.5 block text-2xl ${isFractional ? 'text-blue-800 dark:text-blue-200' : 'text-violet-800 dark:text-violet-200'}`}>{item.total == null ? item.status === 'INVALID_VOLUME' ? 'Informe a cubagem' : 'Não elegível para fracionado' : brl(item.total)}</strong>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1 border-t border-slate-200 pt-2 text-center text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  <span>{item.total == null ? '—' : unitBrl(item.total / quotedDistance)}/km</span>
                  <span>{item.total == null ? '—' : unitBrl(item.total / Number(quotedDraft.pesoKg))}/kg</span>
                  <span>{item.total == null ? '—' : unitBrl(item.total / Number(quotedDraft.cubagemM3))}/m³</span>
                </div>
                {!isFractional && <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center dark:border-emerald-700 dark:bg-emerald-500/10">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Valor mínimo do frete</span>
                  <strong className="block text-sm text-emerald-800 dark:text-emerald-200">{item.minimum == null ? '—' : brl(item.minimum)}</strong>
                </div>}
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center dark:border-amber-700 dark:bg-amber-500/10">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">Teto motorista</span>
                  <strong className="block text-sm text-amber-800 dark:text-amber-200">{driverCeiling === null ? '—' : brl(driverCeiling)}</strong>
                </div>
              </article>
            })}
          </div>
          {(Number(analysis.result.fracionado.total) > 0 && Number(analysis.result.fracionado.total) < fractionalMinimum || Number(analysis.result.dedicado.total) > 0 && Number(analysis.result.dedicado.total) < 1500) &&
            <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-500/10 dark:text-amber-200">Esta análise anterior contém valor abaixo do mínimo atual de R$ 1.500. Analise a proposta novamente para gerar PDF ou enviar o preço.</p>}
        </> : <div className="rounded-xl border border-[#e1e8f1] p-[18px] dark:border-slate-700">
          <h3 className="text-lg font-bold text-[#526c88] dark:text-slate-200">Pronto para analisar</h3>
          <p className="mt-3 text-sm text-[#59708f] dark:text-slate-300">Preencha a margem de lucro e clique em Analisar Proposta para ver o diagnóstico.</p>
        </div>}
        {analysis && <section aria-label="Valores para os PDFs" className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Valor para o PDF</h3>
            <button type="button" aria-controls="cotacao-pdf-values" aria-expanded={pdfValuesOpen} onClick={() => setPdfValuesOpen(open => !open)} className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700">{pdfValuesOpen ? 'Ocultar' : 'Mostrar'}</button>
          </div>
          {pdfValuesOpen && <div id="cotacao-pdf-values">
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Começa com o Valor Final. A alteração vale apenas para o PDF; não muda a análise nem as mensagens.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">{(['fracionado', 'dedicado'] as const).map(kind => {
            const invalid = Boolean(prices?.[kind] && !canPrintPdf(kind))
            return <label key={kind} className={`grid gap-1.5 rounded-lg border p-2.5 text-xs font-semibold ${kind === 'fracionado' ? 'border-blue-200 text-blue-800 dark:border-blue-700 dark:text-blue-200' : 'border-violet-200 text-violet-800 dark:border-violet-700 dark:text-violet-200'}`}>
              {kind === 'fracionado' ? 'Fracionado' : 'Dedicado'} (R$)
              <input type="text" inputMode="decimal" aria-label={`Valor para o PDF ${kind}`} aria-invalid={invalid} disabled={!prices?.[kind] || busy} value={pdfPriceInputs[kind]} onChange={event => onPdfPriceChange(kind, event.target.value)} className={`${input} ${invalid ? 'border-rose-400' : ''}`} />
              {invalid && <span className="font-normal text-rose-600 dark:text-rose-300">Informe um valor válido igual ou acima do mínimo permitido.</span>}
            </label>
          })}</div>
          </div>}
        </section>}
        {analysis && <div className="grid gap-2 sm:grid-cols-2" aria-label="Ações da proposta">
          <button type="button" disabled={!canPrintPdf('fracionado') || busy} onClick={() => onPrint('fracionado', pdfAmounts.fracionado!)} className="rounded-xl bg-emerald-600 px-3 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">▣ Gerar PDF Fracionado</button>
          <button type="button" disabled={!canPrintPdf('dedicado') || busy} onClick={() => onPrint('dedicado', pdfAmounts.dedicado!)} className="rounded-xl bg-blue-600 px-3 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">▣ Gerar PDF Dedicado</button>
          <button type="button" disabled={!prices?.fracionado || busy} onClick={() => prepareProposal('fracionado')} className="rounded-xl bg-emerald-700 px-3 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">→ Formalizar proposta fracionada</button>
          <button type="button" disabled={!prices?.dedicado || busy} onClick={() => prepareProposal('dedicado')} className="rounded-xl bg-indigo-700 px-3 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">→ Formalizar proposta dedicada</button>
        </div>}
        {analysis && <SimilarFreights freights={similarFreights} loading={similarFreightsLoading} error={similarFreightsError} />}
        {analysis && <div className="rounded-xl border border-[#dbe4ef] p-4 dark:border-slate-700">
          <h3 className="text-sm font-bold text-[#294669] dark:text-blue-200">Tabela ANTT · referência para dedicado</h3>
          <p className="mt-1 text-xs text-[#59708f] dark:text-slate-300">Tabela A, carga lotação com composição veicular contratada · {routeKm.toLocaleString('pt-BR')} km. Piso de referência = km × CCD + CC.</p>
          <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[510px] text-left text-xs">
            <thead><tr className="border-b dark:border-slate-700"><th className="py-2">Veículo / capacidade</th><th>Eixos</th><th>CCD R$/km</th><th>CC</th><th>Referência</th></tr></thead>
            <tbody>{anttRows.map(row => <tr key={row.name} className={`border-b dark:border-slate-700 ${row.fit === 'incompatível' ? 'bg-rose-100 text-rose-900 dark:bg-rose-500/20 dark:text-rose-200' : ''}`}>
              <td className="py-2 font-medium"><span className="block">{row.name}</span><span className="text-[10px] opacity-80">{row.payloadKg ? `${row.payloadKg.toLocaleString('pt-BR')} kg` : 'Capacidade a confirmar'} · {row.fit === 'incompatível' ? 'Não atende' : row.fit === 'compatível' ? 'Peso atende' : 'A confirmar'}</span></td><td>{row.axles}</td><td>{row.ccd.toLocaleString('pt-BR', { minimumFractionDigits: 4 })}</td><td>{brl(row.fixed)}</td><td className="font-semibold">{brl(row.reference)}</td>
            </tr>)}</tbody>
          </table></div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Capacidades cadastradas pela empresa; confirme peso, volume e tipo de carga antes da contratação. Esta tabela não define o preço comercial.</p>
          <a href={anttSourceUrl || ANTT_TABLE_A_SOURCE} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-blue-600 underline dark:text-blue-300">Fonte ANTT · vigência {anttEffectiveFrom || new Date(`${ANTT_TABLE_A_VALID_FROM}T12:00:00`).toLocaleDateString('pt-BR')}</a>
        </div>}
        {analysis && <div className="rounded-xl border border-[#dbe4ef] p-4 dark:border-slate-700">
          <h3 className="mb-2 text-sm font-bold uppercase text-[#294669] dark:text-blue-200">Mensagem ao cliente</h3>
          <label className="mb-2 block text-xs text-[#59708f] dark:text-slate-300">Estilo de mensagem<select className={`${input} mt-1`} value={selectedStyle} onChange={event => setMessageStyle(event.target.value as CotacaoMessageStyle)}>{(['Abordagem inicial', 'Confirmação de dados', ...(prices?.fracionado ? ['Apresentação de valores', 'Proposta fracionado'] : []), ...(prices?.dedicado ? ['Proposta dedicado'] : []), 'Acompanhamento'] as CotacaoMessageStyle[]).map(style => <option key={style} value={style}>{titles[style]}</option>)}</select></label>
          <textarea id="cotacao-mensagem" readOnly aria-label="Mensagem ao cliente" value={clientMessage} className={`${input} min-h-24`} />
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => navigator.clipboard.writeText(clientMessage)} className="rounded-lg border px-3 py-2 text-xs">Copiar mensagem</button>{whatsappLink && <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-emerald-700 px-3 py-2 text-xs text-white">Enviar no WhatsApp</a>}{analysis && <button type="button" onClick={onDownloadJson} className="rounded-lg border px-3 py-2 text-xs">Baixar memória JSON</button>}</div>
          {!whatsappLink && <p className="mt-2 text-xs text-amber-700">Preencha um WhatsApp válido com DDD para enviar.</p>}
          <h3 className="mb-2 mt-5 text-sm font-bold uppercase text-[#294669] dark:text-blue-200">{titles['Anúncio Fretebrás']}</h3>
          <textarea readOnly aria-label="Anúncio Fretebrás" value={adText} className={`${input} min-h-28`} />
          <button type="button" onClick={() => navigator.clipboard.writeText(adText)} className="mt-2 rounded-lg bg-[#2878ef] px-3 py-2 text-xs font-bold text-white">Copiar anúncio</button>
        </div>}
      </div>
    </section>
  </div>
}
