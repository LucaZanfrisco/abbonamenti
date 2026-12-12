import type { Subscription } from '../types'
import { parseAmount } from './money'

function normalize(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

/**
 * Cerca per testo (nome, categoria, metodo di pagamento, note) oppure per importo.
 * "9,99" trova gli abbonamenti da 9,99 €; "9" trova anche quelli da 9,xx €.
 */
export function matchesQuery(sub: Subscription, query: string): boolean {
  const q = query.trim()
  if (!q) return true

  const amount = parseAmount(q)
  if (amount !== null) {
    const hasDecimals = /[.,]\d/.test(q)
    // Confronta sia il prezzo scontato sia quello pieno: l'addebito può essere l'uno o l'altro.
    const prices = sub.fullPrice !== undefined ? [sub.amount, sub.fullPrice] : [sub.amount]
    const amountMatch = prices.some((price) =>
      hasDecimals ? Math.abs(price - amount) < 0.005 : Math.floor(price) === amount,
    )
    if (amountMatch) return true
  }

  const haystack = normalize([sub.name, sub.category, sub.paymentMethod, sub.notes].join(' '))
  return normalize(q)
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}
