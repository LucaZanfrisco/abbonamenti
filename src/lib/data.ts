import type { AppData, Expense, Subscription } from '../types'
import { FREQUENCY_LABELS, type Frequency } from '../types'

export const DATA_VERSION = 2

interface StoredDataV1 {
  version: 1
  subscriptions: unknown[]
}

interface StoredDataV2 {
  version: 2
  subscriptions: unknown[]
  expenses: unknown[]
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function isFrequency(value: unknown): value is Frequency {
  return typeof value === 'string' && value in FREQUENCY_LABELS
}

function isISODate(value: unknown): value is string {
  return typeof value === 'string' && ISO_DATE.test(value)
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function parseSubscription(item: unknown, index: number): Subscription {
  const s = item as Partial<Subscription>
  if (!s || typeof s.name !== 'string' || typeof s.amount !== 'number' || !isFrequency(s.frequency)
    || !isISODate(s.renewalAnchor)) {
    throw new Error(`Abbonamento n. ${index + 1} non valido`)
  }
  return {
    id: typeof s.id === 'string' && s.id ? s.id : newId(),
    name: s.name,
    amount: s.amount,
    frequency: s.frequency,
    renewalAnchor: s.renewalAnchor,
    ...(typeof s.fullPrice === 'number' && s.fullPrice > 0 ? { fullPrice: s.fullPrice } : {}),
    ...(isISODate(s.discountEndsAt) ? { discountEndsAt: s.discountEndsAt } : {}),
    paymentMethod: str(s.paymentMethod),
    category: str(s.category),
    notes: str(s.notes),
    cancelUrl: str(s.cancelUrl),
    active: s.active !== false,
    createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
    ...(typeof s.cancelledAt === 'string' ? { cancelledAt: s.cancelledAt } : {}),
    ...(isISODate(s.startDate) ? { startDate: s.startDate } : {}),
    ...(isISODate(s.recordedThrough) ? { recordedThrough: s.recordedThrough } : {}),
  }
}

function parseExpense(item: unknown, index: number): Expense {
  const e = item as Partial<Expense>
  if (!e || typeof e.amount !== 'number' || !Number.isFinite(e.amount) || !isISODate(e.date)) {
    throw new Error(`Spesa n. ${index + 1} non valida`)
  }
  const source = e.source === 'subscription' ? 'subscription' : 'manual'
  return {
    id: typeof e.id === 'string' && e.id ? e.id : newId(),
    date: e.date,
    amount: e.amount,
    description: str(e.description),
    category: str(e.category),
    paymentMethod: str(e.paymentMethod),
    notes: str(e.notes),
    source,
    ...(source === 'subscription' && typeof e.subscriptionId === 'string' ? { subscriptionId: e.subscriptionId } : {}),
  }
}

/**
 * Valida e normalizza i dati letti da localStorage o da un file di backup.
 * Accetta tutti i formati: lista semplice, versione 1 (solo abbonamenti) e versione 2.
 * Nei dati delle versioni precedenti lo storico parte dal 1° gennaio dell'anno in corso.
 */
export function parseAppData(raw: unknown, today: Date): AppData {
  let subscriptionsRaw: unknown[]
  let expensesRaw: unknown[] = []
  let legacy = false

  if (Array.isArray(raw)) {
    subscriptionsRaw = raw
    legacy = true
  } else if (raw && typeof raw === 'object' && Array.isArray((raw as StoredDataV1).subscriptions)) {
    subscriptionsRaw = (raw as StoredDataV1).subscriptions
    const version = (raw as { version?: unknown }).version
    if (version === 2) {
      const expenses = (raw as StoredDataV2).expenses
      if (!Array.isArray(expenses)) throw new Error('Formato file non riconosciuto')
      expensesRaw = expenses
    } else {
      legacy = true
    }
  } else {
    throw new Error('Formato file non riconosciuto')
  }

  let subscriptions = subscriptionsRaw.map(parseSubscription)
  const expenses = expensesRaw.map(parseExpense)

  if (legacy) {
    const yearStart = `${today.getFullYear()}-01-01`
    subscriptions = subscriptions.map((s) =>
      s.startDate || s.recordedThrough ? s : { ...s, startDate: yearStart },
    )
  }

  // Id unici: un file modificato a mano potrebbe contenere doppioni.
  const seen = new Set<string>()
  const uniqueExpenses = expenses.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))

  return { subscriptions, expenses: uniqueExpenses }
}

export function serializeAppData(data: AppData): string {
  const stored: StoredDataV2 = { version: DATA_VERSION, ...data }
  return JSON.stringify(stored, null, 2)
}
