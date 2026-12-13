import { supabase } from '@/lib/supabase/client'
import { emptyFinance, validateFinance, type FinanceData } from '@/lib/finance/domain'

export interface FinanceSnapshot { data:FinanceData; version:number; updated_at?:string }
function errorMessage(error:{message:string;code?:string}):Error {
  if(error.code==='40001' || error.message.includes('FINANCE_CONFLICT'))return new Error('Outra pessoa alterou o Financeiro. Recarregue os dados e repita a alteração; nada foi sobrescrito.')
  if(['42P01','PGRST205','PGRST202'].includes(error.code||''))return new Error('O Financeiro ainda não foi ativado no banco. Aplique a migração 20261122230000_internal_finance.sql no projeto Supabase configurado.')
  return new Error(`Não foi possível acessar o Financeiro: ${error.message}`)
}
export async function loadFinance():Promise<FinanceSnapshot> {
  const {data,error}=await supabase.from('internal_finance_workspace').select('data,version,updated_at').eq('id','company').maybeSingle()
  if(error)throw errorMessage(error)
  if(!data)throw new Error('Sem acesso ao Financeiro. Confirme seu perfil de administrador/financeiro e a ativação do módulo no banco.')
  return {data:data.data?.accounts ? data.data as FinanceData : emptyFinance(),version:data.version,updated_at:data.updated_at}
}
export async function saveFinance(snapshot:FinanceSnapshot,next:FinanceData):Promise<FinanceSnapshot> {
  validateFinance(next)
  const {data,error}=await supabase.rpc('save_internal_finance',{expected_version:snapshot.version,next_data:next}).single()
  if(error)throw errorMessage(error)
  const result=data as {data:FinanceData;version:number;updated_at:string}|null
  if(!result)throw new Error('O banco não confirmou a gravação. Recarregue antes de tentar novamente.')
  return result
}
