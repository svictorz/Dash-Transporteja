'use client'
import { useMemo, useState } from 'react'
import { applyImport, classify, dateLabel, importKey, money, uid, type FinanceData, type ImportRow, type Kind } from '@/lib/finance/domain'
import { fingerprintRows, parseCsv, parseOfx, readCsv, type CsvMapping } from '@/lib/finance/import'
import { buttonClass, Empty, Field, inputClass, secondaryClass } from './ui'

export default function ImportPanel({data,onSave,busy}:{data:FinanceData;onSave:(next:FinanceData)=>Promise<void>;busy:boolean}) {
  const [account,setAccount]=useState(data.accounts.find(a=>!a.archived)?.id||'')
  const [csv,setCsv]=useState<string[][]>([])
  const [mapping,setMapping]=useState<CsvMapping>({date:0,description:1,amount:2,decimal:','})
  const [split,setSplit]=useState(false)
  const [rows,setRows]=useState<ImportRow[]>([])
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [fileName,setFileName]=useState('')
  const [page,setPage]=useState(0)
  const [reading,setReading]=useState(false)
  const seen=useMemo(()=>new Set(data.transactions.flatMap(t=>t.importKeys||[])),[data.transactions])
  const duplicate=(r:ImportRow)=>seen.has(importKey(account,r))
  const accepted=rows.filter(r=>!r.skip&&!duplicate(r))
  const prepare=(bankRows:ReturnType<typeof parseOfx>)=>{
    if(bankRows.length>2000)throw new Error('Importe no máximo 2.000 movimentações por arquivo.')
    setRows(fingerprintRows(bankRows).map(r=>({...r,id:uid(),categoryId:classify(r.description,data),kind:r.amount>0?'income':'expense'})));setPage(0)
  }
  const read=async(file?:File)=>{
    if(!file)return
    setError('');setMessage('');setRows([]);setCsv([]);setFileName(file.name);setReading(true)
    try {
      if(file.size>2*1024*1024)throw new Error('O arquivo deve ter no máximo 2 MB.')
      const bytes=await file.arrayBuffer();let text=new TextDecoder('utf-8').decode(bytes)
      if(text.includes('\uFFFD'))text=new TextDecoder('windows-1252').decode(bytes)
      if(/\.ofx$/i.test(file.name))prepare(parseOfx(text))
      else if(/\.csv$/i.test(file.name)) {
        const parsed=readCsv(text);setCsv(parsed)
        const headers=(parsed[0]||[]).map(h=>h.toLowerCase())
        const index=(pattern:RegExp,fallback:number)=>{const i=headers.findIndex(h=>pattern.test(h));return i<0?fallback:i}
        setMapping({date:index(/data|date/,0),description:index(/descr|hist|memo/,1),amount:index(/valor|amount/,2),decimal:','});setSplit(false)
      } else throw new Error('Selecione um arquivo OFX ou CSV.')
    } catch(e){setError(e instanceof Error?e.message:'Não foi possível ler o arquivo.')}finally{setReading(false)}
  }
  const update=(id:string,patch:Partial<ImportRow>)=>setRows(prev=>prev.map(r=>r.id===id?{...r,...patch}:r))
  const commit=async()=>{
    setError('');setMessage('')
    try {const next=applyImport(data,account,rows);await onSave(next);setMessage(`${accepted.length} movimentações importadas/conciliadas.`);setRows([]);setCsv([]);setFileName('')}
    catch(e){setError(e instanceof Error?e.message:'Falha ao importar.')}
  }
  return <div className="space-y-5">
    <div><h2 className="text-xl font-bold text-slate-900">Importar extrato</h2><p className="mt-1 text-sm text-slate-500">Revise antes de gravar. O arquivo é processado neste navegador; somente os lançamentos confirmados são enviados ao banco.</p></div>
    <div className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2"><Field label="Conta do extrato"><select disabled={busy||reading} className={inputClass} value={account} onChange={e=>{setAccount(e.target.value);setRows(prev=>prev.map(r=>({...r,reconcileId:undefined})))}}><option value="">Selecione</option>{data.accounts.filter(a=>!a.archived).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></Field><Field label="Arquivo OFX ou CSV (até 2 MB)"><input type="file" accept=".ofx,.csv" disabled={busy||reading||!account} className={inputClass} onChange={e=>{void read(e.target.files?.[0]);e.target.value=''}}/></Field></div>
    {reading&&<p role="status">Lendo arquivo…</p>}
    {!!csv.length&&<div className="space-y-3 rounded-xl border bg-white p-5"><h3 className="font-semibold">Colunas do CSV — {fileName}</h3><p className="text-xs text-slate-500">Primeira linha: cabeçalhos. Datas em DD/MM/AAAA ou AAAA-MM-DD. Linhas com erros impedem a importação inteira.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={split} onChange={e=>setSplit(e.target.checked)}/>Crédito e débito em colunas separadas</label><div className="grid gap-3 sm:grid-cols-3">{(['date','description',...(split?['credit','debit']:['amount'])] as (keyof CsvMapping)[]).map(key=><Field key={key} label={{date:'Data',description:'Descrição',amount:'Valor com sinal',credit:'Crédito',debit:'Débito',decimal:'Decimal'}[key]}><select className={inputClass} value={mapping[key]??-1} onChange={e=>setMapping({...mapping,[key]:Number(e.target.value)})}><option value={-1}>Selecione a coluna</option>{csv[0].map((h,i)=><option key={i} value={i}>{h||`Coluna ${i+1}`}</option>)}</select></Field>)}<Field label="Separador decimal"><select className={inputClass} value={mapping.decimal} onChange={e=>setMapping({...mapping,decimal:e.target.value as ','|'.'})}><option value=",">Vírgula: 1.234,56</option><option value=".">Ponto: 1,234.56</option></select></Field></div><button className={secondaryClass} disabled={busy} onClick={()=>{try{setError('');const required=split?[mapping.date,mapping.description,mapping.credit,mapping.debit]:[mapping.date,mapping.description,mapping.amount];if(required.some(i=>i==null||i<0))throw new Error('Selecione todas as colunas.');prepare(parseCsv(csv,{...mapping,debit:split?mapping.debit:undefined,credit:split?mapping.credit:undefined}))}catch(e){setError(e instanceof Error?e.message:'CSV inválido')}}}>Gerar prévia</button></div>}
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}{message&&<p role="status" className="rounded-lg bg-teal-50 p-3 text-sm text-teal-800">{message}</p>}
    {!!rows.length&&<><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">{rows.length} linhas · {rows.filter(duplicate).length} já importadas · <strong>{accepted.length} para confirmar</strong></p><button className={buttonClass} disabled={busy||!accepted.length||!account} onClick={()=>void commit()}>{busy?'Gravando…':'Confirmar importação'}</button></div><p className="text-xs text-slate-500">Transferências internas não entram em receitas/despesas. Importe os dois extratos para registrar os dois lados. Concilie lançamentos existentes, previstos ou pagos manualmente, pelo mesmo valor e conta; candidatos não são selecionados automaticamente. Sem identificador bancário, a comparação usa data, descrição, valor e repetição da linha.</p>
      <div className="space-y-3">{rows.slice(page*25,(page+1)*25).map(r=>{
        const dup=duplicate(r);const candidates=data.transactions.filter(t=>!t.importKeys?.length&&t.accountId===account&&t.amount===r.amount&&t.kind===r.kind)
        return <div key={r.id} className={`rounded-xl border bg-white p-4 ${dup||r.skip?'opacity-60':''}`}><div className="flex justify-between gap-3"><div><p className="font-medium text-slate-900">{r.description}</p><p className="text-xs text-slate-500">{dateLabel(r.date)} {dup?'· Já importada':''}</p></div><strong className={r.amount<0?'text-rose-700':'text-teal-700'}>{money(r.amount)}</strong></div><div className="mt-3 grid gap-3 sm:grid-cols-3"><Field label="Categoria"><select disabled={dup||busy} className={inputClass} value={r.categoryId} onChange={e=>update(r.id,{categoryId:e.target.value})}><option value="">Sem categoria</option>{data.categories.filter(c=>!c.archived).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Classificação"><select disabled={dup||busy} className={inputClass} value={r.kind} onChange={e=>update(r.id,{kind:e.target.value as Kind,reconcileId:undefined})}><option value={r.amount>0?'income':'expense'}>{r.amount>0?'Receita':'Despesa'}</option><option value="transfer">Transferência interna</option></select></Field><Field label="Conciliar com lançamento"><select disabled={dup||busy} className={inputClass} value={r.reconcileId||''} onChange={e=>update(r.id,{reconcileId:e.target.value||undefined})}><option value="">Criar novo lançamento</option>{candidates.map(t=><option key={t.id} value={t.id}>{t.status==='paid'?'Pago':'Previsto'} · {dateLabel(t.date)} · {t.description}{t.installment?` (${t.installment}/${t.installments})`:''}</option>)}</select></Field></div><div className="mt-3 flex flex-wrap gap-4 text-xs"><label><input type="checkbox" disabled={dup||busy} checked={!!r.skip} onChange={e=>update(r.id,{skip:e.target.checked})}/> Ignorar esta linha</label><label><input type="checkbox" disabled={dup||busy||!r.categoryId} checked={!!r.learn} onChange={e=>update(r.id,{learn:e.target.checked})}/> Usar esta categoria em descrições iguais no futuro</label></div></div>
      })}</div><div className="flex items-center justify-end gap-3"><button className={secondaryClass} disabled={page===0} onClick={()=>setPage(page-1)}>Anterior</button><span className="text-sm">{page+1} / {Math.ceil(rows.length/25)}</span><button className={secondaryClass} disabled={(page+1)*25>=rows.length} onClick={()=>setPage(page+1)}>Próxima</button></div></>}
    {!rows.length&&!csv.length&&!reading&&<Empty>Escolha a conta e importe um extrato para começar. Nenhum lançamento será criado antes da sua confirmação.</Empty>}
  </div>
}
