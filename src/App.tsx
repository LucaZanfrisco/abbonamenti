import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import type { AppData, Expense, ExpenseInput, Subscription, SubscriptionInput } from './types'
import { lastBackupDate, markBackupDone, useAppData } from './lib/storage'
import { parseAppData, serializeAppData } from './lib/data'
import { daysBetween, nextRenewal, parseISODate, startOfToday, toISODate } from './lib/dates'
import { matchesExpense, matchesQuery } from './lib/search'
import { byDateDesc, sumAmounts } from './lib/ledger'
import { expensesToCSV } from './lib/csv'
import { formatEuro } from './lib/money'
import { DEFAULT_CATEGORIES, DEFAULT_EXPENSE_CATEGORIES } from './lib/categories'
import { Dashboard } from './components/Dashboard'
import { SubscriptionList } from './components/SubscriptionList'
import { SubscriptionForm } from './components/SubscriptionForm'
import { ExpenseForm } from './components/ExpenseForm'
import { ExpenseList } from './components/ExpenseList'
import { ExpensesView } from './components/ExpensesView'
import { HistoryView } from './components/HistoryView'

type Tab = 'dashboard' | 'subscriptions' | 'expenses' | 'history'

// Icone disegnate in SVG: i simboli Unicode non sono presenti in tutti i font di sistema.
const ICONS: Record<Tab, string> = {
  dashboard: 'M4 13h6V4H4zm0 7h6v-5H4zm8 0h8v-9h-8zm0-16v5h8V4z',
  subscriptions: 'M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z',
  expenses: 'M15 18.5A6.5 6.5 0 0 1 9.24 15H15l1-2H8.58a6.6 6.6 0 0 1 0-2H16l1-2H9.24A6.5 6.5 0 0 1 15 5.5c1.61 0 3.09.59 4.23 1.57L21 5.3A8.96 8.96 0 0 0 15 3a9 9 0 0 0-8.4 6H3l-1 2h4.06a8.4 8.4 0 0 0 0 2H3l-1 2h4.6A9 9 0 0 0 15 21c2.3 0 4.41-.87 6-2.3l-1.78-1.77A6.46 6.46 0 0 1 15 18.5',
  history: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3m-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8z',
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'dashboard', label: 'Panoramica' },
  { id: 'subscriptions', label: 'Abbonamenti' },
  { id: 'expenses', label: 'Spese' },
  { id: 'history', label: 'Storico' },
]

/** Dopo quanti giorni senza backup mostrare il promemoria. */
const BACKUP_REMINDER_DAYS = 30
/** Quanti pagamenti dello storico mostrare al massimo nei risultati di ricerca. */
const SEARCH_HISTORY_LIMIT = 50

type SubFormState = { mode: 'closed' } | { mode: 'new' } | { mode: 'edit'; sub: Subscription }
type ExpenseFormState = { mode: 'closed' } | { mode: 'new' } | { mode: 'edit'; expense: Expense }

function byNextRenewal(a: Subscription, b: Subscription): number {
  const today = startOfToday()
  return (
    nextRenewal(a.renewalAnchor, a.frequency, today).getTime() -
      nextRenewal(b.renewalAnchor, b.frequency, today).getTime() || a.name.localeCompare(b.name, 'it')
  )
}

function uniqueSorted(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'it'))
}

