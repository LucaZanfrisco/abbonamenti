import type { AppData, Expense, ExpenseInput, Subscription, SubscriptionInput } from '../types'
import { addDays, occurrencesBetween, parseISODate, toISODate } from './dates'
import { priceOn } from './money'

/** Id fisso dell'addebito di un abbonamento in una data: lo stesso addebito non può essere registrato due volte. */
export function subscriptionPaymentId(subscriptionId: string, date: string): string {
  return `sub:${subscriptionId}:${date}`
}

function maxISO(a: string, b: string): string {
  return a > b ? a : b
}

function minDate(a: Date, b: Date): Date {
  return a < b ? a : b
}

/** Primo giorno da cui registrare i pagamenti di un abbonamento. */
export function historyStart(sub: Subscription): string {
  return sub.startDate ?? sub.renewalAnchor
}

/** Ultimo giorno per cui registrare i pagamenti: oggi, o la data di disattivazione. Null se non c'è niente da fare. */
function recordingEnd(sub: Subscription, today: Date): Date | null {
  if (sub.active) return today
  if (!sub.cancelledAt) return null
  return minDate(today, parseISODate(sub.cancelledAt))
}

function paymentFor(sub: Subscription, date: Date): Expense {
  const iso = toISODate(date)
  return {
    id: subscriptionPaymentId(sub.id, iso),
    date: iso,
    amount: priceOn(sub, date),
    description: sub.name,
    category: sub.category,
    paymentMethod: sub.paymentMethod,
    notes: '',
    source: 'subscription',
    subscriptionId: sub.id,
  }
}

/** Addebiti di `sub` tra `start` e `end` (inclusi) non ancora presenti in `existing`. */
function missingPayments(sub: Subscription, start: Date, end: Date, existing: Set<string>): Expense[] {
  if (start > end) return []
  return occurrencesBetween(sub.renewalAnchor, sub.frequency, start, end)
    .map((date) => paymentFor(sub, date))
    .filter((payment) => !existing.has(payment.id))
}

/**
 * Registra nello storico gli addebiti degli abbonamenti arrivati fino a oggi.
 * Ogni abbonamento ricorda fin dove è già stato registrato (`recordedThrough`), così un pagamento
 * eliminato a mano non ricompare e le modifiche all'abbonamento valgono solo per il futuro.
 * Se non c'è niente da registrare restituisce lo stesso oggetto `data`.
 */
export function recordPayments(data: AppData, today: Date): { data: AppData; created: Expense[] } {
  const existing = new Set(data.expenses.map((e) => e.id))
  const created: Expense[] = []
  let changed = false

  const subscriptions = data.subscriptions.map((sub) => {
    const end = recordingEnd(sub, today)
    if (!end) return sub
    const endISO = toISODate(end)
    const from = sub.recordedThrough
      ? maxISO(toISODate(addDays(parseISODate(sub.recordedThrough), 1)), historyStart(sub))
      : historyStart(sub)
    if (from > endISO) return sub

    for (const payment of missingPayments(sub, parseISODate(from), end, existing)) {
      existing.add(payment.id)
      created.push(payment)
    }
    if (sub.recordedThrough === endISO) return sub
    changed = true
    return { ...sub, recordedThrough: endISO }
  })

  if (!changed && created.length === 0) return { data, created }
  return { data: { subscriptions, expenses: [...data.expenses, ...created] }, created }
}

/**
 * Modifica un abbonamento. I pagamenti già registrati restano com'erano, tranne quando cambia
 * il primo addebito (`startDate`): se si sposta in avanti, gli addebiti automatici precedenti
 * vengono tolti; se si sposta indietro, quelli mancanti vengono aggiunti.
 */
export function updateSubscription(data: AppData, id: string, input: SubscriptionInput): AppData {
  const old = data.subscriptions.find((s) => s.id === id)
  if (!old) return data
  const updated: Subscription = { ...old, ...input }
  if (input.startDate === undefined) updated.startDate = old.startDate

  let expenses = data.expenses
  const oldStart = historyStart(old)
  const newStart = updated.startDate

  if (newStart && newStart !== oldStart) {
    if (newStart > oldStart) {
      expenses = expenses.filter((e) => !(e.source === 'subscription' && e.subscriptionId === id && e.date < newStart))
    } else if (old.recordedThrough) {
      // Riempie il periodo nuovo, prima del vecchio inizio (il resto lo registra recordPayments).
      const end = minDate(addDays(parseISODate(oldStart), -1), parseISODate(old.recordedThrough))
      const existing = new Set(expenses.map((e) => e.id))
      expenses = [...expenses, ...missingPayments(updated, parseISODate(newStart), end, existing)]
    }
  }

  return {
    subscriptions: data.subscriptions.map((s) => (s.id === id ? updated : s)),
    expenses,
  }
}

/**
 * Disattiva o riattiva un abbonamento. Riattivandolo, il periodo in cui era disattivato
 * non viene registrato: si riparte da oggi.
 */
export function setSubscriptionActive(data: AppData, id: string, active: boolean, today: Date): AppData {
  const todayISO = toISODate(today)
  return {
    ...data,
    subscriptions: data.subscriptions.map((s) => {
      if (s.id !== id || s.active === active) return s
      if (active) {
        const { cancelledAt: _removed, ...rest } = s
        return { ...rest, active: true, recordedThrough: toISODate(addDays(today, -1)) }
      }
      return { ...s, active: false, cancelledAt: todayISO }
    }),
  }
}

export function addExpense(data: AppData, input: ExpenseInput, id: string): AppData {
  return { ...data, expenses: [...data.expenses, { ...input, id, source: 'manual' }] }
}

export function updateExpense(data: AppData, id: string, input: ExpenseInput): AppData {
  return { ...data, expenses: data.expenses.map((e) => (e.id === id ? { ...e, ...input } : e)) }
}

export function removeExpense(data: AppData, id: string): AppData {
  return { ...data, expenses: data.expenses.filter((e) => e.id !== id) }
}

/** Ordina dal più recente; a parità di data, per descrizione. */
export function byDateDesc(a: Expense, b: Expense): number {
  return b.date.localeCompare(a.date) || a.description.localeCompare(b.description, 'it')
}

export function sumAmounts(expenses: Expense[]): number {
  // Somma in centesimi per evitare gli errori di arrotondamento dei decimali.
  return expenses.reduce((cents, e) => cents + Math.round(e.amount * 100), 0) / 100
}
