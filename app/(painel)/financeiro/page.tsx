'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, Building2, Plus, RefreshCw, Wallet } from 'lucide-react'
import { useCurrentUser } from '@/lib/hooks/useCurrentUser'
import { isSuperAdminEmail } from '@/lib/utils/roles'
import { loadFinance, saveFinance, type FinanceSnapshot } from '@/lib/services/internal-finance'
import { addMonths, daysUntil, dateLabel, effectiveDate, emptyFinance, expandSeries, money, today, type FinanceData, type Series, type Transaction } from '@/lib/finance/domain'
import EntryForm from '@/components/finance/EntryForm'
import ImportPanel from '@/components/finance/ImportPanel'
import Registers from '@/components/finance/Registers'
import FinanceReports, { exportTransactions } from '@/components/finance/FinanceReports'
import { buttonClass, Empty, inputClass, secondaryClass } from '@/components/finance/ui'
import { financeDueAlerts } from '@/lib/finance/due-alerts'

const TABS=[['overview','Visão geral'],['transactions','Transações'],['import','Importar extrato'],['payables','Contas a pagar'],['series','Recorrências e parcelas'],['reports','Relatórios'],['categories','Categorias'],['accounts','Contas bancárias'],['settings','Configurações']] as const
type Tab=typeof TABS[number][0]
type Editor={entry?:Transaction;series?:Series;seriesMode?:boolean}