function download(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

export default function App() {
  const store = useAppData()
  const { data, newPayments } = store
  const { subscriptions, expenses } = data

  const [tab, setTab] = useState<Tab>('dashboard')
  const [showArchived, setShowArchived] = useState(false)
  const [query, setQuery] = useState('')
  const [subForm, setSubForm] = useState<SubFormState>({ mode: 'closed' })
  const [expenseForm, setExpenseForm] = useState<ExpenseFormState>({ mode: 'closed' })
  const [menuOpen, setMenuOpen] = useState(false)
  const [lastBackup, setLastBackup] = useState(lastBackupDate)
  const [backupReminderHidden, setBackupReminderHidden] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const active = useMemo(() => subscriptions.filter((s) => s.active).sort(byNextRenewal), [subscriptions])
  const archived = useMemo(
    () =>
      subscriptions
        .filter((s) => !s.active)
        .sort((a, b) => (b.cancelledAt ?? '').localeCompare(a.cancelledAt ?? '')),
    [subscriptions],
  )
  const manualExpenses = useMemo(() => expenses.filter((e) => e.source === 'manual'), [expenses])

  const subCategories = useMemo(() => uniqueSorted(subscriptions.map((s) => s.category)), [subscriptions])
  const paymentMethods = useMemo(
    () => uniqueSorted([...subscriptions.map((s) => s.paymentMethod), ...expenses.map((e) => e.paymentMethod)]),
    [subscriptions, expenses],
  )
  const expenseCategories = useMemo(
    () => uniqueSorted([...DEFAULT_EXPENSE_CATEGORIES, ...manualExpenses.map((e) => e.category)]),
    [manualExpenses],
  )

  const searching = query.trim().length > 0
  const subResults = useMemo(
    () => (searching ? [...active, ...archived].filter((s) => matchesQuery(s, query)) : []),
    [searching, active, archived, query],
  )
  const historyResults = useMemo(
    () => (searching ? expenses.filter((e) => matchesExpense(e, query)).sort(byDateDesc) : []),
    [searching, expenses, query],
  )

  const hasData = subscriptions.length > 0 || expenses.length > 0
  const today = startOfToday()
  const backupAge = lastBackup ? daysBetween(parseISODate(lastBackup), today) : null
  const showBackupReminder =
    hasData && !backupReminderHidden && (backupAge === null || backupAge >= BACKUP_REMINDER_DAYS)

  const addsExpense = tab === 'expenses' || tab === 'history'

  function handleSaveSubscription(input: SubscriptionInput) {
    if (subForm.mode === 'edit') store.updateSubscription(subForm.sub.id, input)
    else store.addSubscription(input)
    setSubForm({ mode: 'closed' })
  }

  function handleDeleteSubscription(sub: Subscription) {
    if (
      confirm(
        `Eliminare definitivamente "${sub.name}"? I pagamenti già registrati restano nello storico. ` +
          'Questa operazione non si può annullare.',
      )
    ) {
      store.removeSubscription(sub.id)
    }
  }

  function handleSaveExpense(input: ExpenseInput) {
    if (expenseForm.mode === 'edit') store.updateExpense(expenseForm.expense.id, input)
    else store.addExpense(input)
    setExpenseForm({ mode: 'closed' })
  }

  function handleDeleteExpense(expense: Expense) {
    const what = expense.source === 'subscription' ? 'questo addebito' : 'questa spesa'
    if (confirm(`Eliminare ${what} (${expense.description}, ${formatEuro(expense.amount)})?`)) {
      store.removeExpense(expense.id)
      setExpenseForm({ mode: 'closed' })
    }
  }

  function handleExport() {
    setMenuOpen(false)
    const todayISO = toISODate(startOfToday())
    download(serializeAppData(data), `abbonamenti-${todayISO}.json`, 'application/json')
    markBackupDone(todayISO)
    setLastBackup(todayISO)
  }

  function handleExportCSV(list: Expense[]) {
    setMenuOpen(false)
    download(expensesToCSV([...list].sort(byDateDesc)), `storico-${toISODate(startOfToday())}.csv`, 'text/csv')
  }

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const imported: AppData = parseAppData(JSON.parse(await file.text()), startOfToday())
      const content = `${plural(imported.subscriptions.length, 'abbonamento', 'abbonamenti')} e ${plural(imported.expenses.length, 'pagamento', 'pagamenti')}`
      const message = hasData
        ? `Il file contiene ${content}. Sostituiranno tutti i dati attuali. Continuare?`
        : `Importare ${content}?`
      if (confirm(message)) store.replaceAll(imported)
    } catch (err) {
      alert(`Impossibile importare il file: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const listProps = {
    onEdit: (sub: Subscription) => setSubForm({ mode: 'edit', sub }),
    onSetActive: (sub: Subscription, value: boolean) => store.setSubscriptionActive(sub.id, value),
    onDelete: handleDeleteSubscription,
  }
  const editExpense = (expense: Expense) => setExpenseForm({ mode: 'edit', expense })
  const openNewExpense = () => setExpenseForm({ mode: 'new' })
  const openNewSubscription = () => setSubForm({ mode: 'new' })

  const editingSubPayment = expenseForm.mode === 'edit' && expenseForm.expense.source === 'subscription'

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="logo" aria-hidden>
            ↻
          </span>
          <h1>I miei abbonamenti</h1>
        </div>
        <div className="header-actions">
          <button className="button primary" onClick={addsExpense ? openNewExpense : openNewSubscription}>
            {addsExpense ? '+ Spesa' : '+ Abbonamento'}
          </button>
          <div className="menu">
            <button
              className="icon-button"
              aria-label="Altre opzioni"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              ⋯
            </button>
            {menuOpen && (
              <>
                <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />
                <div className="menu-popover" role="menu">
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      if (addsExpense) openNewSubscription()
                      else openNewExpense()
                    }}
                  >
                    {addsExpense ? 'Nuovo abbonamento' : 'Nuova spesa'}
                  </button>
                  <hr />
                  <button role="menuitem" onClick={handleExport} disabled={!hasData}>
                    Esporta backup (JSON)
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      fileInputRef.current?.click()
                    }}
                  >
                    Importa backup…
                  </button>
                  <button role="menuitem" onClick={() => handleExportCSV(expenses)} disabled={expenses.length === 0}>
                    Esporta storico (CSV)
                  </button>
                </div>
              </>
            )}
            <input ref={fileInputRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
          </div>
        </div>
      </header>

      {newPayments.length > 0 && (
        <div className="notice" role="status">
          <span>
            Registrati in automatico {plural(newPayments.length, 'addebito', 'addebiti')} degli abbonamenti (
            {formatEuro(sumAmounts(newPayments))}). Controllali nello storico.
          </span>
          <div className="notice-actions">
            <button
              className="button small secondary"
              onClick={() => {
                setTab('history')
                setQuery('')
                store.dismissNewPayments()
              }}
            >
              Vai allo storico
            </button>
            <button className="icon-button small" onClick={store.dismissNewPayments} aria-label="Chiudi avviso">
              ✕
            </button>
          </div>
        </div>
      )}

      {showBackupReminder && (
        <div className="notice warning" role="status">
          <span>
            {backupAge === null
              ? 'Non hai ancora fatto un backup.'
              : `L’ultimo backup è di ${backupAge} giorni fa.`}{' '}
            I dati sono solo su questo dispositivo: lo storico, se perso, non si può ricostruire.
          </span>
          <div className="notice-actions">
            <button className="button small primary" onClick={handleExport}>
              Esporta ora
            </button>
            <button className="icon-button small" onClick={() => setBackupReminderHidden(true)} aria-label="Più tardi">
              ✕
            </button>
          </div>
        </div>
      )}

      <div className="search">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="🔍 Cos'è questo addebito? Cerca…"
          title="Cerca per nome, importo (es. 9,99), categoria o metodo di pagamento"
          aria-label="Cerca abbonamenti e pagamenti"
        />
      </div>

      {searching ? (
        <main>
          {subResults.length === 0 && historyResults.length === 0 && (
            <p className="empty">Nessun risultato. Prova con un altro nome o importo.</p>
          )}
          {subResults.length > 0 && (
            <>
              <h2 className="section-title">Abbonamenti · {subResults.length}</h2>
              <SubscriptionList subscriptions={subResults} emptyMessage="" {...listProps} />
            </>
          )}
          {historyResults.length > 0 && (
            <>
              <h2 className="section-title">
                Storico · {historyResults.length}
                {historyResults.length > SEARCH_HISTORY_LIMIT && ` (i ${SEARCH_HISTORY_LIMIT} più recenti)`}
              </h2>
              <ExpenseList
                expenses={historyResults.slice(0, SEARCH_HISTORY_LIMIT)}
                emptyMessage=""
                groupByMonth
                onEdit={editExpense}
              />
            </>
          )}
        </main>
      ) : (
        <main>
          {tab === 'dashboard' && (
            <Dashboard
              subscriptions={subscriptions}
              expenses={expenses}
              onEdit={listProps.onEdit}
              onAdd={openNewSubscription}
              onAddExpense={openNewExpense}
              onOpenHistory={() => setTab('history')}
            />
          )}
          {tab === 'subscriptions' && (
            <>
              <div className="segmented sub-toggle" role="group" aria-label="Abbonamenti">
                <button className={!showArchived ? 'active' : ''} aria-pressed={!showArchived} onClick={() => setShowArchived(false)}>
                  Attivi <span className="count">{active.length}</span>
                </button>
                <button className={showArchived ? 'active' : ''} aria-pressed={showArchived} onClick={() => setShowArchived(true)}>
                  Archivio <span className="count">{archived.length}</span>
                </button>
              </div>
              {showArchived ? (
                <SubscriptionList
                  subscriptions={archived}
                  emptyMessage="Gli abbonamenti che disattivi finiscono qui, così ne tieni traccia."
                  {...listProps}
                />
              ) : (
                <SubscriptionList
                  subscriptions={active}
                  emptyMessage="Nessun abbonamento attivo. Usa “+ Abbonamento” per inserirne uno."
                  {...listProps}
                />
              )}
            </>
          )}
          {tab === 'expenses' && <ExpensesView expenses={manualExpenses} onAdd={openNewExpense} onEdit={editExpense} />}
          {tab === 'history' && <HistoryView expenses={expenses} onEdit={editExpense} onExportCSV={handleExportCSV} />}
        </main>
      )}

      <footer className="app-footer">
        I dati restano solo su questo dispositivo. Esporta un backup ogni tanto dal menu ⋯
      </footer>

      <nav className="tabbar" aria-label="Sezioni">
        {TABS.map((t) => (
          <button
            key={t.id}
            aria-current={!searching && tab === t.id ? 'page' : undefined}
            className={!searching && tab === t.id ? 'tab active' : 'tab'}
            onClick={() => {
              setTab(t.id)
              setQuery('')
            }}
          >
            <svg className="tab-icon" viewBox="0 0 24 24" aria-hidden>
              <path d={ICONS[t.id]} fill="currentColor" />
            </svg>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>

      {subForm.mode !== 'closed' && (
        <SubscriptionForm
          key={subForm.mode === 'edit' ? subForm.sub.id : 'new'}
          editing={subForm.mode === 'edit' ? subForm.sub : null}
          categories={subCategories}
          paymentMethods={paymentMethods}
          onSave={handleSaveSubscription}
          onClose={() => setSubForm({ mode: 'closed' })}
        />
      )}

      {expenseForm.mode !== 'closed' && (
        <ExpenseForm
          key={expenseForm.mode === 'edit' ? expenseForm.expense.id : 'new'}
          editing={expenseForm.mode === 'edit' ? expenseForm.expense : null}
          categories={
            editingSubPayment ? uniqueSorted([...DEFAULT_CATEGORIES, ...subCategories]) : expenseCategories
          }
          paymentMethods={paymentMethods}
          onSave={handleSaveExpense}
          onDelete={handleDeleteExpense}
          onClose={() => setExpenseForm({ mode: 'closed' })}
        />
      )}
    </div>
  )
}
