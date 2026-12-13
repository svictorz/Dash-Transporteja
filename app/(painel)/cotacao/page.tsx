'use client'

import { useMemo, useState } from 'react'
import { Calculator, Loader2, MapPinned, Package, Route, Truck } from 'lucide-react'

type RouteQuote = {
  distanciaKm: number | null
  duracaoMin: number | null
  dieselCusto: number | null
  pedagioEstimado: number | null
  erro?: string
}

type Vehicle = {
  name: string
  axles: number
  capacityKg: number
  capacityM3: number
  perKm: number
  fixed: number
}

const vehicles: Vehicle[] = [
  { name: 'Fiorino / Kangoo', axles: 2, capacityKg: 500, capacityM3: 3, perKm: 4.0031, fixed: 436.39 },
  { name: 'Van / VUC', axles: 2, capacityKg: 1500, capacityM3: 10, perKm: 4.0031, fixed: 436.39 },
  { name: '3/4', axles: 2, capacityKg: 4000, capacityM3: 20, perKm: 4.0031, fixed: 436.39 },
  { name: 'Toco', axles: 2, capacityKg: 7000, capacityM3: 28, perKm: 4.0031, fixed: 436.39 },
  { name: 'Truck', axles: 3, capacityKg: 14000, capacityM3: 48, perKm: 5.1295, fixed: 523.33 },
  { name: 'Carreta simples', axles: 5, capacityKg: 22000, capacityM3: 90, perKm: 6.7126, fixed: 635.08 },
  { name: 'Carreta LS', axles: 6, capacityKg: 28000, capacityM3: 110, perKm: 7.4124, fixed: 648.95 },
  { name: 'Bitrem', axles: 7, capacityKg: 40000, capacityM3: 135, perKm: 8.1252, fixed: 803.22 },
]

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