export default function FinanceiroPage() {
  const {user,loading:authLoading,error:authError}=useCurrentUser()
  const allowed=!!user&&(user.role==='admin'||user.role==='financeiro'||isSuperAdminEmail(user.email))
  const [snapshot,setSnapshot]=useState<FinanceSnapshot|null>(null)
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const [tab,setTab]=useState<Tab>('overview'),[month,setMonth]=useState(today().slice(0,7)),[allDates,setAllDates]=useState(false)
  const [account,setAccount]=useState(''),[category,setCategory]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState('all'),[kind,setKind]=useState('all'),[due,setDue]=useState('all')
  const [editor,setEditor]=useState<Editor|null>(null),[page,setPage]=useState(0)
  const lock=useRef(false)
  const data=useMemo(()=>snapshot?.data||emptyFinance(),[snapshot])
  const reload=useCallback(async()=>{
    if(!allowed||lock.current)return
    lock.current=true
    setLoading(true);setError('');setNotice('')
    try {
      let result=await loadFinance()
      const expanded=expandSeries(result.data)
      if(expanded.transactions.length!==result.data.transactions.length)result=await saveFinance(result,expanded)
      setSnapshot(result)
    }catch(e){setError(e instanceof Error?e.message:'Falha ao carregar o Financeiro.')}
    finally{setLoading(false);lock.current=false}
  },[allowed])
  useEffect(()=>{if(allowed)void reload();else if(!authLoading)setLoading(false)},[allowed,authLoading,reload])
  const commit=async(next:FinanceData)=>{
    if(lock.current)throw new Error('Aguarde a gravação em andamento.')
    if(!snapshot)throw new Error('Ative o módulo no banco e carregue os dados antes de salvar.')
    lock.current=true;setBusy(true);setError('');setNotice('')
    try{const saved=await saveFinance(snapshot,next);setSnapshot(saved);setNotice('Alterações salvas.')}catch(e){setError(e instanceof Error?e.message:'Falha ao salvar.');throw e}finally{lock.current=false;setBusy(false)}
  }
  const scope=useMemo(()=>data.transactions.filter(t=>(!account||t.accountId===account)&&(!category||t.categoryId===category)),[data,account,category])
  const periodRows=useMemo(()=>scope.filter(t=>allDates||effectiveDate(t).startsWith(month)),[scope,allDates,month])
  const alerts=financeDueAlerts({...data,transactions:scope}).map(alert=>alert.transaction)
  const tableRows=useMemo(()=>{
    let list=tab==='payables'?scope.filter(t=>t.kind==='expense'):periodRows
    if(tab==='payables')list=list.filter(t=>{
      const days=daysUntil(t.date)
      if(due==='paid')return t.status==='paid'&&(allDates||effectiveDate(t).startsWith(month))
      if(t.status==='paid')return false
      if(due==='late')return days<0
      if(due==='today')return days===0
      if(due==='7'||due==='30')return days>=0&&days<=Number(due)
      return allDates||t.date.startsWith(month)
    })
    else list=list.filter(t=>(status==='all'||t.status===status)&&(kind==='all'||t.kind===kind))
    return list.filter(t=>t.description.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>tab==='payables'?a.date.localeCompare(b.date):effectiveDate(b).localeCompare(effectiveDate(a)))
  },[scope,periodRows,tab,due,status,kind,search,allDates,month])
  useEffect(()=>setPage(0),[tab,month,account,category,allDates,search,status,kind,due])
  const markPaid=async(t:Transaction)=>{
    try{await commit({...data,transactions:data.transactions.map(x=>x.id===t.id||(t.transferId&&x.transferId===t.transferId)?{...x,status:'paid',paidDate:today()}:x)})}catch{/* erro exibido no painel */}
  }
  const switchTab=(next:Tab)=>{setTab(next);setSearch('');setPage(0);setNotice('')}
  if(authLoading)return <div className="p-8 text-sm text-slate-500">Verificando acesso ao Financeiro…</div>
  if(!allowed)return <div className="m-6 rounded-xl border bg-white p-8"><Wallet className="mb-3 text-slate-400"/><h1 className="text-xl font-bold">Financeiro</h1><p className="mt-2 text-sm text-slate-600">{authError?'Não foi possível confirmar seu acesso. Atualize a página após restabelecer a conexão.':'Disponível para administradores e equipe financeira.'}</p></div>
  return <div className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-7">
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-teal-700"><Building2 size={15}/> Gestão interna</div><h1 className="text-3xl font-bold tracking-tight">Financeiro</h1><p className="mt-2 text-sm text-slate-500">Custos, contas e caixa da empresa. Independente dos fretes e motoristas.</p></div><div className="flex gap-2"><button className={secondaryClass} disabled={busy||loading} onClick={()=>void reload()} aria-label="Atualizar Financeiro"><RefreshCw size={16} className={loading?'animate-spin':''}/></button><button className={buttonClass} disabled={busy||loading||!snapshot||!data.accounts.some(a=>!a.archived)} onClick={()=>setEditor({})}><Plus size={17}/>Novo lançamento</button></div></header>
    <nav aria-label="Seções do Financeiro" className="mb-6 flex gap-1 overflow-x-auto border-b border-slate-200">{TABS.map(([id,label])=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>switchTab(id)} className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${tab===id?'border-teal-700 text-teal-800':'border-transparent text-slate-500 hover:text-slate-900'}`}>{label}</button>)}</nav>
    {error&&<div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><strong>Não foi possível concluir a operação.</strong><p className="mt-1">{error}</p>{!snapshot&&<p className="mt-2">Nenhum dado demonstrativo foi carregado. Os cadastros serão liberados após a conexão com o banco.</p>}</div>}
    {notice&&<p role="status" className="mb-4 rounded-lg bg-teal-50 p-3 text-sm text-teal-800">{notice}</p>}
    {loading?<Empty>Carregando os dados financeiros…</Empty>:<>
    {['overview','transactions','payables','reports'].includes(tab)&&<div className="mb-5 flex flex-wrap gap-3 rounded-xl border bg-white p-4"><label className="text-xs font-medium text-slate-500">Mês / ano<input type="month" aria-label="Mês e ano" className={`${inputClass} mt-1`} value={month} disabled={allDates||(tab==='payables'&&!['all','paid'].includes(due))} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))setMonth(e.target.value)}}/></label><label className="text-xs font-medium text-slate-500">Conta<select aria-label="Filtrar conta" className={`${inputClass} mt-1`} value={account} onChange={e=>setAccount(e.target.value)}><option value="">Todas as contas</option>{data.accounts.map(a=><option key={a.id} value={a.id}>{a.name}{a.archived?' (arquivada)':''}</option>)}</select></label><label className="text-xs font-medium text-slate-500">Categoria<select aria-label="Filtrar categoria" className={`${inputClass} mt-1`} value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas as categorias</option>{data.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>{(tab!=='payables'||['all','paid'].includes(due))&&<label className="flex items-center gap-2 self-end py-2 text-sm"><input type="checkbox" checked={allDates} onChange={e=>setAllDates(e.target.checked)}/>Todo o histórico</label>}</div>}
    {tab==='overview'&&!!alerts.length&&<div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4"><div className="flex items-center gap-2 text-sm font-semibold text-amber-900"><Bell size={17}/>{alerts.length} compromisso(s) precisam de atenção</div><div className="mt-2 space-y-1">{alerts.slice(0,4).map(t=><p key={t.id} className="text-sm text-amber-900">{t.description} · {dateLabel(t.date)} · {money(-t.amount)} — {daysUntil(t.date)<0?'vencida':daysUntil(t.date)===0?'vence hoje':'vence em 48 horas'}</p>)}</div><button className="mt-2 text-sm font-semibold text-amber-900 underline" onClick={()=>switchTab('payables')}>Ver contas a pagar</button></div>}
    {!snapshot&&<p className="mb-5 text-sm text-slate-500">Módulo aguardando ativação. Os valores abaixo não representam o saldo da empresa.</p>}
    {(tab==='overview'||tab==='reports')&&(snapshot?<FinanceReports data={data} rows={periodRows} month={month} account={account} category={category} full={tab==='reports'}/>:<Empty>Conecte o banco para consultar indicadores e relatórios.</Empty>)}
    {(tab==='transactions'||tab==='payables')&&<section className="space-y-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-bold">{tab==='payables'?'Contas a pagar':'Receitas, despesas e transferências'}</h2><p className="text-sm text-slate-500">{tableRows.length} lançamentos{tab==='payables'?` · ${due==='paid'?'Pago':'A pagar'}: ${money(-tableRows.reduce((s,t)=>s+t.amount,0))} · ${allDates?'todo o histórico':['all','paid'].includes(due)?month:'janela de vencimento selecionada'}`:''}</p></div><button className={secondaryClass} disabled={!tableRows.length} onClick={()=>exportTransactions(tableRows,data)}>Exportar CSV</button></div><div className="flex flex-wrap gap-3"><input aria-label="Buscar lançamento" placeholder="Buscar descrição…" className={`${inputClass} sm:!w-64`} value={search} onChange={e=>setSearch(e.target.value)}/>{tab==='payables'?<select aria-label="Filtrar vencimento" className={`${inputClass} sm:!w-56`} value={due} onChange={e=>setDue(e.target.value)}><option value="all">Todas as pendentes</option><option value="late">Vencidas</option><option value="today">Vencem hoje</option><option value="7">Próximos 7 dias</option><option value="30">Próximos 30 dias</option><option value="paid">Histórico de pagamentos</option></select>:<><select aria-label="Filtrar situação" className={`${inputClass} sm:!w-44`} value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Todas as situações</option><option value="planned">Previstos</option><option value="paid">Realizados</option></select><select aria-label="Filtrar tipo" className={`${inputClass} sm:!w-44`} value={kind} onChange={e=>setKind(e.target.value)}><option value="all">Todos os tipos</option><option value="income">Receitas</option><option value="expense">Despesas</option><option value="transfer">Transferências</option></select></>}</div>
      {!tableRows.length?<Empty>Nenhum lançamento encontrado. Ajuste os filtros ou cadastre uma movimentação.</Empty>:<div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-100 text-xs text-slate-500"><tr>{['Data','Descrição','Categoria / conta','Valor','Situação','Ações'].map(h=><th key={h} className="whitespace-nowrap p-4">{h}</th>)}</tr></thead><tbody>{tableRows.slice(page*25,(page+1)*25).map(t=>{const late=t.status==='planned'&&t.date<today();return <tr key={t.id} className="border-t border-slate-100"><td className="whitespace-nowrap p-4">{dateLabel(t.date)}{t.paidDate&&<span className="block text-xs text-slate-400">Pago: {dateLabel(t.paidDate)}</span>}</td><td className="p-4 font-medium">{t.description}{t.installment&&<span className="block text-xs text-slate-500">Parcela {t.installment}/{t.installments}</span>}{t.kind==='transfer'&&<span className="block text-xs text-sky-700">Transferência interna</span>}</td><td className="p-4 text-xs text-slate-500">{data.categories.find(c=>c.id===t.categoryId)?.name||'Sem categoria'}<span className="block">{data.accounts.find(a=>a.id===t.accountId)?.name}</span></td><td className={`whitespace-nowrap p-4 font-semibold tabular-nums ${t.amount<0?'text-rose-700':'text-teal-700'}`}>{money(t.amount)}</td><td className="p-4"><span className={`whitespace-nowrap rounded-full px-2 py-1 text-xs ${t.status==='paid'?'bg-teal-50 text-teal-800':late?'bg-rose-50 text-rose-700':'bg-amber-50 text-amber-800'}`}>{t.status==='paid'?'Realizado':late?'Vencida':t.date===today()?'Vence hoje':'Previsto'}</span></td><td className="p-4"><div className="flex gap-2">{t.kind!=='transfer'&&<button disabled={busy} className={secondaryClass} onClick={()=>setEditor({entry:t})}>Editar</button>}{t.status==='planned'&&<button disabled={busy} className={secondaryClass} onClick={()=>void markPaid(t)}>Registrar {t.amount<0?'pagamento':'recebimento'}</button>}</div></td></tr>})}</tbody></table></div>}
      {tableRows.length>25&&<div className="flex items-center justify-end gap-3"><button className={secondaryClass} disabled={page===0} onClick={()=>setPage(page-1)}>Anterior</button><span className="text-sm">Página {page+1} de {Math.ceil(tableRows.length/25)}</span><button className={secondaryClass} disabled={(page+1)*25>=tableRows.length} onClick={()=>setPage(page+1)}>Próxima</button></div>}
    </section>}
    {tab==='import'&&(snapshot?<ImportPanel data={data} onSave={commit} busy={busy}/>:<Empty>Ative o módulo no banco para importar extratos.</Empty>)}
    {tab==='series'&&<section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">Recorrências e parcelamentos</h2><p className="mt-1 text-sm text-slate-500">Projeção de recorrências até {dateLabel(addMonths(today(),12))}. Compras parceladas são geradas integralmente.</p></div><button className={buttonClass} disabled={busy||!snapshot||!data.accounts.some(a=>!a.archived)} onClick={()=>setEditor({seriesMode:true})}>Nova recorrência / compra</button></div>{!data.series.length?<Empty>Cadastre despesas recorrentes ou uma compra parcelada para organizar os próximos vencimentos.</Empty>:<div className="grid gap-4 lg:grid-cols-2">{data.series.map(s=>{const occurrences=data.transactions.filter(t=>t.seriesId===s.id);const pending=occurrences.filter(t=>t.status==='planned');return <div key={s.id} className="rounded-xl border bg-white p-5"><div className="flex justify-between gap-3"><h3 className="font-semibold">{s.description}</h3><span className="text-xs text-slate-500">{s.active?'Ativa':'Encerrada'}</span></div><p className="mt-2 text-sm text-slate-500">{s.installments?`${s.installments} parcelas · Total ${money(Math.abs(s.amount))}`:`${s.frequency==='weekly'?'Semanal':s.frequency==='monthly'?'Mensal':'Anual'} · ${money(Math.abs(s.amount))}`} · desde {dateLabel(s.start)}{s.end?` até ${dateLabel(s.end)}`:''}</p><p className="mt-3 font-semibold">{pending.length} pendentes · {money(Math.abs(pending.reduce((n,t)=>n+t.amount,0)))}</p><div className="mt-4 flex gap-2"><button className={secondaryClass} disabled={busy} onClick={()=>setEditor({series:s,seriesMode:true})}>Editar série</button>{s.active&&<button className={secondaryClass} disabled={busy} onClick={async()=>{try{await commit({...data,series:data.series.map(x=>x.id===s.id?{...x,active:false}:x)})}catch{/* erro exibido */}}}>Encerrar geração</button>}</div><p className="mt-2 text-xs text-slate-400">Encerrar mantém as obrigações já geradas e impede novas ocorrências.</p></div>})}</div>}</section>}
    {(tab==='accounts'||tab==='categories'||tab==='settings')&&(snapshot?<Registers key={tab} data={data} onSave={commit} busy={busy} section={tab}/>:<Empty>Ative o módulo no banco para gerenciar cadastros e configurações.</Empty>)}
    </>}
    {editor&&<EntryForm data={data} {...editor} onSave={commit} onClose={()=>setEditor(null)} busy={busy}/>}
  </div>
}
