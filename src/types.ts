export type Frequency = 'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'yearly'

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: 'Settimanale',
  monthly: 'Mensile',
  quarterly: 'Trimestrale',
  semiannual: 'Semestrale',
  yearly: 'Annuale',
}

/** Quanti addebiti all'anno per ogni frequenza. */
export const PAYMENTS_PER_YEAR: Record<Frequency, number> = {
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  semiannual: 2,
  yearly: 1,
}

export interface Subscription {
  id: string
  name: string
  /** Importo di ogni addebito, in euro (il prezzo scontato, se c'è uno sconto). */
  amount: number
  /** Prezzo pieno di ogni addebito, se l'abbonamento è scontato. */
  fullPrice?: number
  /**
   * Ultimo giorno (incluso) in cui gli addebiti sono scontati (YYYY-MM-DD).
   * Gli addebiti successivi usano `fullPrice`. Se manca, lo sconto non ha scadenza.
   */
  discountEndsAt?: string
  frequency: Frequency
  /**
   * Data di riferimento del rinnovo (YYYY-MM-DD). I rinnovi successivi
   * vengono calcolati a partire da questa data, quindi non serve aggiornarla
   * a mano dopo ogni addebito.
   */
  renewalAnchor: string
  paymentMethod: string
  category: string
  notes: string
  cancelUrl: string
  active: boolean
  createdAt: string
  /** Data di disattivazione (YYYY-MM-DD), solo per gli abbonamenti archiviati. */
  cancelledAt?: string
  /**
   * Primo giorno (YYYY-MM-DD) da cui i pagamenti vengono registrati nello storico.
   * Se manca si parte dalla data di riferimento del rinnovo.
   */
  startDate?: string
  /** Ultimo giorno (YYYY-MM-DD) per cui i pagamenti sono già stati registrati nello storico. */
  recordedThrough?: string
}

export type SubscriptionInput = Omit<
  Subscription,
  'id' | 'createdAt' | 'active' | 'cancelledAt' | 'recordedThrough'
>

/** Un pagamento dello storico: un addebito di un abbonamento o una spesa inserita a mano. */
export interface Expense {
  /** Per gli addebiti degli abbonamenti è `sub:<id abbonamento>:<data>`, così non si creano doppioni. */
  id: string
  /** Data del pagamento (YYYY-MM-DD). */
  date: string
  /** Importo in euro, congelato: modificare l'abbonamento non cambia i pagamenti già registrati. */
  amount: number
  description: string
  category: string
  paymentMethod: string
  notes: string
  source: 'subscription' | 'manual'
  /** Abbonamento che ha generato il pagamento (può non esistere più). */
  subscriptionId?: string
}

export type ExpenseInput = Pick<Expense, 'date' | 'amount' | 'description' | 'category' | 'paymentMethod' | 'notes'>

export interface AppData {
  subscriptions: Subscription[]
  expenses: Expense[]
}
