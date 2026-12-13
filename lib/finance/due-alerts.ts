import { addDays, daysUntil, today, type FinanceData, type Transaction } from './domain'

export type DueAlert = { transaction: Transaction; days: number; label: string }

export function financeDueAlerts(data: FinanceData, date = today()): DueAlert[] {
  return data.transactions
    .filter(t => t.kind === 'expense' && t.status === 'planned')
    .map(transaction => {
      const days = daysUntil(transaction.date, date)
      return { transaction, days, label: days < 0 ? 'Vencida' : days === 0 ? 'Vence hoje' : 'Vence em 48 horas' }
    })
    .filter(alert => alert.days <= 0 || alert.days === 2)
    .sort((a, b) => a.transaction.date.localeCompare(b.transaction.date))
}

export function financeCalendarTransactions(data: FinanceData, from: string, to: string): Transaction[] {
  return data.transactions.filter(t => t.kind === 'expense' && t.status === 'planned' && t.date >= from && t.date <= to)
}

export function calendarReminderDate(dueDate: string): string { return addDays(dueDate, -2) }
