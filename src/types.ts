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
}

export type SubscriptionInput = Omit<Subscription, 'id' | 'createdAt' | 'active' | 'cancelledAt'>
