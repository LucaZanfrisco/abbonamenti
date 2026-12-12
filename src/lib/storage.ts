import { useCallback, useEffect, useState } from 'react'
import type { Frequency, Subscription, SubscriptionInput } from '../types'
import { FREQUENCY_LABELS } from '../types'
import { startOfToday, toISODate } from './dates'

const STORAGE_KEY = 'gestione-abbonamenti.v1'

interface StoredData {
  version: 1
  subscriptions: Subscription[]
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function isFrequency(value: unknown): value is Frequency {
  return typeof value === 'string' && value in FREQUENCY_LABELS
}

/** Valida e normalizza i dati letti da localStorage o da un file importato. */
export function parseSubscriptions(raw: unknown): Subscription[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object' && Array.isArray((raw as StoredData).subscriptions)
      ? (raw as StoredData).subscriptions
      : null
  if (!list) throw new Error('Formato file non riconosciuto')

  return list.map((item, index): Subscription => {
    const s = item as Partial<Subscription>
    if (!s || typeof s.name !== 'string' || typeof s.amount !== 'number' || !isFrequency(s.frequency)
      || typeof s.renewalAnchor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s.renewalAnchor)) {
      throw new Error(`Abbonamento n. ${index + 1} non valido`)
    }
    return {
      id: typeof s.id === 'string' && s.id ? s.id : newId(),
      name: s.name,
      amount: s.amount,
      frequency: s.frequency,
      renewalAnchor: s.renewalAnchor,
      ...(typeof s.fullPrice === 'number' && s.fullPrice > 0 ? { fullPrice: s.fullPrice } : {}),
      ...(typeof s.discountEndsAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.discountEndsAt)
        ? { discountEndsAt: s.discountEndsAt }
        : {}),
      paymentMethod: typeof s.paymentMethod === 'string' ? s.paymentMethod : '',
      category: typeof s.category === 'string' ? s.category : '',
      notes: typeof s.notes === 'string' ? s.notes : '',
      cancelUrl: typeof s.cancelUrl === 'string' ? s.cancelUrl : '',
      active: s.active !== false,
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
      ...(typeof s.cancelledAt === 'string' ? { cancelledAt: s.cancelledAt } : {}),
    }
  })
}

function load(): Subscription[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? parseSubscriptions(JSON.parse(raw)) : []
  } catch (err) {
    console.error('Impossibile leggere i dati salvati', err)
    return []
  }
}

export function exportJSON(subscriptions: Subscription[]): string {
  const data: StoredData = { version: 1, subscriptions }
  return JSON.stringify(data, null, 2)
}

export function useSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(load)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, exportJSON(subscriptions))
  }, [subscriptions])

  // Mantiene sincronizzate più schede aperte.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setSubscriptions(load())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const add = useCallback((input: SubscriptionInput) => {
    setSubscriptions((list) => [
      ...list,
      { ...input, id: newId(), active: true, createdAt: new Date().toISOString() },
    ])
  }, [])

  const update = useCallback((id: string, input: SubscriptionInput) => {
    setSubscriptions((list) => list.map((s) => (s.id === id ? { ...s, ...input } : s)))
  }, [])

  const setActive = useCallback((id: string, active: boolean) => {
    setSubscriptions((list) =>
      list.map((s) => {
        if (s.id !== id) return s
        if (active) {
          const { cancelledAt: _removed, ...rest } = s
          return { ...rest, active: true }
        }
        return { ...s, active: false, cancelledAt: toISODate(startOfToday()) }
      }),
    )
  }, [])

  const remove = useCallback((id: string) => {
    setSubscriptions((list) => list.filter((s) => s.id !== id))
  }, [])

  const replaceAll = useCallback((list: Subscription[]) => {
    setSubscriptions(list)
  }, [])

  return { subscriptions, add, update, setActive, remove, replaceAll }
}
