import { useCallback, useEffect, useState } from 'react'
import type { AppData, Expense, ExpenseInput, SubscriptionInput } from '../types'
import { startOfToday } from './dates'
import { newId, parseAppData, serializeAppData } from './data'
import {
  addExpense,
  recordPayments,
  removeExpense,
  setSubscriptionActive,
  updateExpense,
  updateSubscription,
} from './ledger'

// Il nome della chiave è rimasto quello della prima versione: il contenuto ora è in formato 2.
const STORAGE_KEY = 'gestione-abbonamenti.v1'
const BACKUP_KEY = 'gestione-abbonamenti.ultimo-backup'

const EMPTY: AppData = { subscriptions: [], expenses: [] }

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? parseAppData(JSON.parse(raw), startOfToday()) : EMPTY
  } catch (err) {
    console.error('Impossibile leggere i dati salvati', err)
    return EMPTY
  }
}

/** Carica i dati e registra subito gli addebiti arrivati dall'ultima apertura. */
function loadAndRecord(): { data: AppData; created: Expense[] } {
  return recordPayments(load(), startOfToday())
}

/** Registra gli addebiti dopo ogni modifica, così lo storico è sempre aggiornato. */
function withPayments(data: AppData): AppData {
  return recordPayments(data, startOfToday()).data
}

export function lastBackupDate(): string | null {
  return localStorage.getItem(BACKUP_KEY)
}

export function markBackupDone(dateISO: string): void {
  localStorage.setItem(BACKUP_KEY, dateISO)
}

export function useAppData() {
  const [initial] = useState(loadAndRecord)
  const [data, setData] = useState<AppData>(initial.data)
  /** Addebiti registrati in automatico all'apertura dell'app, da segnalare. */
  const [newPayments, setNewPayments] = useState<Expense[]>(initial.created)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, serializeAppData(data))
  }, [data])

  useEffect(() => {
    // Mantiene sincronizzate più schede aperte.
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setData(loadAndRecord().data)
    }
    // Se l'app resta aperta per giorni, registra gli addebiti quando torni a guardarla.
    const onVisible = () => {
      if (document.visibilityState === 'visible') setData(withPayments)
    }
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const change = useCallback((fn: (data: AppData) => AppData) => {
    setData((current) => withPayments(fn(current)))
  }, [])

  return {
    data,
    newPayments,
    dismissNewPayments: useCallback(() => setNewPayments([]), []),

    addSubscription: useCallback(
      (input: SubscriptionInput) =>
        change((d) => ({
          ...d,
          subscriptions: [
            ...d.subscriptions,
            { ...input, id: newId(), active: true, createdAt: new Date().toISOString() },
          ],
        })),
      [change],
    ),
    updateSubscription: useCallback(
      (id: string, input: SubscriptionInput) => change((d) => updateSubscription(d, id, input)),
      [change],
    ),
    setSubscriptionActive: useCallback(
      (id: string, active: boolean) => change((d) => setSubscriptionActive(d, id, active, startOfToday())),
      [change],
    ),
    /** Elimina l'abbonamento; i suoi pagamenti restano nello storico. */
    removeSubscription: useCallback(
      (id: string) => change((d) => ({ ...d, subscriptions: d.subscriptions.filter((s) => s.id !== id) })),
      [change],
    ),

    addExpense: useCallback((input: ExpenseInput) => change((d) => addExpense(d, input, newId())), [change]),
    updateExpense: useCallback(
      (id: string, input: ExpenseInput) => change((d) => updateExpense(d, id, input)),
      [change],
    ),
    removeExpense: useCallback((id: string) => change((d) => removeExpense(d, id)), [change]),

    replaceAll: useCallback((next: AppData) => change(() => next), [change]),
  }
}
