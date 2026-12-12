import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import type { Subscription, SubscriptionInput } from './types'
import { exportJSON, parseSubscriptions, useSubscriptions } from './lib/storage'
import { nextRenewal, startOfToday, toISODate } from './lib/dates'
import { matchesQuery } from './lib/search'
import { Dashboard } from './components/Dashboard'
import { SubscriptionList } from './components/SubscriptionList'
import { SubscriptionForm } from './components/SubscriptionForm'

type Tab = 'dashboard' | 'active' | 'archived'

const TABS: { id: Tab; label: string }[] = [
  { id: 'dashboard', label: 'Panoramica' },
  { id: 'active', label: 'Abbonamenti' },
  { id: 'archived', label: 'Archivio' },
]

type FormState = { mode: 'closed' } | { mode: 'new' } | { mode: 'edit'; sub: Subscription }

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

export default function App() {
  const { subscriptions, add, update, setActive, remove, replaceAll } = useSubscriptions()
  const [tab, setTab] = useState<Tab>('dashboard')
  const [query, setQuery] = useState('')
  const [form, setForm] = useState<FormState>({ mode: 'closed' })
  const [menuOpen, setMenuOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const active = useMemo(() => subscriptions.filter((s) => s.active).sort(byNextRenewal), [subscriptions])
  const archived = useMemo(
    () =>
      subscriptions
        .filter((s) => !s.active)
        .sort((a, b) => (b.cancelledAt ?? '').localeCompare(a.cancelledAt ?? '')),
    [subscriptions],
  )
  const categories = useMemo(() => uniqueSorted(subscriptions.map((s) => s.category)), [subscriptions])
  const paymentMethods = useMemo(() => uniqueSorted(subscriptions.map((s) => s.paymentMethod)), [subscriptions])

  const searching = query.trim().length > 0
  const results = useMemo(
    () => (searching ? [...active, ...archived].filter((s) => matchesQuery(s, query)) : []),
    [searching, active, archived, query],
  )

  function handleSave(input: SubscriptionInput) {
    if (form.mode === 'edit') update(form.sub.id, input)
    else add(input)
    setForm({ mode: 'closed' })
  }

  function handleDelete(sub: Subscription) {
    if (confirm(`Eliminare definitivamente "${sub.name}"? Questa operazione non si può annullare.`)) {
      remove(sub.id)
    }
  }

  function handleExport() {
    setMenuOpen(false)
    const blob = new Blob([exportJSON(subscriptions)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `abbonamenti-${toISODate(startOfToday())}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const list = parseSubscriptions(JSON.parse(await file.text()))
      const message =
        subscriptions.length > 0
          ? `Il file contiene ${list.length} abbonamenti. Sostituiranno i ${subscriptions.length} attuali. Continuare?`
          : `Importare ${list.length} abbonamenti?`
      if (confirm(message)) replaceAll(list)
    } catch (err) {
      alert(`Impossibile importare il file: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const listProps = {
    onEdit: (sub: Subscription) => setForm({ mode: 'edit', sub }),
    onSetActive: (sub: Subscription, value: boolean) => setActive(sub.id, value),
    onDelete: handleDelete,
  }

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
          <button className="button primary" onClick={() => setForm({ mode: 'new' })}>
            + Aggiungi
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
                  <button role="menuitem" onClick={handleExport} disabled={subscriptions.length === 0}>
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
                </div>
              </>
            )}
            <input ref={fileInputRef} type="file" accept="application/json,.json" hidden onChange={handleImport} />
          </div>
        </div>
      </header>

      <div className="search">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="🔍 Cos'è questo addebito? Cerca…"
          title="Cerca per nome, importo (es. 9,99), categoria o metodo di pagamento"
          aria-label="Cerca abbonamento"
        />
      </div>

      {searching ? (
        <main>
          <h2 className="section-title">
            {results.length === 0
              ? 'Nessun abbonamento trovato'
              : `${results.length} ${results.length === 1 ? 'risultato' : 'risultati'}`}
          </h2>
          <SubscriptionList
            subscriptions={results}
            emptyMessage="Prova con un altro nome o importo. Se è un addebito nuovo, aggiungilo!"
            {...listProps}
          />
        </main>
      ) : (
        <>
          <nav className="tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={tab === t.id ? 'tab active' : 'tab'}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {t.id === 'active' && active.length > 0 && <span className="count">{active.length}</span>}
                {t.id === 'archived' && archived.length > 0 && <span className="count">{archived.length}</span>}
              </button>
            ))}
          </nav>

          <main>
            {tab === 'dashboard' && (
              <Dashboard
                subscriptions={subscriptions}
                onEdit={listProps.onEdit}
                onAdd={() => setForm({ mode: 'new' })}
              />
            )}
            {tab === 'active' && (
              <SubscriptionList
                subscriptions={active}
                emptyMessage="Nessun abbonamento attivo. Usa “+ Aggiungi” per inserirne uno."
                {...listProps}
              />
            )}
            {tab === 'archived' && (
              <SubscriptionList
                subscriptions={archived}
                emptyMessage="Gli abbonamenti che disattivi finiscono qui, così ne tieni traccia."
                {...listProps}
              />
            )}
          </main>
        </>
      )}

      <footer className="app-footer">
        I dati restano solo su questo dispositivo. Esporta un backup ogni tanto dal menu ⋯
      </footer>

      {form.mode !== 'closed' && (
        <SubscriptionForm
          key={form.mode === 'edit' ? form.sub.id : 'new'}
          editing={form.mode === 'edit' ? form.sub : null}
          categories={categories}
          paymentMethods={paymentMethods}
          onSave={handleSave}
          onClose={() => setForm({ mode: 'closed' })}
        />
      )}
    </div>
  )
}
