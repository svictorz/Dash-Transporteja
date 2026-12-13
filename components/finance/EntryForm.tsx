'use client'
import { useState, type FormEvent } from 'react'
import { addMonths, expandSeries, generateSeries, moneyInput, parseMoney, reviseSeries, today, uid, validDate, type FinanceData, type Kind, type Series, type Transaction } from '@/lib/finance/domain'
import { buttonClass, Field, inputClass, Modal, secondaryClass } from './ui'

export default function EntryForm({data,entry,series,onSave,onClose,busy,seriesMode=false}:{data:FinanceData;entry?:Transaction;series?:Series;onSave:(next:FinanceData)=>Promise<void>;onClose:()=>void;busy:boolean;seriesMode?:boolean}) {
  const original=entry||series
  const [description,setDescription]=useState(original?.description||'')
  const [value,setValue]=useState(original?moneyInput(Math.abs(original.amount)):'')
  const [kind,setKind]=useState<Kind>(entry?.kind||(series?.amount&&series.amount>0?'income':'expense'))
  const [account,setAccount]=useState(original?.accountId||data.accounts.find(a=>!a.archived)?.id||'')
  const [destination,setDestination]=useState('')
  const [category,setCategory]=useState(original?.categoryId||'')
  const [date,setDate]=useState(entry?.date||series?.start||today())
  const [status,setStatus]=useState<'planned'|'paid'>(entry?.status||'planned')
  const [paidDate,setPaidDate]=useState(entry?.paidDate||today())
  const [notes,setNotes]=useState(entry?.notes||'')
  const [method,setMethod]=useState(entry?.method||'Pix')
  const [mode,setMode]=useState(series?.installments?'installments':series||seriesMode?'recurring':'single')
  const [frequency,setFrequency]=useState<Series['frequency']>(series?.frequency||'monthly')
  const [end,setEnd]=useState(series?.end||'')
  const [count,setCount]=useState(series?.installments||2)
  const [error,setError]=useState('')
  const submit=async(e:FormEvent)=>{
    e.preventDefault();setError('')
    try {
      const cents=parseMoney(value)
      if(cents<=0)throw new Error('Informe um valor maior que zero.')
      if(!description.trim()||!validDate(date)||!account)throw new Error('Preencha descrição, conta e uma data válida.')
      if(end && (!validDate(end)||end<date))throw new Error('A data final deve ser igual ou posterior ao início.')
      const amount=kind==='income'?cents:-cents
      let next:FinanceData
      if(mode!=='single'&&!entry&&kind!=='transfer') {
        const plan:Series={id:series?.id||uid(),description:description.trim(),amount,accountId:account,categoryId:category,start:date,end:mode==='recurring'?end||undefined:undefined,frequency:mode==='installments'?'monthly':frequency,installments:mode==='installments'?count:undefined,active:true}
        const transactions=series?reviseSeries(data.transactions,plan,addMonths(today(),12)):[...data.transactions,...generateSeries(plan,data.transactions,addMonths(today(),12))]
        next={...data,series:[...data.series.filter(s=>s.id!==plan.id),plan],transactions}
      } else {
        if(kind==='transfer'&&(destination===account||!destination))throw new Error('Selecione uma conta de destino diferente.')
        const transferId=kind==='transfer'?uid():undefined
        const transaction:Transaction={...entry,id:entry?.id||uid(),description:description.trim(),amount,kind,accountId:account,categoryId:kind==='transfer'?'':category,date,status,paidDate:status==='paid'?paidDate:undefined,method,notes,transferId}
        next={...data,transactions:[...data.transactions.filter(t=>t.id!==transaction.id),transaction]}
        if(kind==='transfer')next.transactions.push({...transaction,id:uid(),amount:cents,accountId:destination})
      }
      await onSave(expandSeries(next));onClose()
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.')}
  }
  return <Modal title={entry?'Editar lançamento':series?'Editar série':seriesMode?'Nova recorrência ou compra parcelada':'Novo lançamento'} onClose={onClose} busy={busy}>
    <form onSubmit={submit} className="space-y-4">
      {entry?.seriesId&&<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Esta alteração afeta somente esta ocorrência. Para alterar as futuras, use Recorrências.</p>}
      {series&&<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">A série atualiza as ocorrências previstas. Os pagamentos já realizados serão preservados.</p>}
      <Field label="Descrição"><input autoFocus required maxLength={180} className={inputClass} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ex.: aluguel do escritório"/></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tipo"><select className={inputClass} value={kind} onChange={e=>{setKind(e.target.value as Kind);if(e.target.value==='transfer')setMode('single')}}><option value="expense">Despesa interna</option><option value="income">Receita interna</option>{!entry&&!series&&!seriesMode&&<option value="transfer">Transferência entre contas próprias</option>}</select></Field>
        <Field label={mode==='installments'?'Valor total da compra (R$)':'Valor (R$)'}><input required inputMode="decimal" className={inputClass} value={value} onChange={e=>setValue(e.target.value)} placeholder="0,00"/></Field>
        <Field label={kind==='transfer'?'Conta de origem':'Conta financeira'}><select required className={inputClass} value={account} onChange={e=>setAccount(e.target.value)}><option value="">Selecione</option>{data.accounts.filter(a=>!a.archived||a.id===account).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        {kind==='transfer'?<Field label="Conta de destino"><select required className={inputClass} value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Selecione</option>{data.accounts.filter(a=>!a.archived&&a.id!==account).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>:<Field label="Categoria"><select className={inputClass} value={category} onChange={e=>setCategory(e.target.value)}><option value="">Sem categoria</option>{data.categories.filter(c=>!c.archived||c.id===category).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>}
        {!entry&&kind!=='transfer'&&<Field label="Lançamento"><select className={inputClass} value={mode} onChange={e=>setMode(e.target.value)}>{!series&&!seriesMode&&<option value="single">Único</option>}<option value="recurring">Recorrente</option><option value="installments">Compra parcelada</option></select></Field>}
        <Field label={mode==='single'?'Data / vencimento':'Primeiro vencimento'}><input required type="date" className={inputClass} value={date} onChange={e=>setDate(e.target.value)}/></Field>
        {mode==='recurring'&&!entry&&<><Field label="Frequência"><select className={inputClass} value={frequency} onChange={e=>setFrequency(e.target.value as Series['frequency'])}><option value="weekly">Semanal</option><option value="monthly">Mensal</option><option value="yearly">Anual</option></select></Field><Field label="Data final (opcional)"><input type="date" min={date} className={inputClass} value={end} onChange={e=>setEnd(e.target.value)}/></Field></>}
        {mode==='installments'&&!entry&&<Field label="Quantidade de parcelas mensais"><input required type="number" min={2} max={1000} className={inputClass} value={count} onChange={e=>setCount(Number(e.target.value))}/></Field>}
        {(mode==='single'||entry)&&<><Field label="Situação"><select className={inputClass} value={status} onChange={e=>setStatus(e.target.value as 'planned'|'paid')}><option value="planned">Previsto / pendente</option><option value="paid">Realizado / pago</option></select></Field>{status==='paid'&&<Field label="Data da realização"><input required type="date" max={today()} className={inputClass} value={paidDate} onChange={e=>setPaidDate(e.target.value)}/></Field>}<Field label="Forma de pagamento"><select className={inputClass} value={method} onChange={e=>setMethod(e.target.value)}>{['Pix','Boleto','Transferência','Cartão','Dinheiro','Outro'].map(m=><option key={m}>{m}</option>)}</select></Field></>}
      </div>
      {(mode==='single'||entry)&&<Field label="Observações"><textarea maxLength={2000} className={inputClass} value={notes} onChange={e=>setNotes(e.target.value)}/></Field>}
      {mode==='recurring'&&!entry&&<p className="text-xs text-slate-500">A projeção gera os próximos 12 meses ao abrir o Financeiro. Recorrências sem data final continuam sendo renovadas.</p>}
      {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" className={secondaryClass} onClick={onClose} disabled={busy}>Cancelar</button><button className={buttonClass} disabled={busy||!data.accounts.length}>{busy?'Salvando…':'Salvar'}</button></div>
    </form>
  </Modal>
}