function toNumber(value: string) {
  const normalized = value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

function quotePrice(base: number, insurance: number, taxesPercent: number, marginPercent: number) {
  const cost = base + insurance
  return (cost * (1 + marginPercent / 100)) / Math.max(0.01, 1 - taxesPercent / 100)
}

export default function CotacaoPage() {
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [weight, setWeight] = useState('')
  const [volume, setVolume] = useState('')
  const [invoiceValue, setInvoiceValue] = useState('')
  const [distance, setDistance] = useState('')
  const [margin, setMargin] = useState('20')
  const [taxes, setTaxes] = useState('17.9')
  const [insuranceRate, setInsuranceRate] = useState('0.1396')
  const [fractionatedRate, setFractionatedRate] = useState('1.0815')
  const [dedicatedRate, setDedicatedRate] = useState('8.7965')
  const [route, setRoute] = useState<RouteQuote | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const numbers = useMemo(() => ({
    weight: toNumber(weight),
    volume: toNumber(volume),
    invoiceValue: toNumber(invoiceValue),
    margin: toNumber(margin),
    taxes: toNumber(taxes),
    insuranceRate: toNumber(insuranceRate),
    fractionatedRate: toNumber(fractionatedRate),
    dedicatedRate: toNumber(dedicatedRate),
  }), [weight, volume, invoiceValue, margin, taxes, insuranceRate, fractionatedRate, dedicatedRate])

  const routeDistance = route?.distanciaKm ?? toNumber(distance)
  const insurance = numbers.invoiceValue * numbers.insuranceRate / 100
  const fractionatedBase = numbers.weight * 0.567
  const dedicatedBase = routeDistance ? routeDistance * 4.915 : 0
  const fractionatedPrice = Math.max(quotePrice(fractionatedBase, insurance, numbers.taxes, numbers.margin), numbers.weight * numbers.fractionatedRate)
  const dedicatedPrice = Math.max(quotePrice(dedicatedBase, insurance, numbers.taxes, numbers.margin), routeDistance * numbers.dedicatedRate)

  async function calculateRoute() {
    if (!origin.trim() || !destination.trim()) {
      setError('Informe a origem e o destino para calcular a rota.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/cotacao/rota', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ origem: origin, destinos: [destination] }),
      })
      const payload = await response.json()
      const result = payload.rotas?.[0] as RouteQuote | undefined
      if (!response.ok || !result || result.distanciaKm == null) {
        throw new Error(payload.error || result?.erro || 'Não foi possível calcular a rota.')
      }
      setRoute(result)
      setDistance(String(result.distanciaKm))
    } catch (cause) {
      setRoute(null)
      setError(cause instanceof Error ? cause.message : 'Não foi possível calcular a rota.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 text-orange-600">
          <Calculator className="w-5 h-5" />
          <span className="text-xs font-semibold tracking-[0.16em]">COTAÇÃO DE FRETE</span>
        </div>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">Nova cotação</h1>
        <p className="mt-1 text-sm text-gray-600">Calcule rota, capacidade de frota, piso ANTT e dois cenários de preço.</p>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-900"><MapPinned className="w-4 h-4 text-orange-600" /> Rota e carga</div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <Field label="Origem" value={origin} onChange={setOrigin} placeholder="Ex.: São Paulo, SP" />
          <Field label="Destino" value={destination} onChange={setDestination} placeholder="Ex.: Montes Claros, MG" />
          <Field label="Peso em kg" value={weight} onChange={setWeight} placeholder="Ex.: 2870" type="number" />
          <Field label="Volume em m³" value={volume} onChange={setVolume} placeholder="Ex.: 7" type="number" />
          <Field label="Valor da nota" value={invoiceValue} onChange={setInvoiceValue} placeholder="Ex.: 177000" type="number" />
          <Field label="Distância manual em km" value={distance} onChange={setDistance} placeholder="Opcional" type="number" />
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <Field label="Margem" value={margin} onChange={setMargin} suffix="%" type="number" small />
          <Field label="Tributos" value={taxes} onChange={setTaxes} suffix="%" type="number" small />
          <Field label="Seguro" value={insuranceRate} onChange={setInsuranceRate} suffix="% da NF" type="number" small />
          <Field label="Piso fracionado" value={fractionatedRate} onChange={setFractionatedRate} suffix="R$/kg" type="number" small />
          <Field label="Piso dedicado" value={dedicatedRate} onChange={setDedicatedRate} suffix="R$/km" type="number" small />
          <button type="button" onClick={calculateRoute} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Route className="h-4 w-4" />}
            Calcular rota
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>}
      </section>

      {routeDistance > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Distância rodoviária" value={`${decimal.format(routeDistance)} km`} />
          <Metric label="Tempo estimado" value={route ? `${Math.floor((route.duracaoMin || 0) / 60)} h ${(route.duracaoMin || 0) % 60} min` : 'A calcular'} />
          <Metric label="Diesel estimado" value={route ? brl.format(route.dieselCusto || 0) : 'A calcular'} />
          <Metric label="Pedágio estimado" value={route ? brl.format(route.pedagioEstimado || 0) : 'A calcular'} />
        </section>
      )}

      <section className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center gap-2 border-b border-gray-100 px-5 py-4 text-sm font-semibold text-gray-900"><Truck className="h-4 w-4 text-orange-600" /> Capacidade e piso ANTT estimado</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[690px] text-sm">
              <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500"><tr><th className="px-5 py-3">Veículo</th><th className="px-3 py-3">Capacidade</th><th className="px-3 py-3">Ocupação</th><th className="px-3 py-3">R$/km</th><th className="px-5 py-3 text-right">Piso ANTT</th></tr></thead>
              <tbody className="divide-y divide-gray-100">
                {vehicles.map((vehicle) => {
                  const viable = numbers.weight > 0 && numbers.volume > 0 && numbers.weight <= vehicle.capacityKg && numbers.volume <= vehicle.capacityM3
                  const floor = routeDistance ? routeDistance * vehicle.perKm + vehicle.fixed : 0
                  return <tr key={vehicle.name}><td className="px-5 py-3 font-medium text-gray-900">{vehicle.name} <span className="text-xs font-normal text-gray-500">{vehicle.axles} eixos</span></td><td className="px-3 py-3 text-gray-600">{vehicle.capacityKg.toLocaleString('pt-BR')} kg · {vehicle.capacityM3} m³</td><td className="px-3 py-3"><span className={viable ? 'font-medium text-emerald-600' : 'font-medium text-red-600'}>{numbers.weight && numbers.volume ? viable ? 'Viável' : 'Excede capacidade' : 'Informe a carga'}</span></td><td className="px-3 py-3 text-gray-600">{brl.format(vehicle.perKm)}</td><td className="px-5 py-3 text-right font-semibold text-gray-900">{routeDistance ? brl.format(floor) : '—'}</td></tr>
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <PriceCard title="Fracionado" base={fractionatedBase} insurance={insurance} taxes={numbers.taxes} price={fractionatedPrice} distance={routeDistance} weight={numbers.weight} />
          <PriceCard title="Dedicado" base={dedicatedBase} insurance={insurance} taxes={numbers.taxes} price={dedicatedPrice} distance={routeDistance} weight={numbers.weight} />
        </div>
      </section>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text', suffix, small }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string; suffix?: string; small?: boolean }) {
  return <label className={small ? 'block w-32' : 'block min-w-0'}><span className="mb-1.5 block text-xs font-medium text-gray-600">{label}{suffix ? ` (${suffix})` : ''}</span><input type={type} min={type === 'number' ? '0' : undefined} step={type === 'number' ? 'any' : undefined} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-orange-500 focus:ring-2 focus:ring-orange-100" /></label>
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"><p className="text-xs text-gray-500">{label}</p><p className="mt-1 text-xl font-bold text-gray-900">{value}</p></div>
}

function PriceCard({ title, base, insurance, taxes, price, distance, weight }: { title: string; base: number; insurance: number; taxes: number; price: number; distance: number; weight: number }) {
  const taxValue = price * taxes / 100
  return <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-2 text-sm font-semibold text-gray-900"><Package className="h-4 w-4 text-orange-600" /> {title}</div><div className="mt-4 space-y-2 text-sm text-gray-600"><p className="flex justify-between gap-4"><span>Custo base</span><strong className="text-gray-900">{brl.format(base)}</strong></p><p className="flex justify-between gap-4"><span>Seguro sobre NF</span><strong className="text-gray-900">{brl.format(insurance)}</strong></p><p className="flex justify-between gap-4"><span>Tributos estimados</span><strong className="text-gray-900">{brl.format(taxValue)}</strong></p></div><div className="mt-4 border-t border-gray-100 pt-4"><p className="text-xs font-medium uppercase tracking-wide text-gray-500">Valor sugerido</p><p className="mt-1 text-2xl font-bold text-gray-900">{brl.format(price)}</p>{distance ? <p className="mt-1 text-xs text-gray-500">{brl.format(price / distance)}/km {weight ? `· ${brl.format(price / weight)}/kg` : ''}</p> : <p className="mt-1 text-xs text-gray-500">Informe a distância para completar o cenário dedicado.</p>}</div></div>
}
