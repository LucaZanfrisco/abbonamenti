import type { Expense, Subscription } from '../types'
import { parseAmount } from './money'

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/** "9,99" trova esattamente 9,99 €; "9" trova anche 9,xx €. */
function amountMatches(query: string, prices: number[]): boolean {
  const amount = parseAmount(query)
  if (amount === null) return false
  const hasDecimals = /[.,]\d/.test(query)
  return prices.some((price) => (hasDecimals ? Math.abs(price - amount) < 0.005 : Math.floor(price) === amount))
}

function textMatches(query: string, fields: string[]): boolean {
  const haystack = normalize(fields.join(' '))
  return normalize(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}

/**
 * Cerca per testo (nome, categoria, metodo di pagamento, note) oppure per importo.
 * Confronta sia il prezzo scontato sia quello pieno: l'addebito può essere l'uno o l'altro.
 */
export function matchesQuery(sub: Subscription, query: string): boolean {
  const q = query.trim()
  if (!q) return true
  const prices = sub.fullPrice !== undefined ? [sub.amount, sub.fullPrice] : [sub.amount]
  return amountMatches(q, prices) || textMatches(q, [sub.name, sub.category, sub.paymentMethod, sub.notes])
}

/** Come matchesQuery, per un pagamento dello storico. */
export function matchesExpense(expense: Expense, query: string): boolean {
  const q = query.trim()
  if (!q) return true
  return (
    amountMatches(q, [expense.amount]) ||
    textMatches(q, [expense.description, expense.category, expense.paymentMethod, expense.notes])
  )
}
