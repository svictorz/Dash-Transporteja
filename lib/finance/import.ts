export interface BankRow { date:string; description:string; amount:number; bankId?:string; fingerprint?:string }
export interface CsvMapping {date:number;description:number;amount:number;decimal:','|'.'; debit?:number; credit?:number}
export function readCsv(text:string):string[][] {
  const first=text.replace(/^\uFEFF/,'').split(/\r?\n/)[0]
  const delimiter=first.includes(';')?';':first.includes('\t')?'\t':','
  const rows:string[][]=[];let row:string[]=[],cell='',quoted=false
  text=text.replace(/^\uFEFF/,'')
  for(let i=0;i<text.length;i++) {
    const c=text[i]
    if(c==='"') {if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
    else if(c===delimiter&&!quoted){row.push(cell.trim());cell=''}
    else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell=''}
    else cell+=c
  }
  if(quoted)throw new Error('CSV com aspas não fechadas.')
  row.push(cell.trim());if(row.some(Boolean))rows.push(row)
  return rows
}
function parseDate(raw:string):string {
  let date=raw.trim().slice(0,10)
  if(/^\d{2}\/\d{2}\/\d{4}$/.test(date))date=date.split('/').reverse().join('-')
  else if(/^\d{8}/.test(raw))date=`${raw.slice(0,4)}-${raw.slice(4,6)}-${raw.slice(6,8)}`
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date)throw new Error(`Data inválida: ${raw}`)
  return date
}
function amount(raw:string,decimal:','|'.'):number {
  let s=raw.trim().replace(/R\$|\s/g,'')
  if(/^\(.*\)$/.test(s))s='-'+s.slice(1,-1)
  s=decimal===',' ? s.replace(/\./g,'').replace(',','.') : s.replace(/,/g,'')
  if(!/^[+-]?\d+(\.\d{1,2})?$/.test(s))throw new Error(`Valor inválido: ${raw}`)
  const n=Math.round(Number(s)*100)
  if(!Number.isSafeInteger(n))throw new Error('Valor excede o limite.')
  return n
}
export function parseCsv(rows:string[][],m:CsvMapping):BankRow[] {
  if(rows.length<2)throw new Error('CSV sem movimentações. A primeira linha deve conter os cabeçalhos.')
  return rows.slice(1).map((r,i)=>{
    try {
      const value=m.debit!=null&&m.credit!=null ? Math.abs(amount(r[m.credit]||'0',m.decimal))-Math.abs(amount(r[m.debit]||'0',m.decimal)) : amount(r[m.amount]||'',m.decimal)
      if(!r[m.description]?.trim())throw new Error('Descrição vazia')
      return {date:parseDate(r[m.date]||''),description:r[m.description],amount:value}
    }catch(e){throw new Error(`Linha ${i+2}: ${e instanceof Error?e.message:'inválida'}`)}
  }).filter(r=>r.amount!==0)
}
export function parseOfx(text:string):BankRow[] {
  if(!/<OFX[\s>]/i.test(text))throw new Error('Arquivo OFX inválido.')
  const blocks=Array.from(text.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi))
  if(!blocks.length)throw new Error('Nenhuma transação encontrada no OFX.')
  return blocks.map((b,i)=>{
    const field=(tag:string)=>(new RegExp(`<${tag}>([^<\r\n]*)`,'i').exec(b[1])?.[1]||'').trim().replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
    try{return {date:parseDate(field('DTPOSTED')),amount:amount(field('TRNAMT'),'.'),description:[field('NAME'),field('MEMO')].filter(Boolean).join(' — ')||'Movimentação bancária',bankId:field('FITID')||undefined}}
    catch(e){throw new Error(`Transação ${i+1}: ${e instanceof Error?e.message:'inválida'}`)}
  }).filter(r=>r.amount!==0)
}
export function fingerprintRows(rows:BankRow[]):(BankRow & {fingerprint:string})[] {
  const occurrences=new Map<string,number>()
  return rows.map(r=>{
    const base=JSON.stringify([r.date,r.amount,r.description.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim()])
    const count=occurrences.get(base)||0;occurrences.set(base,count+1)
    return {...r,fingerprint:`row:${base}:${count}`}
  })
}
