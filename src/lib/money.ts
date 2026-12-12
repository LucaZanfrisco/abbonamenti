import { PAYMENTS_PER_YEAR, type Subscription } from '../types'
import { addDays, nextRenewal, parseISODate, startOfToday } from './dates'

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' })

export function formatEuro(value: number): string {
  return euro.format(value)
}

/** Accetta "9,99", "9.99", "€ 1.234,50", "1234.5". Restituisce null se non è un numero. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[€\s]/g, '')
  if (!s) return null
  if (s.includes(',')) {
    // Formato italiano: i punti sono separatori delle migliaia.
    s = s.replace(/\./g, '').replace(',', '.')
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** L'abbonamento ha un prezzo pieno più alto di quello pagato. */
export function hasDiscount(sub: Subscription): sub is Subscription & { fullPrice: number } {
  return sub.fullPrice !== undefined && sub.fullPrice > sub.amount
}

/** Importo dell'addebito in una certa data: scontato fino a `discountEndsAt` (incluso), poi pieno. */
export function priceOn(sub: Subscription, date: Date): number {
  if (hasDiscount(sub) && sub.discountEndsAt && date > parseISODate(sub.discountEndsAt)) {
    return sub.fullPrice
  }
  return sub.amount
}

/** Importo del prossimo addebito. */
export function effectivePrice(sub: Subscription, today: Date = startOfToday()): number {
  return priceOn(sub, nextRenewal(sub.renewalAnchor, sub.frequency, today))
}

/** Lo sconto vale ancora per il prossimo addebito. */
export function discountActive(sub: Subscription, today: Date = startOfToday()): boolean {
  return hasDiscount(sub) && effectivePrice(sub, today) < sub.fullPrice
}

/** Data del primo addebito a prezzo pieno, se lo sconto ha una scadenza. */
export function firstFullPriceRenewal(sub: Subscription): Date | null {
  if (!hasDiscount(sub) || !sub.discountEndsAt) return null
  return nextRenewal(sub.renewalAnchor, sub.frequency, addDays(parseISODate(sub.discountEndsAt), 1))
}

/**
 * Data del primo addebito a prezzo pieno, se non è ancora arrivato:
 * è il momento da segnalare, per poter disdire in tempo.
 */
export function upcomingIncrease(sub: Subscription, today: Date = startOfToday()): Date | null {
  const date = firstFullPriceRenewal(sub)
  return date && date >= today ? date : null
}

export function yearlyCost(sub: Subscription, today: Date = startOfToday()): number {
  return effectivePrice(sub, today) * PAYMENTS_PER_YEAR[sub.frequency]
}

export function monthlyCost(sub: Subscription, today: Date = startOfToday()): number {
  return yearlyCost(sub, today) / 12
}

/** Quanto si risparmia al mese grazie allo sconto ancora attivo. */
export function monthlySavings(sub: Subscription, today: Date = startOfToday()): number {
  if (!discountActive(sub, today)) return 0
  return ((sub.fullPrice! - sub.amount) * PAYMENTS_PER_YEAR[sub.frequency]) / 12
}
