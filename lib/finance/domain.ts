export type Kind = 'income' | 'expense' | 'transfer'
export interface Account { id: string; name: string; openingBalance: number; openingDate: string; archived?: boolean }
export interface Category { id: string; name: string; fixed: boolean; archived?: boolean }
export interface Transaction {
  id: string; description: string; amount: number; kind: Kind; accountId: string; categoryId: string
  date: string; status: 'planned' | 'paid'; paidDate?: string; method?: string; notes?: string
  seriesId?: string; occurrence?: number; installment?: number; installments?: number; transferId?: string
  importKeys?: string[]
}
export interface Series {
  id: string; description: string; amount: number; accountId: string; categoryId: string
  start: string; end?: string; frequency: 'weekly' | 'monthly' | 'yearly'; installments?: number; active: boolean
}
export interface Rule { id: string; pattern: string; categoryId: string }
export interface FinanceData {
  accounts: Account[]; categories: Category[]; transactions: Transaction[]; series: Series[]; rules: Rule[]
  settings: { reminders: number[] }
}
export interface ImportRow {
  id: string; date: string; description: string; amount: number; fingerprint: string; bankId?: string
  categoryId: string; kind: Kind; skip?: boolean; reconcileId?: string; learn?: boolean
}
export const uid = () => crypto.randomUUID()
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date())
export const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style:'currency', currency:'BRL' })
export const moneyInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')
export const dateLabel = (date: string) => date ? date.split('-').reverse().join('/') : '—'
export const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
export function parseMoney(text: string): number {
  const s = text.trim().replace(/^R\$\s*/, '').replace(/\s/g, '')
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(s)) throw new Error('Informe o valor em reais, por exemplo 1.234,56.')
  const n = Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100)
  if (!Number.isSafeInteger(n) || Math.abs(n) > 1e13) throw new Error('Valor fora do limite permitido.')
  return n
}
export function validDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number(s.slice(0,4)) >= 1900 && Number(s.slice(0,4)) <= 2200 && !Number.isNaN(Date.parse(s)) && new Date(s + 'T12:00:00Z').toISOString().slice(0,10) === s
}
export function addMonths(date: string, months: number): string {
  const [y,m,d] = date.split('-').map(Number)
  const first = new Date(Date.UTC(y,m - 1 + months,1,12))
  const last = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
  first.setUTCDate(Math.min(d,last))
  return first.toISOString().slice(0,10)
}
export function addDays(date: string, days: number): string {
  const d = new Date(date+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+days); return d.toISOString().slice(0,10)
}
export function daysUntil(date: string, now = today()): number { return Math.round((Date.parse(date)-Date.parse(now))/86400000) }
export const effectiveDate = (t: Transaction) => t.status === 'paid' ? (t.paidDate || t.date) : t.date
export function emptyFinance(): FinanceData {
  return {accounts:[], transactions:[], series:[], rules:[], settings:{reminders:[2,0]}, categories:[
    {id:'fixed',name:'Despesas fixas',fixed:true}, {id:'operations',name:'Despesas operacionais',fixed:false},
    {id:'software',name:'Sistemas e assinaturas',fixed:true}, {id:'staff',name:'Equipe administrativa',fixed:true},
    {id:'purchases',name:'Compras e materiais',fixed:false}, {id:'fees',name:'Despesas financeiras',fixed:false},
    {id:'revenue',name:'Receitas internas',fixed:false},
  ]}
}
export function classify(description: string, state: FinanceData): string {
  const text=normalize(description)
  const rule=state.rules.find(r=>text===normalize(r.pattern) && state.categories.some(c=>c.id===r.categoryId && !c.archived))
  if(rule) return rule.categoryId
  const guesses:[RegExp,string][]=[[/aluguel|internet|mensalidade/,'fixed'],[/energia|agua|luz/,'operations'],[/software|assinatura|sistema/,'software'],[/tarifa|taxa bancaria|juros/,'fees'],[/salario|folha/,'staff']]
  return guesses.find(([pattern,id])=>pattern.test(text) && state.categories.some(c=>c.id===id && !c.archived))?.[1] || ''
}
export function generateSeries(series: Series, existing: Transaction[], horizon: string): Transaction[] {
  if(!series.active) return []
  if(!validDate(series.start) || !Number.isSafeInteger(series.amount) || series.amount===0) throw new Error('Confira valor e início da recorrência.')
  if(!validDate(horizon) || (series.end && (!validDate(series.end)||series.end<series.start)))throw new Error('Confira a data final da recorrência.')
  if(series.installments!=null && (!Number.isInteger(series.installments)||series.installments<1||series.installments>1000))throw new Error('Informe entre 1 e 1.000 parcelas.')
  const end=series.end&&series.end<horizon?series.end:horizon
  const [year,month]=series.start.split('-').map(Number)
  const [endYear,endMonth]=end.split('-').map(Number)
  const count=series.installments ?? Math.max(0, series.frequency==='weekly' ? Math.floor(daysUntil(end,series.start)/7)+1 : Math.floor(((endYear-year)*12+endMonth-month)/(series.frequency==='yearly'?12:1))+1)
  const existingOccurrences=new Set(existing.filter(t=>t.seriesId===series.id).map(t=>t.occurrence))
  const result:Transaction[]=[]
  for(let i=0;i<count;i++) {
    const date=series.frequency==='weekly' ? addDays(series.start,i*7) : addMonths(series.start,i*(series.frequency==='yearly'?12:1))
    if((series.end && date>series.end) || (!series.installments && date>horizon)) break
    if(existingOccurrences.has(i)) continue
    const amount=series.installments ? Math.sign(series.amount)*(Math.floor(Math.abs(series.amount)/count)+(i<Math.abs(series.amount)%count?1:0)) : series.amount
    if(amount===0) throw new Error('O valor total deve permitir ao menos um centavo por parcela.')
    result.push({id:`series:${series.id}:${i}`,description:series.description,amount,kind:amount>0?'income':'expense',accountId:series.accountId,categoryId:series.categoryId,date,status:'planned',seriesId:series.id,occurrence:i,installment:series.installments?i+1:undefined,installments:series.installments})
  }
  return result
}
export function reviseSeries(transactions: Transaction[], series: Series, horizon: string): Transaction[] {
  const kept=transactions.filter(t=>t.seriesId!==series.id || t.status==='paid')
  const paid=kept.filter(t=>t.seriesId===series.id)
  const generated=generateSeries(series,kept,horizon)
  if(series.installments && paid.length) {
    if(paid.some(t=>(t.occurrence??0)>=series.installments! || Math.sign(t.amount)!==Math.sign(series.amount)))throw new Error('A quantidade e o tipo devem preservar as parcelas já pagas.')
    const remainder=Math.abs(series.amount)-paid.reduce((sum,t)=>sum+Math.abs(t.amount),0)
    if((!generated.length&&remainder!==0)||(generated.length&&remainder<generated.length))throw new Error('O total deve cobrir as parcelas pagas e as parcelas restantes.')
    generated.forEach((t,i)=>{t.amount=Math.sign(series.amount)*(Math.floor(remainder/generated.length)+(i<remainder%generated.length?1:0))})
  }
  return [...kept,...generated]
}
export function expandSeries(state: FinanceData, horizon = addMonths(today(),12)): FinanceData {
  let transactions=[...state.transactions]
  for(const series of state.series) transactions.push(...generateSeries(series,transactions,horizon))
  return {...state,transactions}
}
export function totals(transactions: Transaction[]) {
  return transactions.reduce((s,t)=>{
    if(t.kind==='transfer') return s
    if(t.status==='paid') {if(t.amount>0)s.income+=t.amount; else s.expense-=t.amount; s.net+=t.amount}
    else if(t.amount>0)s.pendingIncome+=t.amount; else s.pendingExpense-=t.amount
    return s
  },{income:0,expense:0,net:0,pendingIncome:0,pendingExpense:0})
}
export function accountBalance(account: Account, transactions: Transaction[], until=today(), projected=false):number {
  if(until<account.openingDate) return 0
  return account.openingBalance+transactions.filter(t=>t.accountId===account.id && (projected || t.status==='paid') && ((projected&&t.status==='planned') || effectiveDate(t)>=account.openingDate) && effectiveDate(t)<=until).reduce((sum,t)=>sum+t.amount,0)
}
export function importKey(accountId:string, row:Pick<ImportRow,'fingerprint'|'bankId'>):string {return `${accountId}:${row.bankId ? `bank:${row.bankId}` : row.fingerprint}`}
export function applyImport(state:FinanceData,accountId:string,rows:ImportRow[]):FinanceData {
  if(!state.accounts.some(a=>a.id===accountId && !a.archived))throw new Error('Selecione uma conta ativa.')
  const transactions=state.transactions.map(t=>({...t,importKeys:[...(t.importKeys||[])]}))
  const seen=new Set(transactions.flatMap(t=>t.importKeys)); const rules=state.rules.map(r=>({...r}))
  for(const row of rows) {
    const key=importKey(accountId,row)
    if(row.skip || seen.has(key))continue
    if(!validDate(row.date) || !Number.isSafeInteger(row.amount) || !row.amount)throw new Error('Extrato contém data ou valor inválido.')
    if(row.categoryId && !state.categories.some(c=>c.id===row.categoryId))throw new Error('Categoria inválida.')
    if(row.reconcileId) {
      const t=transactions.find(t=>t.id===row.reconcileId)
      if(!t || t.importKeys.length || t.accountId!==accountId || t.amount!==row.amount || t.kind!==row.kind)throw new Error('Conciliação inválida: conta, tipo e valor devem coincidir com um lançamento ainda não conciliado.')
      t.status='paid';t.paidDate=row.date;t.categoryId=row.categoryId;t.importKeys.push(key)
    } else transactions.push({id:uid(),description:row.description,amount:row.amount,kind:row.kind,date:row.date,paidDate:row.date,status:'paid',accountId,categoryId:row.categoryId,importKeys:[key]})
    seen.add(key)
    if(row.learn && row.categoryId && row.description.trim()) {
      const pattern=normalize(row.description)
      const existing=rules.find(r=>r.pattern===pattern)
      if(existing) existing.categoryId=row.categoryId
      else rules.push({id:uid(),pattern,categoryId:row.categoryId})
    }
  }
  return {...state,transactions,rules}
}
export function validateFinance(s:FinanceData) {
  if(s.transactions.length>25000)throw new Error('Limite de 25.000 lançamentos deste módulo atingido.')
  for(const t of s.transactions) {
    if(!validDate(t.date) || (t.paidDate && !validDate(t.paidDate)) || !Number.isSafeInteger(t.amount) || t.amount===0 || !t.description.trim())throw new Error('Lançamento com data, descrição ou valor inválido.')
    if(t.status==='paid' && effectiveDate(t)>today())throw new Error('Pagamentos futuros devem ficar como previstos.')
    if((t.kind==='expense' && t.amount>0)||(t.kind==='income' && t.amount<0))throw new Error('O sinal do valor não corresponde ao tipo do lançamento.')
    if(!s.accounts.some(a=>a.id===t.accountId) || (t.categoryId && !s.categories.some(c=>c.id===t.categoryId)))throw new Error('Conta ou categoria não encontrada.')
  }
}
