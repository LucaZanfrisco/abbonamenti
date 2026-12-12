import type { Frequency } from '../types'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Converte 'YYYY-MM-DD' in una Date locale a mezzanotte. */
export function parseISODate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function startOfToday(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

/** Giorni interi tra due date (b - a). */
export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY)
}

/**
 * Aggiunge mesi mantenendo il giorno originale quando possibile:
 * il 31 gennaio + 1 mese diventa il 28/29 febbraio, ma + 2 mesi torna al 31 marzo.
 */
function addMonthsClamped(anchor: Date, months: number): Date {
  const target = new Date(anchor.getFullYear(), anchor.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(anchor.getDate(), lastDay))
  return target
}

const MONTHS_PER_PERIOD: Record<Exclude<Frequency, 'weekly'>, number> = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
}

/** k-esimo rinnovo a partire dalla data di riferimento (k può essere negativo). */
export function occurrence(anchor: Date, frequency: Frequency, k: number): Date {
  if (frequency === 'weekly') return addDays(anchor, 7 * k)
  return addMonthsClamped(anchor, MONTHS_PER_PERIOD[frequency] * k)
}

/** Primo rinnovo uguale o successivo a `from`. */
export function nextRenewal(anchorISO: string, frequency: Frequency, from: Date = startOfToday()): Date {
  const anchor = parseISODate(anchorISO)
  let k = 0
  let date = anchor
  // Se la data di riferimento è nel futuro, è già lei il prossimo rinnovo.
  while (date < from && k < 10000) {
    k++
    date = occurrence(anchor, frequency, k)
  }
  return date
}

/** Tutti i rinnovi compresi tra `start` e `end` (inclusi). */
export function renewalsBetween(anchorISO: string, frequency: Frequency, start: Date, end: Date): Date[] {
  const anchor = parseISODate(anchorISO)
  const result: Date[] = []
  let k = 0
  let date = anchor
  while (date < start && k < 10000) {
    k++
    date = occurrence(anchor, frequency, k)
  }
  while (date <= end && result.length < 1000) {
    result.push(date)
    k++
    date = occurrence(anchor, frequency, k)
  }
  return result
}

const dateFormatter = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
const shortDateFormatter = new Intl.DateTimeFormat('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })

export function formatDate(date: Date): string {
  return dateFormatter.format(date)
}

export function formatShortDate(date: Date): string {
  return shortDateFormatter.format(date)
}

/** "oggi", "domani", "tra 5 giorni", "3 giorni fa". */
export function relativeDays(date: Date, from: Date = startOfToday()): string {
  const diff = daysBetween(from, date)
  if (diff === 0) return 'oggi'
  if (diff === 1) return 'domani'
  if (diff === -1) return 'ieri'
  if (diff > 0) return `tra ${diff} giorni`
  return `${-diff} giorni fa`
}
